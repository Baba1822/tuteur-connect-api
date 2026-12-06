import { Router } from 'express'
import attraper from '../utilitaires/attraper.js'
import authentifier from '../intergiciels/authentifier.js'
import { lister, marquerLue, toutMarquerLu } from '../controleurs/notificationsControleur.js'

const routeur = Router()

routeur.use(authentifier)

routeur.get('/', attraper(lister))
routeur.patch('/lues', attraper(toutMarquerLu))
routeur.patch('/:id/lue', attraper(marquerLue))

export default routeur