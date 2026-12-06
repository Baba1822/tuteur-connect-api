import { Utilisateur, Reservation, Repetiteur, Matiere, Niveau } from '../modeles/index.js'

const nom = (u) => `${u.prenom} ${u.nom}`.trim()

// Tout ce qu'il faut charger pour afficher un litige (avec un filtre facultatif sur la réservation)
export const inclusionsLitige = (whereReservation) => [
  { model: Utilisateur, as: 'ouvertPar' },
  {
    model: Reservation,
    as: 'reservation',
    ...(whereReservation ? { where: whereReservation } : {}),
    include: [
      { model: Matiere, as: 'matiere' },
      { model: Niveau, as: 'niveau' },
      { model: Utilisateur, as: 'client' },
      { model: Repetiteur, as: 'repetiteur', include: [{ model: Utilisateur, as: 'utilisateur' }] },
    ],
  },
]

// `moi` : l'identifiant de la personne connectée (sert à savoir qui a ouvert le litige)
export function versLitige(l, moi) {
  const r = l.reservation
  return {
    id: l.id,
    statut: l.statut,
    motif: l.motif,
    description: l.description,
    reponse: l.reponse,
    ouvertParMoi: moi === undefined ? undefined : l.ouvertParId === moi,
    ouvertPar: l.ouvertPar ? { id: l.ouvertPar.id, nom: nom(l.ouvertPar), role: l.ouvertPar.role } : null,
    typeDecision: l.typeDecision,
    montantRembourse: l.montantRembourse == null ? null : Number(l.montantRembourse),
    decision: l.decision,
    dateOuverture: l.createdAt,
    dateResolution: l.dateResolution,
    reservation: {
      id: r.id,
      statut: r.statut,
      matiere: r.matiere.nom,
      niveau: r.niveau.libelle,
      dateCours: r.dateCours,
      heureDebut: r.heureDebut.slice(0, 5),
      heureFin: r.heureFin.slice(0, 5),
      modeCours: r.modeCours,
      montantTotal: Number(r.montantTotal),
      client: { id: r.client.id, nom: nom(r.client) },
      repetiteur: { id: r.repetiteurId, nom: nom(r.repetiteur.utilisateur) },
    },
  }
}