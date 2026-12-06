import { DataTypes } from 'sequelize'
import { sequelize } from '../configuration/base.js'

const Niveau = sequelize.define(
  'Niveau',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    libelle: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    description: { type: DataTypes.TEXT },
  },
  { tableName: 'niveaux' },
)

export default Niveau