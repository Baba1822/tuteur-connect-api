import { Op } from 'sequelize'
import { sequelize } from '../configuration/base.js'
import { verificationObligatoire } from '../utilitaires/verification.js'
import { evenements } from '../services/notificationsService.js'
import { litigePossible } from '../utilitaires/regleLitige.js'
import {
  Reservation,
  Repetiteur,
  Utilisateur,
  Enseignement,
  Matiere,
  Niveau,
  Disponibilite,
  Avis,
  Paiement,
} from '../modeles/index.js'
import { ErreurHttp } from '../utilitaires/erreurs.js'
import { versAvisSimple } from '../utilitaires/formaterAvis.js'
import { libererPaiement, rembourserReservation } from '../services/paiementsService.js'
import journaliser from '../utilitaires/journal.js'

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']

const STATUTS_BLOQUANTS = ['ACCEPTEE', 'CONFIRMEE', 'EN_COURS']


const TRANSITIONS = {
  repetiteur: {
    EN_ATTENTE: ['ACCEPTEE', 'REFUSEE'],
    ACCEPTEE: ['ANNULEE'],
    CONFIRMEE: ['TERMINEE', 'ANNULEE'], 
  },
  client: {
    EN_ATTENTE: ['ANNULEE'],
    ACCEPTEE: ['ANNULEE'],
    CONFIRMEE: ['ANNULEE'],
  },
}

const INCLUSIONS = [
  { model: Utilisateur, as: 'client' },
  { model: Repetiteur, as: 'repetiteur', include: [{ model: Utilisateur, as: 'utilisateur' }] },
  { model: Matiere, as: 'matiere' },
  { model: Niveau, as: 'niveau' },
  { model: Avis, as: 'avis' },
  { model: Paiement, as: 'paiements' },
  { model: Litige, as: 'litige' },
]

const enMinutes = (heure) => {
  const [h, m] = heure.split(':').map(Number)
  return h * 60 + m
}

function construireDate(dateTexte, heureTexte = '12:00') {
  const [annee, mois, jour] = dateTexte.split('-').map(Number)
  const [h, min] = heureTexte.split(':').map(Number)
  const date = new Date(annee, mois - 1, jour, h, min)
  const valide =
    date.getFullYear() === annee && date.getMonth() === mois - 1 && date.getDate() === jour
  return valide ? date : null
}

async function dansLesDisponibilites(repetiteurId, jour, debut, fin) {
  const lignes = await Disponibilite.findAll({ where: { repetiteurId, jour, disponible: true } })
  const plages = lignes
    .map((l) => [enMinutes(l.heureDebut), enMinutes(l.heureFin)])
    .sort((a, b) => a[0] - b[0])

  const fusion = []
  for (const [d, f] of plages) {
    const derniere = fusion[fusion.length - 1]
    if (derniere && d <= derniere[1]) derniere[1] = Math.max(derniere[1], f)
    else fusion.push([d, f])
  }
  return fusion.some(([d, f]) => d <= debut && fin <= f)
}

async function creneauLibre(repetiteurId, dateCours, debut, fin, transaction, ignorerId = null) {
  const existantes = await Reservation.findAll({
    where: {
      repetiteurId,
      dateCours,
      statut: { [Op.in]: STATUTS_BLOQUANTS },
      ...(ignorerId ? { id: { [Op.ne]: ignorerId } } : {}),
    },
    transaction,
  })
  return !existantes.some((r) => enMinutes(r.heureDebut) < fin && debut < enMinutes(r.heureFin))
}

export function versReservation(r) {
  const nomComplet = (u) => `${u.prenom} ${u.nom}`.trim()
  // Le paiement le plus récent (il peut y avoir eu une tentative échouée avant)
  const dernierPaiement = [...(r.paiements ?? [])].sort((a, b) => b.createdAt - a.createdAt)[0]

  return {
    id: r.id,
    statut: r.statut,
    dateCours: r.dateCours,
    heureDebut: r.heureDebut.slice(0, 5),
    heureFin: r.heureFin.slice(0, 5),
    duree: Number(r.duree),
    tarifHoraire: Number(r.tarifHoraire),
    montantTotal: Number(r.montantTotal),
    modeCours: r.modeCours,
    lieuCours: r.lieuCours,
    matiere: r.matiere.nom,
    niveau: r.niveau.libelle,
    client: { id: r.client.id, nom: nomComplet(r.client) },
    repetiteur: { id: r.repetiteurId, nom: nomComplet(r.repetiteur.utilisateur) },
    creeLe: r.createdAt,
    avis: r.avis ? versAvisSimple(r.avis) : null,
    paiement: dernierPaiement
      ? {
          id: dernierPaiement.id,
          statut: dernierPaiement.statut,
          montant: Number(dernierPaiement.montant),
          moyenPaiement: dernierPaiement.moyenPaiement,
          reference: dernierPaiement.referenceTransaction,
        }
      : null,
    litige: r.litige ? { id: r.litige.id, statut: r.litige.statut } : null,
    litigePossible: litigePossible(r, dernierPaiement),
  }
}
export const charger = (id) => Reservation.findByPk(id, { include: INCLUSIONS })


export async function creer(req, res) {
  const { repetiteurId, matiere, niveau, dateCours, heureDebut, heureFin, modeCours, lieuCours } = req.body

  const debut = enMinutes(heureDebut)
  const fin = enMinutes(heureFin)
  if (fin <= debut) throw new ErreurHttp(400, "L'heure de fin doit être après l'heure de début.")

  const duree = (fin - debut) / 60
  if (duree < 1 || duree > 4) throw new ErreurHttp(400, 'Un cours dure entre 1 et 4 heures.')

  const debutDate = construireDate(dateCours, heureDebut)
  if (!debutDate) throw new ErreurHttp(400, "Cette date n'existe pas.")
  if (debutDate <= new Date()) throw new ErreurHttp(400, 'Le cours doit avoir lieu dans le futur.')

  const [matiereLigne, niveauLigne] = await Promise.all([
    Matiere.findOne({ where: { nom: matiere } }),
    Niveau.findOne({ where: { libelle: niveau } }),
  ])
  if (!matiereLigne) throw new ErreurHttp(400, `Matière inconnue : ${matiere}.`)
  if (!niveauLigne) throw new ErreurHttp(400, `Niveau inconnu : ${niveau}.`)

  const repetiteur = await Repetiteur.findByPk(repetiteurId, {
    include: [{ model: Utilisateur, as: 'utilisateur' }],
  })
    if (verificationObligatoire() && repetiteur.statutVerification !== 'VALIDE') {
    throw new ErreurHttp(409, "Ce répétiteur n'a pas encore été vérifié.")
  }
  if (!repetiteur || repetiteur.utilisateur.statut !== 'actif') {
    throw new ErreurHttp(404, 'Répétiteur introuvable.')
  }

  const enseignement = await Enseignement.findOne({
    where: { repetiteurId, matiereId: matiereLigne.id, niveauId: niveauLigne.id },
  })
  if (!enseignement) {
    throw new ErreurHttp(400, "Ce répétiteur n'enseigne pas cette matière à ce niveau.")
  }
  if (!(repetiteur.modes ?? []).includes(modeCours)) {
    throw new ErreurHttp(400, 'Ce répétiteur ne propose pas ce mode de cours.')
  }
  if (modeCours === 'À domicile' && !lieuCours) {
    throw new ErreurHttp(400, "Indique l'adresse du cours à domicile.")
  }

  const jour = JOURS[debutDate.getDay()]
  if (!(await dansLesDisponibilites(repetiteurId, jour, debut, fin))) {
    throw new ErreurHttp(409, "Le répétiteur n'est pas disponible sur ce créneau.")
  }

  const tarifHoraire = Number(enseignement.tarifHoraire)

  const reservation = await sequelize.transaction(async (transaction) => {
    
    await Repetiteur.findByPk(repetiteurId, { transaction, lock: transaction.LOCK.UPDATE })

    if (!(await creneauLibre(repetiteurId, dateCours, debut, fin, transaction))) {
      throw new ErreurHttp(409, 'Ce créneau est déjà réservé.')
    }

    return Reservation.create(
      {
        clientId: req.utilisateur.id,
        repetiteurId,
        matiereId: matiereLigne.id,
        niveauId: niveauLigne.id,
        dateCours,
        heureDebut,
        heureFin,
        duree,
        tarifHoraire,
        montantTotal: tarifHoraire * duree,
        modeCours,
        lieuCours: lieuCours || null,
      },
      { transaction },
    )
  })

    const vue = versReservation(await charger(reservation.id))
  await evenements.demandeCreee(vue)

  res.status(201).json(vue)
}


export async function lister(req, res) {
  const u = req.utilisateur
  const where =
    u.role === 'client' ? { clientId: u.id } : u.role === 'repetiteur' ? { repetiteurId: u.id } : {}

  const lignes = await Reservation.findAll({
    where,
    include: INCLUSIONS,
    order: [['dateCours', 'DESC'], ['heureDebut', 'DESC']],
  })
  res.json(lignes.map(versReservation))
}

export async function changerStatut(req, res) {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) throw new ErreurHttp(404, 'Réservation introuvable.')

  const { statut } = req.body
  const utilisateurId = req.utilisateur.id
  let evenement = null // pour le journal des opérations financières
  let roleActeur = null // qui a fait le changement : pour savoir qui prévenir

  await sequelize.transaction(async (transaction) => {
    const reservation = await Reservation.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE })

    // 404 (et non 403) pour ne pas révéler l'existence de la réservation à un tiers
    const estClient = reservation?.clientId === utilisateurId
    const estRepetiteur = reservation?.repetiteurId === utilisateurId
    if (!reservation || (!estClient && !estRepetiteur)) {
      throw new ErreurHttp(404, 'Réservation introuvable.')
    }

    const role = estRepetiteur ? 'repetiteur' : 'client'
    roleActeur = role
    const autorises = TRANSITIONS[role][reservation.statut] ?? []
    if (!autorises.includes(statut)) {
      throw new ErreurHttp(
        409,
        `Impossible de passer cette réservation de « ${reservation.statut} » à « ${statut} ».`,
      )
    }

    const debutDate = construireDate(reservation.dateCours, reservation.heureDebut)
    let statutFinal = statut

    if (statut === 'ACCEPTEE') {
      if (debutDate <= new Date()) throw new ErreurHttp(409, 'Ce cours est déjà passé.')

      await Repetiteur.findByPk(reservation.repetiteurId, { transaction, lock: transaction.LOCK.UPDATE })
      const libre = await creneauLibre(
        reservation.repetiteurId,
        reservation.dateCours,
        enMinutes(reservation.heureDebut),
        enMinutes(reservation.heureFin),
        transaction,
        reservation.id,
      )
      if (!libre) {
        throw new ErreurHttp(409, 'Ce créneau est déjà pris par une autre réservation acceptée.')
      }
    }

    if (statut === 'TERMINEE') {
      if (debutDate > new Date()) throw new ErreurHttp(409, "Le cours n'a pas encore eu lieu.")
      // Le cours est fait : l'argent sécurisé est libéré, la commission est prélevée
      if (await libererPaiement(reservation, transaction)) evenement = 'PAIEMENT_LIBERE'
    }

    if (statut === 'ANNULEE') {
      // Si le cours était payé, le client est remboursé et la réservation devient REMBOURSEE
      if (await rembourserReservation(reservation, transaction)) {
        statutFinal = 'REMBOURSEE'
        evenement = 'PAIEMENT_REMBOURSE'
      }
    }

    reservation.statut = statutFinal
    await reservation.save({ transaction })
  })

  if (evenement) {
    await journaliser(evenement, { reservationId: id, parUtilisateurId: utilisateurId })
  }

  const vue = versReservation(await charger(id))
  await evenements.reservationMiseAJour(vue, statut, roleActeur)

  res.json(vue)
}