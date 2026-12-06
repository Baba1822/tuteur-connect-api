import { sequelize } from '../configuration/base.js'
import {
  Repetiteur,
  Localisation,
  Enseignement,
  Matiere,
  Niveau,
  Qualification,
  Disponibilite,
} from '../modeles/index.js'
import { ErreurHttp } from '../utilitaires/erreurs.js'

const COORDONNEES_VILLES = {
  Conakry: { latitude: 9.55, longitude: -13.68 },
  Kindia: { latitude: 10.057, longitude: -12.866 },
  Kankan: { latitude: 10.385, longitude: -9.306 },
}

const CRENEAUX = {
  matin: { debut: '08:00:00', fin: '12:00:00' },
  'apres-midi': { debut: '14:00:00', fin: '18:00:00' },
  soir: { debut: '18:00:00', fin: '21:00:00' },
}
async function lireProfil(id) {
  const repetiteur = await Repetiteur.findByPk(id, {
    include: [
      {
        model: Enseignement,
        as: 'enseignements',
        include: [
          { model: Matiere, as: 'matiere' },
          { model: Niveau, as: 'niveau' },
        ],
      },
      { model: Qualification, as: 'qualifications' },
    ],
  })
   
  if (!repetiteur || repetiteur.enseignements.length === 0) return null

  const localisation = await Localisation.findOne({ where: { utilisateurId: id } })

  const tries = [...repetiteur.enseignements].sort(
    (a, b) => a.matiere.id - b.matiere.id || a.niveau.id - b.niveau.id,
  )
  const parMatiere = new Map()
  for (const e of tries) {
    if (!parMatiere.has(e.matiere.nom)) parMatiere.set(e.matiere.nom, [])
    parMatiere.get(e.matiere.nom).push(e.niveau.libelle)
  }

  return {
    ville: localisation?.ville ?? 'Conakry',
    quartier: localisation?.quartier ?? '',
    experience: repetiteur.experience,
    biographie: repetiteur.presentation ?? '',
    modes: repetiteur.modes ?? [],
    matieres: [...parMatiere].map(([nom, niveaux]) => ({ nom, niveaux })),
    qualifications: repetiteur.qualifications.map((q) => q.diplome),
    tarifHoraire: Math.min(...repetiteur.enseignements.map((e) => Number(e.tarifHoraire))),
  }
}

export async function monProfil(req, res) {
  res.json(await lireProfil(req.utilisateur.id))
}

export async function enregistrerProfil(req, res) {
  const id = req.utilisateur.id
  const { ville, quartier, experience, biographie, modes, matieres, qualifications, tarifHoraire } = req.body

  const [toutesMatieres, tousNiveaux] = await Promise.all([Matiere.findAll(), Niveau.findAll()])
  const idMatiere = new Map(toutesMatieres.map((m) => [m.nom.toLowerCase(), m.id]))
  const idNiveau = new Map(tousNiveaux.map((n) => [n.libelle.toLowerCase(), n.id]))

  const enseignements = new Map() 
  for (const m of matieres) {
    const matiereId = idMatiere.get(m.nom.toLowerCase())
    if (!matiereId) throw new ErreurHttp(400, `Matière inconnue : ${m.nom}.`)
    for (const n of m.niveaux) {
      const niveauId = idNiveau.get(n.toLowerCase())
      if (!niveauId) throw new ErreurHttp(400, `Niveau inconnu : ${n}.`)
      enseignements.set(`${matiereId}-${niveauId}`, {
        repetiteurId: id,
        matiereId,
        niveauId,
        tarifHoraire,
      })
    }
  }

  await sequelize.transaction(async (transaction) => {
    
    const [repetiteur] = await Repetiteur.findOrCreate({ where: { utilisateurId: id }, transaction })
    await repetiteur.update({ presentation: biographie, experience, modes }, { transaction })

    const coordonnees = COORDONNEES_VILLES[ville] ?? COORDONNEES_VILLES.Conakry
    const localisation = await Localisation.findOne({ where: { utilisateurId: id }, transaction })
    if (!localisation) {
      await Localisation.create({ utilisateurId: id, ville, quartier, ...coordonnees }, { transaction })
    } else {
      const changements = { ville, quartier }
      if (localisation.ville !== ville) Object.assign(changements, coordonnees)
      await localisation.update(changements, { transaction })
    }

    await Enseignement.destroy({ where: { repetiteurId: id }, transaction })
    await Enseignement.bulkCreate([...enseignements.values()], { transaction })

    await Qualification.destroy({ where: { repetiteurId: id }, transaction })
    await Qualification.bulkCreate(
      [...new Set(qualifications)].map((diplome) => ({ repetiteurId: id, diplome })),
      { transaction },
    )
  })

  res.json(await lireProfil(id))
}

async function lireDisponibilites(id) {
  const lignes = await Disponibilite.findAll({ where: { repetiteurId: id, disponible: true } })
  const resultat = {}
  for (const ligne of lignes) {
    const creneau = Object.keys(CRENEAUX).find((c) => CRENEAUX[c].debut === ligne.heureDebut)
    if (!creneau) continue
    if (!resultat[ligne.jour]) resultat[ligne.jour] = []
    resultat[ligne.jour].push(creneau)
  }
  return resultat
}

export async function mesDisponibilites(req, res) {
  res.json(await lireDisponibilites(req.utilisateur.id))
}

export async function enregistrerDisponibilites(req, res) {
  const id = req.utilisateur.id

  const lignes = []
  for (const [jour, creneaux] of Object.entries(req.body)) {
    for (const creneau of creneaux) {
      lignes.push({
        repetiteurId: id,
        jour,
        heureDebut: CRENEAUX[creneau].debut,
        heureFin: CRENEAUX[creneau].fin,
        disponible: true,
      })
    }
  }

  await sequelize.transaction(async (transaction) => {
    await Disponibilite.destroy({ where: { repetiteurId: id }, transaction })
    await Disponibilite.bulkCreate(lignes, { transaction })
  })

  res.json(await lireDisponibilites(id))
}
export async function disponibilitesPubliques(req, res) {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) throw new ErreurHttp(404, 'Répétiteur introuvable.')
  res.json(await lireDisponibilites(id))
}