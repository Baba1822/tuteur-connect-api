export function versAvisSimple(a) {
  return {
    id: a.id,
    note: a.note,
    commentaire: a.commentaire ?? '',
    date: a.createdAt.toISOString().slice(0, 10),
  }
}

export function versAvisPublic(a) {
  const client = a.reservation.client
  const initiale = client.nom ? `${client.nom[0].toUpperCase()}.` : ''
  return { ...versAvisSimple(a), auteur: `${client.prenom} ${initiale}`.trim() }
}