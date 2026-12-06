import { sequelize } from '../configuration/base.js'
import { Avis, Reservation, Repetiteur } from '../modeles/index.js'
import { versAvisSimple } from '../utilitaires/formaterAvis.js'
import { ErreurHttp } from '../utilitaires/erreurs.js'
import { evenements } from '../services/notificationsService.js'
import journaliser from '../utilitaires/journal.js'

function idValide(valeur, message) {
  const id = Number(valeur)
  if (!Number.isInteger(id)) throw new ErreurHttp(404, message)
  return id
}

async function recalculerNote(repetiteurId, transaction) {
  const avis = await Avis.findAll({
    include: [{ model: Reservation, as: 'reservation', attributes: [], where: { repetiteurId } }],
    transaction,
  })
  const total = avis.reduce((somme, a) => somme + a.note, 0)
  const moyenne = avis.length ? Math.round((total / avis.length) * 100) / 100 : 0

  await Repetiteur.update(
    { noteMoyenne: moyenne },
    { where: { utilisateurId: repetiteurId }, transaction },
  )
}

export async function publier(req, res) {
  const reservationId = idValide(req.params.id, 'Réservation introuvable.')
  const { note, commentaire } = req.body

  const avis = await sequelize.transaction(async (transaction) => {
    const reservation = await Reservation.findByPk(reservationId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    })

    if (!reservation || reservation.clientId !== req.utilisateur.id) {
      throw new ErreurHttp(404, 'Réservation introuvable.')
    }
    if (reservation.statut !== 'TERMINEE') {
      throw new ErreurHttp(409, 'Tu pourras donner ton avis une fois le cours terminé.')
    }
    if (await Avis.findOne({ where: { reservationId }, transaction })) {
      throw new ErreurHttp(409, 'Tu as déjà donné ton avis sur ce cours.')
    }

    const cree = await Avis.create({ reservationId, note, commentaire: commentaire || null }, { transaction })
    await recalculerNote(reservation.repetiteurId, transaction)
    return cree
  })
    const reservationAvis = await Reservation.findByPk(reservationId)
  await evenements.avisPublie(reservationAvis.repetiteurId, req.utilisateur.prenom, note)

  res.status(201).json(versAvisSimple(avis))
}

export async function modifier(req, res) {
  const id = idValide(req.params.id, 'Avis introuvable.')
  const { note, commentaire } = req.body

  const avis = await Avis.findByPk(id, { include: [{ model: Reservation, as: 'reservation' }] })
  if (!avis || avis.reservation.clientId !== req.utilisateur.id) {
    throw new ErreurHttp(404, 'Avis introuvable.')
  }

  await sequelize.transaction(async (transaction) => {
    await avis.update({ note, commentaire: commentaire || null }, { transaction })
    await recalculerNote(avis.reservation.repetiteurId, transaction)
  })

  res.json(versAvisSimple(avis))
}

export async function supprimer(req, res) {
  const id = idValide(req.params.id, 'Avis introuvable.')

  const avis = await Avis.findByPk(id, { include: [{ model: Reservation, as: 'reservation' }] })
  const estAdmin = req.utilisateur.role === 'admin'
  const estAuteur = avis?.reservation.clientId === req.utilisateur.id
  if (!avis || (!estAuteur && !estAdmin)) throw new ErreurHttp(404, 'Avis introuvable.')

  await sequelize.transaction(async (transaction) => {
    await avis.destroy({ transaction })
    await recalculerNote(avis.reservation.repetiteurId, transaction)
  })

  if (estAdmin) {
    await journaliser('AVIS_SUPPRIME_PAR_ADMIN', {
      adminId: req.utilisateur.id,
      avisId: id,
      repetiteurId: avis.reservation.repetiteurId,
    })
  }

  res.status(204).send()
}