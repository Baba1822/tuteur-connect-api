import { Router } from 'express'
import attraper from '../utilitaires/attraper.js'
import authentifier from '../intergiciels/authentifier.js'
import autoriser from '../intergiciels/autoriser.js'
import valider from '../intergiciels/valider.js'
import { lire, ajouter, supprimer } from '../controleurs/referentielControleur.js'
import { schemaElementReferentiel } from '../validations/profilValidation.js'

const routeur = Router()
const reserveAdmin = [authentifier, autoriser('admin')]

routeur.get('/', attraper(lire))
routeur.post('/:type', reserveAdmin, valider(schemaElementReferentiel), attraper(ajouter))
routeur.delete('/:type/:nom', reserveAdmin, attraper(supprimer))

export default routeur