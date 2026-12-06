import { Op } from 'sequelize'
import { sequelize } from '../configuration/base.js'
import { Litige, Reservation, Paiement, Avis, Message } from '../modeles/index.js'
import { appliquerDecisionLitige } from '../services/paiementsService.js'
import { evenementsLitiges } from '../services/notificationsLitiges.js'
import { inclusionsLitige, versLitige } from '../utilitaires/formaterLitige.js'
import { ErreurHttp } from '../utilitaires/erreurs.js'
import journaliser from '../utilitaires/journal.js'

const ONGLETS = {
  A_TRAITER: ['OUVERT', 'EN_COURS'],
  RESOLU: ['RESOLU'],
  FERME: ['FERME'],
}

function idValide(valeur) {
  const id = Number(valeur)
  if (!Number.isInteger(id) || id <= 0) throw new ErreurHttp(404, 'Litige introuvable.')
  return id
}

export async function listerLitiges(req, res) {
  const onglet = ONGLETS[req.query.onglet] ? req.query.onglet : 'A_TRAITER'

  const [lignes, ...nombres] = await Promise.all([
    Litige.findAll({
      where: { statut: { [Op.in]: ONGLETS[onglet] } },
      include: inclusionsLitige(),
      // Les plus anciens d'abord quand il y a du travail en attente
      order: [['createdAt', onglet === 'A_TRAITER' ? 'ASC' : 'DESC']],
    }),
    ...Object.values(ONGLETS).map((statuts) => Litige.count({ where: { statut: { [Op.in]: statuts } } })),
  ])

  res.json({
    compteurs: Object.fromEntries(Object.keys(ONGLETS).map((cle, i) => [cle, nombres[i]])),
    litiges: lignes.map((l) => versLitige(l)),
  })
}

// Le dossier complet : réservation, paiement, avis et messages échangés
export async function detailLitige(req, res) {
  const id = idValide(req.params.id)

  const litige = await Litige.findByPk(id, { include: inclusionsLitige() })
  if (!litige) throw new ErreurHttp(404, 'Litige introuvable.')
  const r = litige.reservation

  const [paiement, avis, messages] = await Promise.all([
    Paiement.findOne({
      where: { reservationId: r.id, statut: { [Op.in]: ['REUSSI', 'REMBOURSE'] } },
      order: [['createdAt', 'DESC']],
    }),
    Avis.findOne({ where: { reservationId: r.id } }),
    Message.findAll({
      where: {
        [Op.or]: [
          { expediteurId: r.clientId, destinataireId: r.repetiteurId },
          { expediteurId: r.repetiteurId, destinataireId: r.clientId },
        ],
      },
      order: [['id', 'ASC']],
      limit: 200,
    }),
  ])

  // Lire les messages privés est une opération sensible : on la trace
  await journaliser('LITIGE_EXAMINE', {
    adminId: req.utilisateur.id,
    litigeId: id,
    messagesConsultes: messages.length,
  })

  res.json({
    litige: versLitige(litige),
    paiement: paiement && {
      statut: paiement.statut,
      montant: Number(paiement.montant),
      moyenPaiement: paiement.moyenPaiement,
      liberee: Boolean(paiement.dateLiberation),
      retirableDepuis: paiement.retirableDepuis,
      montantRembourse: Number(paiement.montantRembourse),
    },
    avis: avis && { note: avis.note, commentaire: avis.commentaire },
    messages: messages.map((m) => ({
      id: m.id,
      auteur: m.expediteurId === r.clientId ? 'client' : 'repetiteur',
      contenu: m.contenu,
      date: m.createdAt,
    })),
  })
}

export async function prendreEnCharge(req, res) {
  const id = idValide(req.params.id)

  const litige = await Litige.findByPk(id)
  if (!litige) throw new ErreurHttp(404, 'Litige introuvable.')
  if (litige.statut !== 'OUVERT') throw new ErreurHttp(409, "Ce litige n'est plus à prendre en charge.")

  await litige.update({ statut: 'EN_COURS', administrateurId: req.utilisateur.id })
  await journaliser('LITIGE_PRIS_EN_CHARGE', { adminId: req.utilisateur.id, litigeId: id })

  res.json({ id, statut: 'EN_COURS' })
}

export async function resoudre(req, res) {
  const id = idValide(req.params.id)
  const { typeDecision, montantRembourse, explication } = req.body
  let reservationId = null

  await sequelize.transaction(async (transaction) => {
    const litige = await Litige.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE })
    if (!litige) throw new ErreurHttp(404, 'Litige introuvable.')
    if (!['OUVERT', 'EN_COURS'].includes(litige.statut)) throw new ErreurHttp(409, 'Ce litige est déjà clos.')

    const reservation = await Reservation.findByPk(litige.reservationId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    })
    if (reservation.statut !== 'LITIGE') {
      throw new ErreurHttp(409, "La réservation n'est plus en litige : vérifie son état.")
    }
    reservationId = reservation.id

    const statutFinal = await appliquerDecisionLitige(reservation, typeDecision, montantRembourse, transaction)
    await reservation.update({ statut: statutFinal }, { transaction })

    await litige.update(
      {
        statut: 'RESOLU',
        administrateurId: req.utilisateur.id,
        typeDecision,
        montantRembourse: typeDecision === 'REMBOURSEMENT_PARTIEL' ? montantRembourse : null,
        decision: explication,
        dateResolution: new Date(),
      },
      { transaction },
    )
  })

  await journaliser('LITIGE_RESOLU', {
    adminId: req.utilisateur.id,
    litigeId: id,
    reservationId,
    typeDecision,
    montantRembourse: montantRembourse ?? null,
  })

  const complet = await Litige.findByPk(id, { include: inclusionsLitige() })
  await evenementsLitiges.resolu(versLitige(complet).reservation, typeDecision, montantRembourse, explication)

  res.json({ id, statut: 'RESOLU' })
}