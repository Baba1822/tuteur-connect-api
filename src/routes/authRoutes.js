import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import valider from '../intergiciels/valider.js'
import authentifier from '../intergiciels/authentifier.js'
import attraper from '../utilitaires/attraper.js'
import {
  schemaInscription,
  schemaConnexion,
  schemaMotDePasseOublie,
  schemaReinitialisation,
} from '../validations/authValidation.js'
import {
  inscription,
  connexion,
  motDePasseOublie,
  reinitialiserMotDePasse,
  moi,
} from '../controleurs/authControleur.js'

const limiteConnexion = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: { message: 'Trop de tentatives de connexion. Réessaie dans quelques minutes.' },
})

const limiteReinitialisation = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: { message: 'Trop de demandes. Réessaie dans quelques minutes.' },
})

const routeur = Router()

routeur.post('/inscription', valider(schemaInscription), attraper(inscription))
routeur.post('/connexion', limiteConnexion, valider(schemaConnexion), attraper(connexion))
routeur.post(
  '/mot-de-passe-oublie',
  limiteReinitialisation,
  valider(schemaMotDePasseOublie),
  attraper(motDePasseOublie),
)
routeur.post(
  '/reinitialiser-mot-de-passe',
  limiteReinitialisation,
  valider(schemaReinitialisation),
  attraper(reinitialiserMotDePasse),
)
routeur.get('/moi', authentifier, attraper(moi))

export default routeur