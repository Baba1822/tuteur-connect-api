import { versAvisPublic } from './formaterAvis.js'

export function versRepetiteurPublic(r, avis = []) {
  const utilisateur = r.utilisateur
  const localisation = utilisateur.localisation

  const enseignements = [...r.enseignements].sort(
    (a, b) => a.matiere.id - b.matiere.id || a.niveau.id - b.niveau.id,
  )
  const parMatiere = new Map()
  for (const e of enseignements) {
    if (!parMatiere.has(e.matiere.nom)) parMatiere.set(e.matiere.nom, [])
    parMatiere.get(e.matiere.nom).push(e.niveau.libelle)
  }

  const tarifs = r.enseignements.map((e) => Number(e.tarifHoraire))

  return {
    id: r.utilisateurId,
    nom: `${utilisateur.prenom} ${utilisateur.nom}`.trim(),
    ville: localisation?.ville ?? '',
    quartier: localisation?.quartier ?? '',
    position:
      localisation?.latitude != null && localisation?.longitude != null
        ? { lat: Number(localisation.latitude), lng: Number(localisation.longitude) }
        : null,
    matieres: [...parMatiere].map(([nom, niveaux]) => ({ nom, niveaux })),
    tarifHoraire: tarifs.length ? Math.min(...tarifs) : 0,
    note: Number(r.noteMoyenne),
    modes: r.modes ?? [],
    experience: r.experience,
    biographie: r.presentation ?? '',
    qualifications: r.qualifications.map((q) => q.diplome),
    avis: avis.map(versAvisPublic),
    verifie: r.statutVerification === 'VALIDE',
  }
}