import Joi from 'joi'

const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/
const DATE = /^\d{4}-\d{2}-\d{2}$/

export const schemaReservation = Joi.object({
  repetiteurId: Joi.number().integer().positive().required().label('Le répétiteur'),
  matiere: Joi.string().trim().required().label('La matière'),
  niveau: Joi.string().trim().required().label('Le niveau'),
  dateCours: Joi.string().pattern(DATE).required().label('La date du cours'),
  heureDebut: Joi.string().pattern(HEURE).required().label("L'heure de début"),
  heureFin: Joi.string().pattern(HEURE).required().label("L'heure de fin"),
  modeCours: Joi.string()
    .valid('À domicile', 'En ligne', 'Chez le répétiteur')
    .required()
    .label('Le mode de cours'),
  lieuCours: Joi.string().trim().max(255).allow('').label('Le lieu du cours'),
})

export const schemaStatutReservation = Joi.object({
  statut: Joi.string().valid('ACCEPTEE', 'REFUSEE', 'ANNULEE', 'TERMINEE').required().label('Le statut'),
})