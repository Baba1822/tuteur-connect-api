import { DataTypes } from 'sequelize'
import { sequelize } from '../configuration/base.js'

const Matiere = sequelize.define(
  'Matiere',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    nom: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    description: { type: DataTypes.TEXT },
  },
  { tableName: 'matieres' },
)

export default Matiere