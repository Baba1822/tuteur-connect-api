import 'dotenv/config'
import { Sequelize } from 'sequelize'

export const sequelize = new Sequelize(
  process.env.BD_NOM,
  process.env.BD_UTILISATEUR,
  process.env.BD_MOT_DE_PASSE,
  {
    host: process.env.BD_HOTE,
    port: Number(process.env.BD_PORT) || 3306,
    dialect: 'mysql',
    logging: false,
  },
)