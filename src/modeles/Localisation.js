import { DataTypes } from 'sequelize'
import { sequelize } from '../configuration/base.js'

const Localisation = sequelize.define(
  'Localisation',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    utilisateurId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    ville: { type: DataTypes.STRING(100), allowNull: false },
    quartier: { type: DataTypes.STRING(100) },
    adresse: { type: DataTypes.STRING(255) },
    latitude: { type: DataTypes.DECIMAL(10, 7) },
    longitude: { type: DataTypes.DECIMAL(10, 7) },
  },
  { tableName: 'localisations' },
)

export default Localisation