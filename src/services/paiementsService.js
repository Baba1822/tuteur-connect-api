import { Paiement, Commission, Retrait, Reservation, Litige } from '../modeles/index.js'
import * as prestataire from './prestataireSimule.js'
import { ErreurHttp } from '../utilitaires/erreurs.js'
import { delaiGarantieHeures } from '../utilitaires/regleLitige.js'

// Réglages lus au moment de l'appel (le .env est déjà chargé)
export const pourcentCommission = () => Number(process.env.COMMISSION_POURCENT ?? 10)
export const retraitMinimum = () => Number(process.env.RETRAIT_MINIMUM ?? 10000)

export const masquerTelephone = (telephone) => `*****${telephone.slice(-4)}`

// 100 000 GNF avec 10 % → commission 10 000, part du répétiteur 90 000
export function calculerCommission(montant) {
  const taux = pourcentCommission()
  const commission = Math.round((montant * taux) / 100)
  return { taux, commission, partRepetiteur: montant - commission }
}

// Le montant qui reste au répétiteur avant commission (après un éventuel remboursement partiel)
const net = (paiement) => Number(paiement.montant) - Number(paiement.montantRembourse ?? 0)

// Le client paie : l'argent est sécurisé et la réservation passe à CONFIRMEE
export async function encaisserReservation(reservation, { moyenPaiement, telephone }, transaction) {
  const montant = Number(reservation.montantTotal)

  const paiement = await Paiement.create(
    {
      reservationId: reservation.id,
      montant,
      moyenPaiement,
      telephoneMasque: masquerTelephone(telephone),
      statut: 'EN_ATTENTE',
    },
    { transaction },
  )

  const resultat = await prestataire.encaisser({ moyenPaiement, telephone, montant })

  if (resultat.reussi) {
    await paiement.update({ statut: 'REUSSI', referenceTransaction: resultat.reference }, { transaction })
    await reservation.update({ statut: 'CONFIRMEE' }, { transaction })
  } else {
    await paiement.update({ statut: 'ECHOUE', motifEchec: resultat.motif }, { transaction })
  }
  return paiement
}

// Le cours est terminé : l'argent est attribué au répétiteur, la commission est enregistrée,
// et il pourra le retirer à la fin de la période de garantie (tout de suite si `immediat`)
export async function libererPaiement(reservation, transaction, { immediat = false } = {}) {
  const paiement = await Paiement.findOne({
    where: { reservationId: reservation.id, statut: 'REUSSI', dateLiberation: null },
    transaction,
  })
  if (!paiement) return null

  const maintenant = new Date()
  const finGarantie = new Date(maintenant.getTime() + delaiGarantieHeures() * 3600 * 1000)
  const { taux, commission } = calculerCommission(net(paiement))

  await paiement.update(
    { dateLiberation: maintenant, retirableDepuis: immediat ? maintenant : finGarantie },
    { transaction },
  )
  await Commission.create({ paiementId: paiement.id, taux, montant: commission }, { transaction })
  return paiement
}

// Le cours est annulé après paiement : remboursement intégral du client
export async function rembourserReservation(reservation, transaction) {
  const paiement = await Paiement.findOne({
    where: { reservationId: reservation.id, statut: 'REUSSI', dateLiberation: null },
    transaction,
  })
  if (!paiement) return null

  const resultat = await prestataire.rembourser({
    referenceOriginale: paiement.referenceTransaction,
    montant: Number(paiement.montant),
  })
  if (!resultat.reussi) {
    throw new ErreurHttp(502, 'Le remboursement a échoué. Réessaie dans un moment.')
  }

  await paiement.update({ statut: 'REMBOURSE' }, { transaction })
  return paiement
}

// L'administrateur tranche un litige. Retourne le statut final de la réservation.
export async function appliquerDecisionLitige(reservation, typeDecision, montantRembourse, transaction) {
  const paiement = await Paiement.findOne({
    where: { reservationId: reservation.id, statut: 'REUSSI' },
    transaction,
  })
  if (!paiement) throw new ErreurHttp(409, 'Aucun paiement à traiter pour cette réservation.')
  const montant = Number(paiement.montant)

  // En faveur de la famille : remboursement total, la commission n'a plus lieu d'être
  if (typeDecision === 'FAVEUR_CLIENT') {
    const resultat = await prestataire.rembourser({
      referenceOriginale: paiement.referenceTransaction,
      montant,
    })
    if (!resultat.reussi) throw new ErreurHttp(502, 'Le remboursement a échoué. Réessaie dans un moment.')

    await Commission.destroy({ where: { paiementId: paiement.id }, transaction })
    await paiement.update({ statut: 'REMBOURSE', dateLiberation: null, retirableDepuis: null }, { transaction })
    return 'REMBOURSEE'
  }

  // Remboursement partiel : le client récupère une partie, le reste va au répétiteur
  if (typeDecision === 'REMBOURSEMENT_PARTIEL') {
    if (!(montantRembourse > 0 && montantRembourse < montant)) {
      throw new ErreurHttp(400, `Le remboursement partiel doit être supérieur à 0 et inférieur à ${montant} GNF.`)
    }
    const resultat = await prestataire.rembourser({
      referenceOriginale: paiement.referenceTransaction,
      montant: montantRembourse,
    })
    if (!resultat.reussi) throw new ErreurHttp(502, 'Le remboursement a échoué. Réessaie dans un moment.')
    await paiement.update({ montantRembourse }, { transaction })
  }

  // Le litige est tranché : l'argent restant est débloqué tout de suite
  if (paiement.dateLiberation) {
    const { taux, commission } = calculerCommission(net(paiement))
    await Commission.update({ taux, montant: commission }, { where: { paiementId: paiement.id }, transaction })
    await paiement.update({ retirableDepuis: new Date() }, { transaction })
  } else {
    await libererPaiement(reservation, transaction, { immediat: true })
  }
  return 'TERMINEE'
}

// Ce que possède un répétiteur
export async function calculerPortefeuille(repetiteurId, transaction) {
  const paiements = await Paiement.findAll({
    where: { statut: 'REUSSI' },
    include: [
      {
        model: Reservation,
        as: 'reservation',
        where: { repetiteurId },
        attributes: ['id'],
        include: [{ model: Litige, as: 'litige', required: false, attributes: ['statut'] }],
      },
      { model: Commission, as: 'commission' },
    ],
    transaction,
  })

  const maintenant = new Date()
  let retirable = 0 // peut être retiré maintenant
  let enGarantie = 0 // cours terminé, mais la garantie court encore
  let enAttente = 0 // payé, le cours n'est pas encore terminé
  let enLitige = 0 // gelé par un litige en cours
  let commissionsPayees = 0

  for (const p of paiements) {
    const montantNet = net(p)
    const statutLitige = p.reservation.litige?.statut
    const gele = statutLitige === 'OUVERT' || statutLitige === 'EN_COURS'

    if (p.dateLiberation) {
      const commission = Number(p.commission?.montant ?? 0)
      const gain = montantNet - commission
      if (gele) {
        enLitige += gain
      } else {
        commissionsPayees += commission
        // Un paiement sans date (anciennes données) est considéré comme retirable
        if (!p.retirableDepuis || new Date(p.retirableDepuis) <= maintenant) retirable += gain
        else enGarantie += gain
      }
    } else {
      const estime = calculerCommission(montantNet).partRepetiteur
      if (gele) enLitige += estime
      else enAttente += estime
    }
  }

  const retraits = await Retrait.findAll({
    where: { repetiteurId },
    order: [['createdAt', 'DESC']],
    transaction,
  })
  // Un retrait refusé rend l'argent au solde
  const totalRetire = retraits
    .filter((r) => r.statut === 'EN_ATTENTE' || r.statut === 'TRAITE')
    .reduce((somme, r) => somme + Number(r.montant), 0)

  return {
    soldeDisponible: retirable - totalRetire,
    enGarantie,
    enAttente,
    enLitige,
    totalGagne: retirable + enGarantie,
    commissionsPayees,
    totalRetire,
    retraits,
  }
}