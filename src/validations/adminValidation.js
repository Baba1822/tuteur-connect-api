import Joi from 'joi'

export const schemaStatut = Joi.object({
  statut: Joi.string().valid('actif', 'suspendu').required().label('Le statut'),
})