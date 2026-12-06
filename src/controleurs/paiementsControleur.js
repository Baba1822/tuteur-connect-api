import { Op } from 'sequelize'
import { sequelize } from '../configuration/base.js'
import {
  Paiement,
  Commission,
  Retrait,
  Reservation,
  Repetiteur,
  Utilisateur,
  Matiere,
  Niveau,
} from '../modeles/index.js'
import {
  encaisserReservation,
  calculerPortefeuille,
  calculerCommission,
  masquerTelephone,
  pourcentCommission,
  retraitMinimum,
} from '../services/paiementsService.js'
import { evenements } from '../services/notificationsService.js'
import { delaiGarantieHeures } from '../utilitaires/regleLitige.js'
import { versReservation, charger } from './reservationsControleur.js'
import { ErreurHttp } from '../utilitaires/erreurs.js'
import journaliser from '../utilitaires/journal.js'

const formatNombre = (n) => new Intl.NumberFormat('fr-FR').format(n)
const nomComplet = (u) => `${u.prenom} ${u.nom}`.trim()

const MESSAGES_STATUT = {
  EN_ATTENTE: "Le répétiteur doit d'abord accepter ta demande avant que tu puisses payer.",
  CONFIRMEE: 'Cette réservation est déjà payée.',
  EN_COURS: 'Cette réservation est déjà payée.',
  TERMINEE: 'Cette réservation est déjà payée.',
  LITIGE: 'Cette réservation fait l\'objet d\'un litige.',
}

// ---------- Le client paie ----------

export async function payer(req, res) {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) throw new ErreurHttp(404, 'Réservation introuvable.')
  const { moyenPaiement, telephone } = req.body

  const paiement = await sequelize.transaction(async (transaction) => {
    // Verrou : impossible de payer deux fois la même réservation en cliquant vite
    const reservation = await Reservation.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE })
    if (!reservation || reservation.clientId !== req.utilisateur.id) {
      throw new ErreurHttp(404, 'Réservation introuvable.')
    }

    if (reservation.statut !== 'ACCEPTEE') {
      throw new ErreurHttp(409, MESSAGES_STATUT[reservation.statut] ?? "Cette réservation n'est plus active.")
    }
    if (new Date(`${reservation.dateCours}T${reservation.heureDebut}`) <= new Date()) {
      throw new ErreurHttp(409, 'Ce cours est déjà passé.')
    }

    return encaisserReservation(reservation, { moyenPaiement, telephone }, transaction)
  })

  // Un échec est conservé en base (la transaction est déjà validée) puis signalé au client
  if (paiement.statut === 'ECHOUE') {
    await journaliser('PAIEMENT_ECHOUE', { reservationId: id, clientId: req.utilisateur.id })
    throw new ErreurHttp(402, paiement.motifEchec)
  }

  await journaliser('PAIEMENT_REUSSI', {
    reservationId: id,
    clientId: req.utilisateur.id,
    montant: Number(paiement.montant),
    reference: paiement.referenceTransaction,
  })

  const reservation = versReservation(await charger(id))
  await evenements.paiementRecu(reservation)

  res.status(201).json({
    paiement: {
      id: paiement.id,
      statut: paiement.statut,
      montant: Number(paiement.montant),
      reference: paiement.referenceTransaction,
    },
    reservation,
  })
}

// ---------- Historique (client : ce qu'il a payé, répétiteur : ce qu'il a reçu) ----------

function versPaiement(p, role) {
  const r = p.reservation
  const montant = Number(p.montant)
  const rembourse = Number(p.montantRembourse)
  const montantNet = montant - rembourse
  const commission = p.commission ? Number(p.commission.montant) : null

  return {
    id: p.id,
    date: p.createdAt,
    montant,
    montantRembourse: rembourse,
    statut: p.statut,
    moyenPaiement: p.moyenPaiement,
    telephone: p.telephoneMasque,
    reference: p.referenceTransaction,
    motifEchec: p.motifEchec,
    liberee: Boolean(p.dateLiberation),
    // Le détail de la commission n'est montré qu'au répétiteur (undefined = absent du JSON)
    commission: role === 'repetiteur' ? commission : undefined,
    partRepetiteur:
      role === 'repetiteur'
        ? commission !== null
          ? montantNet - commission
          : calculerCommission(montantNet).partRepetiteur
        : undefined,
    retirableDepuis: role === 'repetiteur' ? p.retirableDepuis : undefined,
    reservation: {
      id: r.id,
      matiere: r.matiere.nom,
      niveau: r.niveau.libelle,
      dateCours: r.dateCours,
      contrepartie: role === 'client' ? nomComplet(r.repetiteur.utilisateur) : nomComplet(r.client),
    },
  }
}

export async function historique(req, res) {
  const u = req.utilisateur

  const paiements = await Paiement.findAll({
    // Le répétiteur ne voit pas les tentatives échouées du client
    where: u.role === 'repetiteur' ? { statut: { [Op.in]: ['REUSSI', 'REMBOURSE'] } } : {},
    include: [
      {
        model: Reservation,
        as: 'reservation',
        where: u.role === 'client' ? { clientId: u.id } : { repetiteurId: u.id },
        include: [
          { model: Matiere, as: 'matiere' },
          { model: Niveau, as: 'niveau' },
          { model: Utilisateur, as: 'client' },
          { model: Repetiteur, as: 'repetiteur', include: [{ model: Utilisateur, as: 'utilisateur' }] },
        ],
      },
      { model: Commission, as: 'commission' },
    ],
    order: [['createdAt', 'DESC']],
  })

  res.json(paiements.map((p) => versPaiement(p, u.role)))
}

// ---------- Portefeuille et retraits du répétiteur ----------

// Le numéro complet ne sort jamais de l'API
export const versRetrait = (r) => ({
  id: r.id,
  montant: Number(r.montant),
  statut: r.statut,
  moyenPaiement: r.moyenPaiement,
  telephone: masquerTelephone(r.telephone),
  date: r.createdAt,
  dateTraitement: r.dateTraitement,
  reference: r.referenceTransaction,
})

export async function portefeuille(req, res) {
  const p = await calculerPortefeuille(req.utilisateur.id)

  res.json({
    soldeDisponible: p.soldeDisponible,
    enGarantie: p.enGarantie,
    enAttente: p.enAttente,
    enLitige: p.enLitige,
    totalGagne: p.totalGagne,
    commissionsPayees: p.commissionsPayees,
    totalRetire: p.totalRetire,
    tauxCommission: pourcentCommission(),
    retraitMinimum: retraitMinimum(),
    delaiGarantieHeures: delaiGarantieHeures(),
    retraits: p.retraits.map(versRetrait),
  })
}

export async function demanderRetrait(req, res) {
  const { montant, moyenPaiement, telephone } = req.body

  if (montant < retraitMinimum()) {
    throw new ErreurHttp(400, `Le retrait minimum est de ${formatNombre(retraitMinimum())} GNF.`)
  }

  const retrait = await sequelize.transaction(async (transaction) => {
    // Verrou sur le répétiteur : deux demandes simultanées ne peuvent pas dépasser le solde
    await Repetiteur.findByPk(req.utilisateur.id, { transaction, lock: transaction.LOCK.UPDATE })

    const { soldeDisponible } = await calculerPortefeuille(req.utilisateur.id, transaction)
    if (montant > soldeDisponible) {
      throw new ErreurHttp(
        409,
        `Solde insuffisant : tu peux retirer au maximum ${formatNombre(Math.max(0, soldeDisponible))} GNF.`,
      )
    }

    return Retrait.create(
      { repetiteurId: req.utilisateur.id, montant, moyenPaiement, telephone },
      { transaction },
    )
  })

  await journaliser('RETRAIT_DEMANDE', { retraitId: retrait.id, repetiteurId: req.utilisateur.id, montant })
  await evenements.retraitDemande(`${req.utilisateur.prenom} ${req.utilisateur.nom}`, montant)

  res.status(201).json(versRetrait(retrait))
}