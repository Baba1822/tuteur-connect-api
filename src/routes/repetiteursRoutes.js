import { Router } from 'express'
import attraper from '../utilitaires/attraper.js'
import authentifier from '../intergiciels/authentifier.js'
import autoriser from '../intergiciels/autoriser.js'
import valider from '../intergiciels/valider.js'
import recevoirFichier from '../intergiciels/televerser.js'
import { lister, detail } from '../controleurs/repetiteursControleur.js'
import {
  monProfil,
  enregistrerProfil,
  mesDisponibilites,
  enregistrerDisponibilites,
  disponibilitesPubliques,
} from '../controleurs/espaceRepetiteurControleur.js'
import {
  maVerification,
  ajouterDocument,
  supprimerDocument,
  soumettreVerification,
} from '../controleurs/verificationControleur.js'
import { schemaProfilRepetiteur, schemaDisponibilites } from '../validations/repetiteurValidation.js'
import { schemaDocument } from '../validations/verificationValidation.js'

const routeur = Router()
const reserveRepetiteur = [authentifier, autoriser('repetiteur')]

// Espace répétiteur (avant /:id)
routeur.get('/moi', reserveRepetiteur, attraper(monProfil))
routeur.put('/moi', reserveRepetiteur, valider(schemaProfilRepetiteur), attraper(enregistrerProfil))
routeur.get('/moi/disponibilites', reserveRepetiteur, attraper(mesDisponibilites))
routeur.put(
  '/moi/disponibilites',
  reserveRepetiteur,
  valider(schemaDisponibilites),
  attraper(enregistrerDisponibilites),
)

// Vérification du profil
routeur.get('/moi/verification', reserveRepetiteur, attraper(maVerification))
routeur.post('/moi/verification/soumettre', reserveRepetiteur, attraper(soumettreVerification))
routeur.post(
  '/moi/documents',
  reserveRepetiteur,
  recevoirFichier,
  valider(schemaDocument),
  attraper(ajouterDocument),
)
routeur.delete('/moi/documents/:id', reserveRepetiteur, attraper(supprimerDocument))

// Public
routeur.get('/', attraper(lister))
routeur.get('/:id/disponibilites', attraper(disponibilitesPubliques))
routeur.get('/:id', attraper(detail))

export default routeur