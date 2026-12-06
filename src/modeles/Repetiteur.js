import { DataTypes } from 'sequelize'
import { sequelize } from '../configuration/base.js'

const Repetiteur = sequelize.define(
  'Repetiteur',
  {
    utilisateurId: { type: DataTypes.INTEGER, primaryKey: true, allowNull: false },
    presentation: { type: DataTypes.TEXT },
    experience: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    statutVerification: {
      type: DataTypes.ENUM('EN_ATTENTE', 'EN_VERIFICATION', 'VALIDE', 'REFUSE'),
      allowNull: false,
      defaultValue: 'EN_ATTENTE',
    },
    // Rempli par l'admin quand il refuse un dossier
    motifRefus: { type: DataTypes.STRING(500), allowNull: true },
    noteMoyenne: { type: DataTypes.DECIMAL(3, 2), allowNull: false, defaultValue: 0 },
    nombreSeances: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    modes: { type: DataTypes.JSON, defaultValue: [] },
  },
  { tableName: 'repetiteurs' },
)

export default Repetiteur