import { DataTypes } from 'sequelize'
import { sequelize } from '../configuration/base.js'

const Disponibilite = sequelize.define(
  'Disponibilite',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    repetiteurId: { type: DataTypes.INTEGER, allowNull: false },
    jour: { type: DataTypes.STRING(20), allowNull: false },
    heureDebut: { type: DataTypes.TIME, allowNull: false },
    heureFin: { type: DataTypes.TIME, allowNull: false },
    disponible: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  { tableName: 'disponibilites' },
)

export default Disponibilite