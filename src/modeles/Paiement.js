import { DataTypes } from 'sequelize'
import { sequelize } from '../configuration/base.js'

const Paiement = sequelize.define(
  'Paiement',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    reservationId: { type: DataTypes.INTEGER, allowNull: false },
    montant: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    moyenPaiement: {
      type: DataTypes.ENUM('ORANGE_MONEY', 'MTN_MOBILE_MONEY', 'AUTRE'),
      allowNull: false,
    },
    // On ne garde que les 4 derniers chiffres du numéro (ex. « *****3456 »)
    telephoneMasque: { type: DataTypes.STRING(20) },
    referenceTransaction: { type: DataTypes.STRING(150) },
    motifEchec: { type: DataTypes.STRING(255) },
    statut: {
      type: DataTypes.ENUM('EN_ATTENTE', 'REUSSI', 'ECHOUE', 'REMBOURSE'),
      allowNull: false,
      defaultValue: 'EN_ATTENTE',
    },
    // Rempli quand le cours est terminé et que l'argent est attribué au répétiteur
    dateLiberation: { type: DataTypes.DATE, allowNull: true },
    // À partir de quand le répétiteur peut retirer cet argent (fin de la période de garantie)
    retirableDepuis: { type: DataTypes.DATE, allowNull: true },
    // Remboursement partiel décidé lors d'un litige
    montantRembourse: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  },
  { tableName: 'paiements', indexes: [{ fields: ['reservationId'] }] },
)

export default Paiement