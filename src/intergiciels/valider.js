import { ErreurHttp } from '../utilitaires/erreurs.js'

const MESSAGES = {
  'any.required': '{{#label}} est obligatoire.',
  'string.empty': '{{#label}} est obligatoire.',
  'string.base': "{{#label}} n'est pas valide.",
  'string.email': "{{#label}} n'est pas valide.",
  'string.min': '{{#label}} est trop court (minimum {{#limit}} caractères).',
  'string.max': '{{#label}} est trop long (maximum {{#limit}} caractères).',
  'any.only': "{{#label}} n'est pas valide.",
    'string.pattern.base': "{{#label}} n'est pas valide.",
  'number.base': '{{#label}} doit être un nombre.',
  'number.min': '{{#label}} doit être supérieur ou égal à {{#limit}}.',
    'number.positive': '{{#label}} doit être supérieur à 0.',
  'number.greater': '{{#label}} doit être supérieur à {{#limit}}.',
  'number.max': '{{#label}} est trop élevé.',
  'number.integer': '{{#label}} doit être un nombre entier.',
  'array.base': "{{#label}} n'est pas valide.",
  'array.min': '{{#label}} : au moins {{#limit}} élément(s) requis.',
  'array.max': '{{#label}} : trop d\'éléments (maximum {{#limit}}).',
  'array.unique': '{{#label}} contient un doublon.',
  'object.base': "{{#label}} n'est pas valide.",
}

export default function valider(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
      messages: MESSAGES,
      errors: { wrap: { label: false } },
    })
    if (error) {
      return next(new ErreurHttp(400, error.details.map((d) => d.message).join(' ')))
    }
    req.body = value
    next()
  }
}