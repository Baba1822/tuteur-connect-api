import { DataTypes } from 'sequelize'
import { sequelize } from '../configuration/base.js'

const Retrait = sequelize.define(
  'Retrait',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    repetiteurId: { type: DataTypes.INTEGER, allowNull: false },
    montant: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    moyenPaiement: { type: DataTypes.ENUM('ORANGE_MONEY', 'MTN_MOBILE_MONEY', 'AUTRE'), allowNull: false },
    telephone: { type: DataTypes.STRING(20), allowNull: false },
    statut: {
      type: DataTypes.ENUM('EN_ATTENTE', 'TRAITE', 'REFUSE'),
      allowNull: false,
      defaultValue: 'EN_ATTENTE',
    },
    dateTraitement: { type: DataTypes.DATE, allowNull: true },
    referenceTransaction: { type: DataTypes.STRING(150) },
  },
  { tableName: 'retraits', indexes: [{ fields: ['repetiteurId'] }] },
)

export default Retrait