import { DataTypes } from 'sequelize'
import { sequelize } from '../configuration/base.js'

const Qualification = sequelize.define(
  'Qualification',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    repetiteurId: { type: DataTypes.INTEGER, allowNull: false },
    diplome: { type: DataTypes.STRING(255), allowNull: false },
    etablissement: { type: DataTypes.STRING(150) },
    anneeObtention: { type: DataTypes.INTEGER },
    documentJustificatif: { type: DataTypes.STRING(255) },
  },
  { tableName: 'qualifications' },
)

export default Qualification