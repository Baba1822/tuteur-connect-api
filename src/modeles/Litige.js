import { DataTypes } from 'sequelize'
import { sequelize } from '../configuration/base.js'

const Litige = sequelize.define(
  'Litige',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    // unique : un seul litige par réservation
    reservationId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    ouvertParId: { type: DataTypes.INTEGER, allowNull: false },
    administrateurId: { type: DataTypes.INTEGER, allowNull: true },
    motif: { type: DataTypes.STRING(50), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false },
    // La version de l'autre partie
    reponse: { type: DataTypes.TEXT, allowNull: true },
    statut: {
      type: DataTypes.ENUM('OUVERT', 'EN_COURS', 'RESOLU', 'FERME'),
      allowNull: false,
      defaultValue: 'OUVERT',
    },
    // Pour remettre la réservation dans son état si le litige est retiré
    statutAvantLitige: { type: DataTypes.STRING(30), allowNull: false },
    typeDecision: {
      type: DataTypes.ENUM('FAVEUR_CLIENT', 'FAVEUR_REPETITEUR', 'REMBOURSEMENT_PARTIEL'),
      allowNull: true,
    },
    montantRembourse: { type: DataTypes.DECIMAL(12, 2), allowNull: true },
    // L'explication de l'administrateur, lue par les deux parties
    decision: { type: DataTypes.TEXT, allowNull: true },
    dateResolution: { type: DataTypes.DATE, allowNull: true },
  },
  { tableName: 'litiges' },
)

export default Litige