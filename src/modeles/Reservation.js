import { DataTypes } from 'sequelize'
import { sequelize } from '../configuration/base.js'

const Reservation = sequelize.define(
  'Reservation',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    clientId: { type: DataTypes.INTEGER, allowNull: false },
    repetiteurId: { type: DataTypes.INTEGER, allowNull: false },
    matiereId: { type: DataTypes.INTEGER, allowNull: false },
    niveauId: { type: DataTypes.INTEGER, allowNull: false },
    dateCours: { type: DataTypes.DATEONLY, allowNull: false },
    heureDebut: { type: DataTypes.TIME, allowNull: false },
    heureFin: { type: DataTypes.TIME, allowNull: false },
    duree: { type: DataTypes.DECIMAL(5, 2), allowNull: false },
    tarifHoraire: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    montantTotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    modeCours: { type: DataTypes.STRING(30), allowNull: false },
    lieuCours: { type: DataTypes.STRING(255) },
    statut: {
      type: DataTypes.ENUM(
        'EN_ATTENTE',
        'ACCEPTEE',
        'CONFIRMEE',
        'EN_COURS',
        'TERMINEE',
        'ANNULEE',
        'REFUSEE',
        'REMBOURSEE',
        'LITIGE',
      ),
      allowNull: false,
      defaultValue: 'EN_ATTENTE',
    },
  },
  {
    tableName: 'reservations',
    indexes: [{ fields: ['repetiteurId', 'dateCours'] }, { fields: ['clientId'] }],
  },
)

export default Reservation