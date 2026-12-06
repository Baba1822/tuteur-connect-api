import { Router } from 'express'
import attraper from '../utilitaires/attraper.js'
import authentifier from '../intergiciels/authentifier.js'
import autoriser from '../intergiciels/autoriser.js'
import valider from '../intergiciels/valider.js'
import { modifier, supprimer } from '../controleurs/avisControleur.js'
import { schemaAvis } from '../validations/avisValidation.js'

const routeur = Router()

routeur.use(authentifier)

routeur.put('/:id', autoriser('client'), valider(schemaAvis), attraper(modifier))
routeur.delete('/:id', autoriser('client', 'admin'), attraper(supprimer))

export default routeur