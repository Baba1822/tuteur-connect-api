import { Matiere, Niveau, Enseignement, Reservation } from '../modeles/index.js'
import { ErreurHttp } from '../utilitaires/erreurs.js'

const TYPES = {
  matieres: { Modele: Matiere, champ: 'nom', cle: 'matiereId' },
  niveaux: { Modele: Niveau, champ: 'libelle', cle: 'niveauId' },
}

function typeValide(type) {
  const definition = TYPES[type]
  if (!definition) throw new ErreurHttp(404, 'Liste introuvable.')
  return definition
}


async function referentielComplet() {
  const [matieres, niveaux] = await Promise.all([
    Matiere.findAll({ order: [['id', 'ASC']] }),
    Niveau.findAll({ order: [['id', 'ASC']] }),
  ])
  return {
    matieres: matieres.map((m) => m.nom),
    niveaux: niveaux.map((n) => n.libelle),
  }
}

export async function lire(req, res) {
  res.json(await referentielComplet())
}

export async function ajouter(req, res) {
  const { Modele, champ } = typeValide(req.params.type)
  const { nom } = req.body

  
  const existe = await Modele.findOne({ where: { [champ]: nom } })
  if (existe) throw new ErreurHttp(409, `« ${nom} » existe déjà.`)

  await Modele.create({ [champ]: nom })
  res.status(201).json(await referentielComplet())
}

export async function supprimer(req, res) {
  const { Modele, champ, cle } = typeValide(req.params.type)
  const nom = req.params.nom

  const element = await Modele.findOne({ where: { [champ]: nom } })
  if (!element) throw new ErreurHttp(404, 'Élément introuvable.')

  const utilisations =
    (await Enseignement.count({ where: { [cle]: element.id } })) +
    (await Reservation.count({ where: { [cle]: element.id } }))
  if (utilisations > 0) {
    throw new ErreurHttp(
      409,
      `Impossible de supprimer « ${nom} » : elle est encore utilisée par des répétiteurs ou des réservations.`,
    )
  }
}