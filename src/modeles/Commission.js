import { DataTypes } from 'sequelize'
import { sequelize } from '../configuration/base.js'

const Commission = sequelize.define(
  'Commission',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    paiementId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    taux: { type: DataTypes.DECIMAL(5, 2), allowNull: false }, // en pourcentage, ex. 10.00
    montant: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  },
  { tableName: 'commissions' },
)

export default Commission