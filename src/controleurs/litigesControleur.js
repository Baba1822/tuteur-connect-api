import { Op } from 'sequelize'
import { sequelize } from '../configuration/base.js'
import { Litige, Reservation, Paiement } from '../modeles/index.js'
import { versReservation, charger } from './reservationsControleur.js'
import { inclusionsLitige, versLitige } from '../utilitaires/formaterLitige.js'
import { raisonLitigeImpossible } from '../utilitaires/regleLitige.js'
import { evenementsLitiges } from '../services/notificationsLitiges.js'
import { ErreurHttp } from '../utilitaires/erreurs.js'
import journaliser from '../utilitaires/journal.js'

function idValide(valeur) {
  const id = Number(valeur)
  if (!Number.isInteger(id) || id <= 0) throw new ErreurHttp(404, 'Litige introuvable.')
  return id
}

// ---------- Ouvrir un litige sur une réservation ----------

export async function ouvrir(req, res) {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) throw new ErreurHttp(404, 'Réservation introuvable.')
  const { motif, description } = req.body
  const moi = req.utilisateur.id

  const litige = await sequelize.transaction(async (transaction) => {
    // Verrou : impossible d'ouvrir deux litiges en même temps sur le même cours
    const reservation = await Reservation.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE })
    if (!reservation || (reservation.clientId !== moi && reservation.repetiteurId !== moi)) {
      throw new ErreurHttp(404, 'Réservation introuvable.')
    }

    const [paiement, existant] = await Promise.all([
      Paiement.findOne({ where: { reservationId: id, statut: 'REUSSI' }, transaction }),
      Litige.findOne({ where: { reservationId: id }, transaction }),
    ])
    if (existant) throw new ErreurHttp(409, 'Un litige a déjà été ouvert pour ce cours.')

    const raison = raisonLitigeImpossible(reservation, paiement)
    if (raison) throw new ErreurHttp(409, raison)

    const cree = await Litige.create(
      { reservationId: id, ouvertParId: moi, motif, description, statutAvantLitige: reservation.statut },
      { transaction },
    )
    await reservation.update({ statut: 'LITIGE' }, { transaction })
    return cree
  })

  await journaliser('LITIGE_OUVERT', { litigeId: litige.id, reservationId: id, ouvertParId: moi, motif })

  const vue = versReservation(await charger(id))
  const estClient = vue.client.id === moi
  await evenementsLitiges.ouvert(
    vue,
    estClient ? vue.client.nom : vue.repetiteur.nom,
    estClient ? vue.repetiteur.id : vue.client.id,
  )

  const complet = await Litige.findByPk(litige.id, { include: inclusionsLitige() })
  res.status(201).json({ litige: versLitige(complet, moi), reservation: vue })
}

// ---------- Mes litiges ----------

export async function mesLitiges(req, res) {
  const moi = req.utilisateur.id

  const lignes = await Litige.findAll({
    include: inclusionsLitige({ [Op.or]: [{ clientId: moi }, { repetiteurId: moi }] }),
    order: [['createdAt', 'DESC']],
  })
  res.json(lignes.map((l) => versLitige(l, moi)))
}

// ---------- L'autre partie donne sa version ----------

export async function repondre(req, res) {
  const id = idValide(req.params.id)
  const moi = req.utilisateur.id

  const litige = await Litige.findByPk(id, { include: inclusionsLitige() })
  const r = litige?.reservation
  if (!litige || (r.clientId !== moi && r.repetiteurId !== moi)) throw new ErreurHttp(404, 'Litige introuvable.')

  if (litige.ouvertParId === moi) {
    throw new ErreurHttp(403, "Tu as ouvert ce litige : c'est à l'autre partie de répondre.")
  }
  if (!['OUVERT', 'EN_COURS'].includes(litige.statut)) throw new ErreurHttp(409, 'Ce litige est clos.')

  await litige.update({ reponse: req.body.reponse })

  const vue = versLitige(litige, moi)
  const monNom = r.clientId === moi ? vue.reservation.client.nom : vue.reservation.repetiteur.nom
  await evenementsLitiges.reponse(litige.ouvertParId, monNom)

  res.json(vue)
}

// ---------- Retirer son litige (tant qu'aucun administrateur ne s'en est occupé) ----------

export async function fermer(req, res) {
  const id = idValide(req.params.id)
  const moi = req.utilisateur.id

  await sequelize.transaction(async (transaction) => {
    const litige = await Litige.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE })
    if (!litige || litige.ouvertParId !== moi) throw new ErreurHttp(404, 'Litige introuvable.')
    if (litige.statut !== 'OUVERT') {
      throw new ErreurHttp(409, "Ce litige est déjà en cours d'examen : seul un administrateur peut le clore.")
    }

    const reservation = await Reservation.findByPk(litige.reservationId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    })
    // La réservation retrouve l'état qu'elle avait avant le litige
    await reservation.update({ statut: litige.statutAvantLitige }, { transaction })
    await litige.update({ statut: 'FERME', dateResolution: new Date() }, { transaction })
  })

  await journaliser('LITIGE_FERME', { litigeId: id, parUtilisateurId: moi })

  const complet = await Litige.findByPk(id, { include: inclusionsLitige() })
  res.json(versLitige(complet, moi))
}