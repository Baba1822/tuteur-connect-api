import { Router } from 'express'
import attraper from '../utilitaires/attraper.js'
import authentifier from '../intergiciels/authentifier.js'
import autoriser from '../intergiciels/autoriser.js'
import valider from '../intergiciels/valider.js'
import { mesLitiges, repondre, fermer } from '../controleurs/litigesControleur.js'
import { schemaReponseLitige } from '../validations/litigeValidation.js'

const routeur = Router()

routeur.use(authentifier, autoriser('client', 'repetiteur'))

routeur.get('/', attraper(mesLitiges))
routeur.patch('/:id/reponse', valider(schemaReponseLitige), attraper(repondre))
routeur.patch('/:id/fermer', attraper(fermer))

export default routeur