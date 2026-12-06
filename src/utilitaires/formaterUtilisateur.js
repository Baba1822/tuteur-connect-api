export function versClient(u) {
  return {
    id: u.id,
    nom: `${u.prenom} ${u.nom}`.trim(),
    prenom: u.prenom,
    nomFamille: u.nom,
    email: u.email,
    telephone: u.telephone,
    role: u.role,
    typeClient: u.typeClient,
    statut: u.statut,
  }
}