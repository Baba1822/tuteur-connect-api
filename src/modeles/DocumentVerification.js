import { DataTypes } from 'sequelize'
import { sequelize } from '../configuration/base.js'

const DocumentVerification = sequelize.define(
  'DocumentVerification',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    repetiteurId: { type: DataTypes.INTEGER, allowNull: false },
    // L'administrateur qui a examiné le document (vide tant qu'il n'est pas traité)
    administrateurId: { type: DataTypes.INTEGER, allowNull: true },
    typeDocument: {
      type: DataTypes.ENUM('PIECE_IDENTITE', 'DIPLOME', 'ATTESTATION'),
      allowNull: false,
    },
    nomOriginal: { type: DataTypes.STRING(255) },
    // Nom du fichier sur le serveur (aléatoire), jamais le nom envoyé par l'utilisateur
    cheminFichier: { type: DataTypes.STRING(255), allowNull: false },
    typeMime: { type: DataTypes.STRING(50), allowNull: false },
    taille: { type: DataTypes.INTEGER, allowNull: false },
    statut: {
      type: DataTypes.ENUM('EN_ATTENTE', 'ACCEPTE', 'REFUSE'),
      allowNull: false,
      defaultValue: 'EN_ATTENTE',
    },
    dateVerification: { type: DataTypes.DATE, allowNull: true },
  },
  { tableName: 'documents_verification', indexes: [{ fields: ['repetiteurId'] }] },
)

export default DocumentVerification