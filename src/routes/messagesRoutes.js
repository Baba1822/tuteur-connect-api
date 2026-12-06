import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import attraper from '../utilitaires/attraper.js'
import authentifier from '../intergiciels/authentifier.js'
import autoriser from '../intergiciels/autoriser.js'
import valider from '../intergiciels/valider.js'
import {
  listerConversations,
  lireConversation,
  marquerLus,
  compterNonLus,
  envoyer,
} from '../controleurs/messagesControleur.js'
import { schemaMessage } from '../validations/messageValidation.js'

const limiteEnvoi = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  keyGenerator: (req) => `utilisateur-${req.utilisateur.id}`,
  message: { message: 'Tu envoies trop de messages. Patiente un instant.' },
})

const routeur = Router()

routeur.use(authentifier, autoriser('client', 'repetiteur'))

routeur.get('/conversations', attraper(listerConversations))
routeur.get('/conversations/:id', attraper(lireConversation))
routeur.patch('/conversations/:id/lus', attraper(marquerLus))
routeur.get('/non-lus', attraper(compterNonLus))
routeur.post('/', limiteEnvoi, valider(schemaMessage), attraper(envoyer))

export default routeur