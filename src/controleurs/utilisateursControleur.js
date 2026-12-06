import { versClient } from '../utilitaires/formaterUtilisateur.js'
import { ErreurHttp } from '../utilitaires/erreurs.js'

export async function modifierProfil(req, res) {
  const { nom, telephone, typeClient } = req.body

  // « Aminata Sylla » → prénom « Aminata », nom « Sylla »
  const [prenom, ...reste] = nom.split(/\s+/)
  if (reste.length === 0) throw new ErreurHttp(400, 'Indique ton prénom et ton nom.')

  const utilisateur = req.utilisateur
  utilisateur.prenom = prenom
  utilisateur.nom = reste.join(' ')
  utilisateur.telephone = telephone || null
  if (utilisateur.role === 'client' && typeClient) utilisateur.typeClient = typeClient
  await utilisateur.save()

  res.json(versClient(utilisateur))
}

export async function changerMotDePasse(req, res) {
  const { ancien, nouveau } = req.body
  const utilisateur = req.utilisateur

  if (!(await utilisateur.verifierMotDePasse(ancien))) {
    throw new ErreurHttp(400, 'Le mot de passe actuel est incorrect.')
  }
  if (ancien === nouveau) {
    throw new ErreurHttp(400, "Le nouveau mot de passe doit être différent de l'ancien.")
  }

  utilisateur.motDePasse = nouveau // le modèle le hache tout seul avant l'enregistrement
  await utilisateur.save()

  res.json({ message: 'Mot de passe modifié.' })
}