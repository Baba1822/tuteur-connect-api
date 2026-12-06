import { Op } from 'sequelize'
import {
  Repetiteur,
  Utilisateur,
  Localisation,
  Enseignement,
  Matiere,
  Niveau,
  Qualification,
  Reservation,
  Avis,
} from '../modeles/index.js'
import { versRepetiteurPublic } from '../utilitaires/formaterRepetiteur.js'
import { filtreVerifie } from '../utilitaires/verification.js'
import { ErreurHttp } from '../utilitaires/erreurs.js'

// Tout ce qu'il faut charger pour afficher un répétiteur
// (le where sur l'utilisateur écarte automatiquement les comptes suspendus)
const INCLUSIONS = [
  {
    model: Utilisateur,
    as: 'utilisateur',
    where: { statut: 'actif' },
    include: [{ model: Localisation, as: 'localisation' }],
  },
  {
    model: Enseignement,
    as: 'enseignements',
    include: [
      { model: Matiere, as: 'matiere' },
      { model: Niveau, as: 'niveau' },
    ],
  },
  { model: Qualification, as: 'qualifications' },
]

const normaliser = (texte = '') => String(texte).trim().toLowerCase()

// Transforme "80000" en 80000, et "" ou "abc" en null
function nombre(valeur) {
  if (valeur === undefined || valeur === '') return null
  const n = Number(valeur)
  return Number.isFinite(n) ? n : null
}

// Les avis des répétiteurs demandés, rangés par répétiteur (les plus récents d'abord)
async function avisParRepetiteur(ids) {
  const resultat = new Map()
  if (ids.length === 0) return resultat

  const lignes = await Avis.findAll({
    include: [
      {
        model: Reservation,
        as: 'reservation',
        where: { repetiteurId: { [Op.in]: ids } },
        include: [{ model: Utilisateur, as: 'client' }],
      },
    ],
    order: [['createdAt', 'DESC']],
  })

  for (const a of lignes) {
    const cle = a.reservation.repetiteurId
    if (!resultat.has(cle)) resultat.set(cle, [])
    resultat.get(cle).push(a)
  }
  return resultat
}

export async function lister(req, res) {
  const { recherche, matiere, niveau, ville, mode, tri } = req.query
  const prixMaximum = nombre(req.query.prixMax)
  const noteMinimum = nombre(req.query.noteMin)
  const texte = normaliser(recherche)

  // Seuls les répétiteurs vérifiés sont proposés (sauf si la règle est désactivée)
  const lignes = await Repetiteur.findAll({ where: filtreVerifie(), include: INCLUSIONS })

  const retenus = lignes.filter((r) => {
    // Un profil sans aucun enseignement n'est pas encore complété : on ne l'affiche pas
    if (r.enseignements.length === 0) return false

    const u = r.utilisateur
    const lieu = u.localisation

    if (ville && lieu?.ville !== ville) return false
    if (mode && !(r.modes ?? []).includes(mode)) return false
    if (noteMinimum !== null && Number(r.noteMoyenne) < noteMinimum) return false

    // Les enseignements qui correspondent à la matière et au niveau demandés
    const correspondants = r.enseignements.filter(
      (e) => (!matiere || e.matiere.nom === matiere) && (!niveau || e.niveau.libelle === niveau),
    )
    if (correspondants.length === 0) return false

    if (prixMaximum !== null) {
      const moinsCher = Math.min(...correspondants.map((e) => Number(e.tarifHoraire)))
      if (moinsCher > prixMaximum) return false
    }

    if (texte) {
      const contenu = normaliser(
        `${u.prenom} ${u.nom} ${lieu?.quartier ?? ''} ${r.enseignements.map((e) => e.matiere.nom).join(' ')}`,
      )
      if (!contenu.includes(texte)) return false
    }
    return true
  })

  const avis = await avisParRepetiteur(retenus.map((r) => r.utilisateurId))
  const liste = retenus.map((r) => versRepetiteurPublic(r, avis.get(r.utilisateurId) ?? []))

  if (tri === 'prix-croissant') liste.sort((a, b) => a.tarifHoraire - b.tarifHoraire)
  else if (tri === 'prix-decroissant') liste.sort((a, b) => b.tarifHoraire - a.tarifHoraire)
  else liste.sort((a, b) => b.note - a.note || b.experience - a.experience) // note ou pertinence

  res.json(liste)
}

export async function detail(req, res) {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) throw new ErreurHttp(404, 'Répétiteur introuvable.')

  const repetiteur = await Repetiteur.findOne({
    where: { utilisateurId: id, ...filtreVerifie() },
    include: INCLUSIONS,
  })
  if (!repetiteur || repetiteur.enseignements.length === 0) {
    throw new ErreurHttp(404, 'Répétiteur introuvable.')
  }

  const avis = await avisParRepetiteur([id])
  res.json(versRepetiteurPublic(repetiteur, avis.get(id) ?? []))
}