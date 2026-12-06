import Joi from 'joi'


const email = () => Joi.string().trim().lowercase().email({ tlds: { allow: false } }).max(150)

export const schemaInscription = Joi.object({
  
  role: Joi.string().valid('client', 'repetiteur').required().label('Le rôle'),
  typeClient: Joi.string().valid('eleve', 'parent').default('eleve').label('Le type de client'),
  prenom: Joi.string().trim().min(2).max(100).required().label('Le prénom'),
  nomFamille: Joi.string().trim().min(2).max(100).required().label('Le nom'),
  email: email().required().label("L'email"),
  telephone: Joi.string().trim().min(8).max(20).required().label('Le téléphone'),
  motDePasse: Joi.string().min(8).max(100).required().label('Le mot de passe'),
})

export const schemaConnexion = Joi.object({
  email: email().required().label("L'email"),
  motDePasse: Joi.string().required().label('Le mot de passe'),
})

export const schemaMotDePasseOublie = Joi.object({
  email: email().required().label("L'email"),
})

export const schemaReinitialisation = Joi.object({
  token: Joi.string().max(1000).required().label('Le lien'),
  nouveau: Joi.string().min(8).max(100).required().label('Le nouveau mot de passe'),
})