import Joi from 'joi'

export const schemaDocument = Joi.object({
  typeDocument: Joi.string()
    .valid('PIECE_IDENTITE', 'DIPLOME', 'ATTESTATION')
    .required()
    .label('Le type de document'),
})

export const schemaDecisionVerification = Joi.object({
  decision: Joi.string().valid('VALIDE', 'REFUSE').required().label('La décision'),
  // Le motif est obligatoire quand on refuse un dossier
  motif: Joi.string()
    .trim()
    .min(5)
    .max(500)
    .label('Le motif')
    .when('decision', { is: 'REFUSE', then: Joi.required(), otherwise: Joi.optional().allow('') }),
})