import Joi from 'joi'

const MODES = ['À domicile', 'En ligne', 'Chez le répétiteur']
const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
const CRENEAUX = ['matin', 'apres-midi', 'soir']

export const schemaProfilRepetiteur = Joi.object({
  ville: Joi.string().trim().min(2).max(100).required().label('La ville'),
  quartier: Joi.string().trim().min(2).max(100).required().label('Le quartier'),
  experience: Joi.number().integer().min(0).max(70).default(0).label("L'expérience"),
  biographie: Joi.string().trim().min(30).max(2000).required().label('La présentation'),
  modes: Joi.array()
    .items(Joi.string().valid(...MODES).label('Le mode de cours'))
    .min(1)
    .unique()
    .required()
    .label('Les modes de cours'),
  matieres: Joi.array()
    .items(
      Joi.object({
        nom: Joi.string().trim().required().label('Le nom de la matière'),
        niveaux: Joi.array()
          .items(Joi.string().trim().label('Le niveau'))
          .min(1)
          .required()
          .label('Les niveaux'),
      }),
    )
    .min(1)
    .required()
    .label('Les matières'),
  qualifications: Joi.array()
    .items(Joi.string().trim().min(2).max(255).label('La qualification'))
    .min(1)
    .max(20)
    .required()
    .label('Les qualifications'),
  tarifHoraire: Joi.number().greater(0).max(10000000).required().label('Le tarif horaire'),
})

// { lundi: ['matin', 'soir'], samedi: ['apres-midi'] }
export const schemaDisponibilites = Joi.object(
  Object.fromEntries(
    JOURS.map((jour) => [
      jour,
      Joi.array()
        .items(Joi.string().valid(...CRENEAUX).label('Le créneau'))
        .unique()
        .default([])
        .label('Les créneaux'),
    ]),
  ),
)