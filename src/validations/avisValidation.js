import Joi from 'joi'

const MESSAGE_NOTE = 'La note doit être un nombre entier entre 1 et 5.'

export const schemaAvis = Joi.object({
  note: Joi.number()
    .integer()
    .min(1)
    .max(5)
    .required()
    .label('La note')
    .messages({
      'number.base': MESSAGE_NOTE,
      'number.integer': MESSAGE_NOTE,
      'number.min': MESSAGE_NOTE,
      'number.max': MESSAGE_NOTE,
    }),
  commentaire: Joi.string().trim().max(1000).allow('').default('').label('Le commentaire'),
})