
import { Op } from 'sequelize'
import { sequelize } from '../configuration/base.js'
import {
  Utilisateur,
  Repetiteur,
  Localisation,
  Enseignement,
  Disponibilite,
  Qualification,
  Reservation,
  Paiement,
  Retrait,
  DocumentVerification,
} from '../modeles/index.js'
import { versClient } from '../utilitaires/formaterUtilisateur.js'
import { supprimerFichier } from '../utilitaires/fichiers.js'
import { ErreurHttp } from '../utilitaires/erreurs.js'
import journaliser from '../utilitaires/journal.js'


async function trouverCible(req, messageAdmin) {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) throw new ErreurHttp(404, 'Utilisateur introuvable.')

  const cible = await Utilisateur.findByPk(id)
  if (!cible) throw new ErreurHttp(404, 'Utilisateur introuvable.')
  if (cible.role === 'admin') throw new ErreurHttp(403, messageAdmin)

  return cible
}

export async function lister(req, res) {
  const utilisateurs = await Utilisateur.findAll({ order: [['id', 'ASC']] })
  res.json(utilisateurs.map(versClient))
}

export async function changerStatut(req, res) {
  const cible = await trouverCible(req, 'Un compte administrateur ne peut pas être suspendu.')
  const { statut } = req.body

  cible.statut = statut
  await cible.save()

  await journaliser(statut === 'suspendu' ? 'COMPTE_SUSPENDU' : 'COMPTE_REACTIVE', {
    adminId: req.utilisateur.id,
    cibleId: cible.id,
    cibleEmail: cible.email,
  })

  res.json(versClient(cible))
}

export async function supprimer(req, res) {
  const cible = await trouverCible(req, 'Un compte administrateur ne peut pas être supprimé.')

  // Un compte lié à de l'argent (paiements ou retraits) garde son historique : on le suspend plutôt
  const reservations = await Reservation.findAll({
    where: { [Op.or]: [{ clientId: cible.id }, { repetiteurId: cible.id }] },
    attributes: ['id'],
  })
  const ids = reservations.map((r) => r.id)
  const nbPaiements = ids.length
    ? await Paiement.count({ where: { reservationId: { [Op.in]: ids } } })
    : 0
  const nbRetraits = await Retrait.count({ where: { repetiteurId: cible.id } })

  if (nbPaiements + nbRetraits > 0) {
    throw new ErreurHttp(
      409,
      'Ce compte a un historique de paiements : il ne peut pas être supprimé. Suspends-le plutôt.',
    )
  }

  // On garde la liste des documents pour effacer aussi les fichiers du disque
  const documents = await DocumentVerification.findAll({ where: { repetiteurId: cible.id } })

  await sequelize.transaction(async (transaction) => {
    const id = cible.id
    await Reservation.destroy({
      where: { [Op.or]: [{ clientId: id }, { repetiteurId: id }] },
      transaction,
    })
    await DocumentVerification.destroy({ where: { repetiteurId: id }, transaction })
    await Enseignement.destroy({ where: { repetiteurId: id }, transaction })
    await Disponibilite.destroy({ where: { repetiteurId: id }, transaction })
    await Qualification.destroy({ where: { repetiteurId: id }, transaction })
    await Repetiteur.destroy({ where: { utilisateurId: id }, transaction })
    await Localisation.destroy({ where: { utilisateurId: id }, transaction })
    await cible.destroy({ transaction })
  })

  await Promise.all(documents.map((d) => supprimerFichier(d.cheminFichier)))

  await journaliser('COMPTE_SUPPRIME', {
    adminId: req.utilisateur.id,
    cibleId: cible.id,
    cibleEmail: cible.email,
    cibleRole: cible.role,
  })

  res.status(204).send()
}