import Joi from 'joi'

export const schemaProfilUtilisateur = Joi.object({
  nom: Joi.string().trim().min(3).max(200).required().label('Le nom'),
  telephone: Joi.string().trim().min(8).max(20).allow('').label('Le téléphone'),
  typeClient: Joi.string().valid('eleve', 'parent').label('Le type de client'),
})

export const schemaMotDePasse = Joi.object({
  ancien: Joi.string().required().label('Le mot de passe actuel'),
  nouveau: Joi.string().min(8).max(100).required().label('Le nouveau mot de passe'),
})

export const schemaElementReferentiel = Joi.object({
  nom: Joi.string().trim().min(2).max(100).required().label('Le nom'),
})