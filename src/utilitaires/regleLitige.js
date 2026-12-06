export const delaiGarantieHeures = () => Number(process.env.DELAI_GARANTIE_HEURES ?? 48)

// "2026-12-07" + "09:00:00" → objet Date
export const debutDuCours = (reservation) => new Date(`${reservation.dateCours}T${reservation.heureDebut}`)

// Retourne la raison pour laquelle un litige est impossible, ou null s'il est possible
export function raisonLitigeImpossible(reservation, paiement) {
  if (reservation.litige) return 'Un litige a déjà été ouvert pour ce cours.'
  if (!paiement || paiement.statut !== 'REUSSI') return "Seul un cours payé peut faire l'objet d'un litige."
  if (!['CONFIRMEE', 'TERMINEE'].includes(reservation.statut)) {
    return "Ce cours ne peut pas faire l'objet d'un litige."
  }
  if (debutDuCours(reservation) > new Date()) {
    return 'Tu pourras signaler un problème une fois le cours commencé.'
  }
  if (reservation.statut === 'TERMINEE') {
    const garantieEnCours = paiement.retirableDepuis && new Date(paiement.retirableDepuis) > new Date()
    if (!garantieEnCours) {
      return `La période de garantie de ${delaiGarantieHeures()} h est terminée : le litige n'est plus possible.`
    }
  }
  return null
}

export const litigePossible = (reservation, paiement) => raisonLitigeImpossible(reservation, paiement) === null