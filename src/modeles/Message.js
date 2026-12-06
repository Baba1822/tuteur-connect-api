import { DataTypes } from 'sequelize'
import { sequelize } from '../configuration/base.js'

const Message = sequelize.define(
  'Message',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    expediteurId: { type: DataTypes.INTEGER, allowNull: false },
    destinataireId: { type: DataTypes.INTEGER, allowNull: false },
    contenu: { type: DataTypes.TEXT, allowNull: false },
    lu: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  {
    tableName: 'messages',
    indexes: [{ fields: ['expediteurId', 'destinataireId', 'id'] }, { fields: ['destinataireId', 'lu'] }],
  },
)

export default Message