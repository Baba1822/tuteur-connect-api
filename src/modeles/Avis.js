import { DataTypes } from 'sequelize'
import { sequelize } from '../configuration/base.js'

const Avis = sequelize.define(
  'Avis',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    reservationId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    note: { type: DataTypes.TINYINT, allowNull: false, validate: { min: 1, max: 5 } },
    commentaire: { type: DataTypes.TEXT },
  },
  { tableName: 'avis' },
)

export default Avis