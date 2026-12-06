import { Router } from 'express'
import attraper from '../utilitaires/attraper.js'
import authentifier from '../intergiciels/authentifier.js'
import autoriser from '../intergiciels/autoriser.js'
import valider from '../intergiciels/valider.js'
import { historique, portefeuille, demanderRetrait } from '../controleurs/paiementsControleur.js'
import { schemaRetrait } from '../validations/paiementValidation.js'

const routeur = Router()

routeur.use(authentifier)

routeur.get('/', autoriser('client', 'repetiteur'), attraper(historique))
routeur.get('/portefeuille', autoriser('repetiteur'), attraper(portefeuille))
routeur.post('/retraits', autoriser('repetiteur'), valider(schemaRetrait), attraper(demanderRetrait))

export default routeur