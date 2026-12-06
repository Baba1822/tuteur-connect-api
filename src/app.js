import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import rateLimit from 'express-rate-limit'
import { sequelize } from './configuration/base.js'
import routes from './routes/index.js'

const app = express()

app.use(helmet())
app.use(cors({ origin: process.env.FRONT_URL }))
app.use(express.json())
app.use(morgan('dev'))
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 300 }))


app.get('/api/sante', async (req, res) => {
  try {
    await sequelize.authenticate()
    res.json({ statut: 'ok', baseDeDonnees: 'connectee' })
  } catch {
    res.status(500).json({ statut: 'erreur', baseDeDonnees: 'injoignable' })
  }
})

app.use('/api', routes)

app.use((req, res) => {
  res.status(404).json({ message: 'Route introuvable.' })
})

app.use((erreur, req, res, next) => { 
  const statut = erreur.statut || erreur.status || 500
  if (statut >= 500) console.error(erreur)
  res.status(statut).json({
    message: statut < 500 ? erreur.message : 'Erreur interne du serveur.',
  })
})

export default app