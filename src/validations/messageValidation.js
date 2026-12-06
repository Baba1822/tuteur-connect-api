import Joi from 'joi'

export const schemaMessage = Joi.object({
  destinataireId: Joi.number().integer().positive().required().label('Le destinataire'),
  contenu: Joi.string()
    .trim()
    .min(1)
    .max(2000)
    .required()
    .label('Le message')
    .messages({
      'string.empty': "Écris un message avant de l'envoyer.",
      'string.max': 'Le message est trop long (2 000 caractères maximum).',
    }),
})