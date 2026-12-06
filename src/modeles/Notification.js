import { DataTypes } from 'sequelize'
import { sequelize } from '../configuration/base.js'

const Notification = sequelize.define(
  'Notification',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    utilisateurId: { type: DataTypes.INTEGER, allowNull: false },
    // RESERVATION, PAIEMENT, AVIS, VERIFICATION, RETRAIT : sert à choisir l'icône
    type: { type: DataTypes.STRING(30), allowNull: false },
    titre: { type: DataTypes.STRING(150), allowNull: false },
    contenu: { type: DataTypes.TEXT, allowNull: false },
    // Page vers laquelle mène la notification (chemin du frontend)
    lien: { type: DataTypes.STRING(255), allowNull: true },
    lu: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  {
    tableName: 'notifications',
    indexes: [{ fields: ['utilisateurId', 'lu'] }, { fields: ['utilisateurId', 'createdAt'] }],
  },
)

export default Notification