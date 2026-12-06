import Joi from 'joi'

const MOYENS = ['ORANGE_MONEY', 'MTN_MOBILE_MONEY']

const telephone = () =>
  Joi.string()
    .trim()
    .required()
    .custom((valeur, aide) => {
      const chiffres = valeur.replace(/[\s.-]/g, '').replace(/^(\+224|00224)/, '')
      return /^6\d{8}$/.test(chiffres) ? chiffres : aide.error('telephone.invalide')
    })
    .messages({
      'telephone.invalide': 'Le numéro Mobile Money doit comporter 9 chiffres et commencer par 6.',
      'any.required': 'Le numéro Mobile Money est obligatoire.',
      'string.empty': 'Le numéro Mobile Money est obligatoire.',
    })

const moyenPaiement = () =>
  Joi.string().valid(...MOYENS).required().label('Le moyen de paiement')

export const schemaPaiement = Joi.object({
  moyenPaiement: moyenPaiement(),
  telephone: telephone(),
})

export const schemaRetrait = Joi.object({
  montant: Joi.number().integer().positive().required().label('Le montant'),
  moyenPaiement: moyenPaiement(),
  telephone: telephone(),
})

export const schemaDecisionRetrait = Joi.object({
  decision: Joi.string().valid('TRAITE', 'REFUSE').required().label('La décision'),
})