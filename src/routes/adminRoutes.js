import { Router } from 'express'
import attraper from '../utilitaires/attraper.js'
import authentifier from '../intergiciels/authentifier.js'
import autoriser from '../intergiciels/autoriser.js'
import valider from '../intergiciels/valider.js'
import { lister, changerStatut, supprimer } from '../controleurs/adminControleur.js'
import { tableauFinances, traiterRetrait } from '../controleurs/financesAdminControleur.js'
import {
  listerVerifications,
  deciderVerification,
  telechargerDocument,
} from '../controleurs/verificationsAdminControleur.js'
import {
  listerLitiges,
  detailLitige,
  prendreEnCharge,
  resoudre,
} from '../controleurs/litigesAdminControleur.js'
import { schemaStatut } from '../validations/adminValidation.js'
import { schemaDecisionRetrait } from '../validations/paiementValidation.js'
import { schemaDecisionVerification } from '../validations/verificationValidation.js'
import { schemaResolution } from '../validations/litigeValidation.js'

const routeur = Router()

routeur.use(authentifier, autoriser('admin'))

routeur.get('/utilisateurs', attraper(lister))
routeur.patch('/utilisateurs/:id/statut', valider(schemaStatut), attraper(changerStatut))
routeur.delete('/utilisateurs/:id', attraper(supprimer))

routeur.get('/finances', attraper(tableauFinances))
routeur.patch('/retraits/:id', valider(schemaDecisionRetrait), attraper(traiterRetrait))

routeur.get('/verifications', attraper(listerVerifications))
routeur.patch('/verifications/:id', valider(schemaDecisionVerification), attraper(deciderVerification))
routeur.get('/documents/:id', attraper(telechargerDocument))

routeur.get('/litiges', attraper(listerLitiges))
routeur.get('/litiges/:id', attraper(detailLitige))
routeur.patch('/litiges/:id/prendre-en-charge', attraper(prendreEnCharge))
routeur.patch('/litiges/:id/resoudre', valider(schemaResolution), attraper(resoudre))

export default routeur