import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import attraper from '../utilitaires/attraper.js'
import authentifier from '../intergiciels/authentifier.js'
import autoriser from '../intergiciels/autoriser.js'
import valider from '../intergiciels/valider.js'
import { creer, lister, changerStatut } from '../controleurs/reservationsControleur.js'
import { publier } from '../controleurs/avisControleur.js'
import { payer } from '../controleurs/paiementsControleur.js'
import { ouvrir } from '../controleurs/litigesControleur.js'
import { schemaReservation, schemaStatutReservation } from '../validations/reservationValidation.js'
import { schemaAvis } from '../validations/avisValidation.js'
import { schemaPaiement } from '../validations/paiementValidation.js'
import { schemaLitige } from '../validations/litigeValidation.js'

const limitePaiement = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: { message: 'Trop de tentatives de paiement. Réessaie dans quelques minutes.' },
})

const limiteLitige = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) => `litige-${req.utilisateur.id}`,
  message: { message: "Trop de litiges ouverts en peu de temps. Réessaie plus tard." },
})

const routeur = Router()

routeur.use(authentifier)

routeur.get('/', attraper(lister))
routeur.post('/', autoriser('client'), valider(schemaReservation), attraper(creer))
routeur.patch('/:id/statut', valider(schemaStatutReservation), attraper(changerStatut))
routeur.post('/:id/avis', autoriser('client'), valider(schemaAvis), attraper(publier))
routeur.post('/:id/paiement', autoriser('client'), limitePaiement, valider(schemaPaiement), attraper(payer))
routeur.post(
  '/:id/litige',
  autoriser('client', 'repetiteur'),
  limiteLitige,
  valider(schemaLitige),
  attraper(ouvrir),
)

export default routeur