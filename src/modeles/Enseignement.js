import { DataTypes } from 'sequelize'
import { sequelize } from '../configuration/base.js'

const Enseignement = sequelize.define(
  'Enseignement',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    repetiteurId: { type: DataTypes.INTEGER, allowNull: false },
    matiereId: { type: DataTypes.INTEGER, allowNull: false },
    niveauId: { type: DataTypes.INTEGER, allowNull: false },
    tarifHoraire: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  },
  {
    tableName: 'enseignements',
    indexes: [{ unique: true, fields: ['repetiteurId', 'matiereId', 'niveauId'] }],
  },
)

export default Enseignement