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
import * as prestataire from '../services/prestataireSimule.js'
import { evenements } from '../services/notificationsService.js'
import { versRetrait } from './paiementsControleur.js'
import { ErreurHttp } from '../utilitaires/erreurs.js'
import journaliser from '../utilitaires/journal.js'

const nomComplet = (u) => `${u.prenom} ${u.nom}`.trim()
// Sequelize renvoie NaN ou null quand il n'y a aucune ligne à additionner
const nombre = (valeur) => Number(valeur) || 0

export async function tableauFinances(req, res) {
  const [brut, dejaRembourse, securise, rembourseTotal, commissions, retraitsEnAttente, montantRetraitsEnAttente] =
    await Promise.all([
      Paiement.sum('montant', { where: { statut: 'REUSSI' } }),
      Paiement.sum('montantRembourse', { where: { statut: 'REUSSI' } }),
      Paiement.sum('montant', { where: { statut: 'REUSSI', dateLiberation: null } }),
      Paiement.sum('montant', { where: { statut: 'REMBOURSE' } }),
      Commission.sum('montant'),
      Retrait.count({ where: { statut: 'EN_ATTENTE' } }),
      Retrait.sum('montant', { where: { statut: 'EN_ATTENTE' } }),
    ])

  const encaisse = nombre(brut) - nombre(dejaRembourse)

  const paiements = await Paiement.findAll({
    include: [
      {
        model: Reservation,
        as: 'reservation',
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
    limit: 200,
  })

  const retraits = await Retrait.findAll({
    include: [{ model: Repetiteur, as: 'repetiteur', include: [{ model: Utilisateur, as: 'utilisateur' }] }],
    order: [['createdAt', 'DESC']],
    limit: 200,
  })

  res.json({
    statistiques: {
      encaisse,
      securise: nombre(securise),
      libere: encaisse - nombre(securise),
      rembourse: nombre(rembourseTotal) + nombre(dejaRembourse),
      commissions: nombre(commissions),
      retraitsEnAttente,
      montantRetraitsEnAttente: nombre(montantRetraitsEnAttente),
    },
    paiements: paiements.map((p) => ({
      id: p.id,
      date: p.createdAt,
      montant: Number(p.montant),
      statut: p.statut,
      moyenPaiement: p.moyenPaiement,
      telephone: p.telephoneMasque,
      reference: p.referenceTransaction,
      liberee: Boolean(p.dateLiberation),
      commission: p.commission ? Number(p.commission.montant) : null,
      client: nomComplet(p.reservation.client),
      repetiteur: nomComplet(p.reservation.repetiteur.utilisateur),
      matiere: p.reservation.matiere.nom,
    })),
    retraits: retraits.map((r) => ({
      ...versRetrait(r),
      repetiteur: nomComplet(r.repetiteur.utilisateur),
    })),
  })
}

// L'admin verse l'argent (TRAITE) ou refuse la demande (REFUSE : l'argent revient au solde)
export async function traiterRetrait(req, res) {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) throw new ErreurHttp(404, 'Retrait introuvable.')
  const { decision } = req.body

  const retrait = await sequelize.transaction(async (transaction) => {
    const ligne = await Retrait.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE })
    if (!ligne) throw new ErreurHttp(404, 'Retrait introuvable.')
    if (ligne.statut !== 'EN_ATTENTE') throw new ErreurHttp(409, 'Ce retrait a déjà été traité.')

    if (decision === 'TRAITE') {
      const versement = await prestataire.verser({
        moyenPaiement: ligne.moyenPaiement,
        telephone: ligne.telephone,
        montant: Number(ligne.montant),
      })
      if (!versement.reussi) throw new ErreurHttp(502, 'Le versement a échoué. Réessaie dans un moment.')
      await ligne.update(
        { statut: 'TRAITE', dateTraitement: new Date(), referenceTransaction: versement.reference },
        { transaction },
      )
    } else {
      await ligne.update({ statut: 'REFUSE', dateTraitement: new Date() }, { transaction })
    }
    return ligne
  })

  await journaliser(decision === 'TRAITE' ? 'RETRAIT_VERSE' : 'RETRAIT_REFUSE', {
    adminId: req.utilisateur.id,
    retraitId: id,
    repetiteurId: retrait.repetiteurId,
    montant: Number(retrait.montant),
  })
  await evenements.retraitTraite(retrait.repetiteurId, Number(retrait.montant), decision)

  res.json(versRetrait(retrait))
}