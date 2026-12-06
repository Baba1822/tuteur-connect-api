import { Router } from 'express'
import attraper from '../utilitaires/attraper.js'
import authentifier from '../intergiciels/authentifier.js'
import valider from '../intergiciels/valider.js'
import { modifierProfil, changerMotDePasse } from '../controleurs/utilisateursControleur.js'
import { schemaProfilUtilisateur, schemaMotDePasse } from '../validations/profilValidation.js'

const routeur = Router()

routeur.put('/moi', authentifier, valider(schemaProfilUtilisateur), attraper(modifierProfil))
routeur.put('/moi/mot-de-passe', authentifier, valider(schemaMotDePasse), attraper(changerMotDePasse))

export default routeur