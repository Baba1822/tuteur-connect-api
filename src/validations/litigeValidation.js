import Joi from 'joi'

export const schemaLitige = Joi.object({
  motif: Joi.string()
    .valid('ABSENCE', 'RETARD', 'SEANCE_NON_CONFORME', 'COMPORTEMENT', 'PAIEMENT', 'AUTRE')
    .required()
    .label('Le motif'),
  description: Joi.string().trim().min(20).max(2000).required().label('La description'),
})

export const schemaReponseLitige = Joi.object({
  reponse: Joi.string().trim().min(5).max(2000).required().label('Ta réponse'),
})

export const schemaResolution = Joi.object({
  typeDecision: Joi.string()
    .valid('FAVEUR_CLIENT', 'FAVEUR_REPETITEUR', 'REMBOURSEMENT_PARTIEL')
    .required()
    .label('La décision'),
  // Obligatoire pour un remboursement partiel, ignoré sinon
  montantRembourse: Joi.number()
    .integer()
    .positive()
    .label('Le montant remboursé')
    .when('typeDecision', { is: 'REMBOURSEMENT_PARTIEL', then: Joi.required(), otherwise: Joi.any().strip() }),
  explication: Joi.string().trim().min(10).max(2000).required().label("L'explication"),
})