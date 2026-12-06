import 'dotenv/config'
import http from 'node:http'
import app from './app.js'
import { sequelize } from './configuration/base.js'
import { initialiserTempsReel } from './services/tempsReel.js'

const PORT = process.env.PORT || 5000

try {
  await sequelize.authenticate()
  console.log('Connexion à MySQL réussie')

  const serveur = http.createServer(app)
  initialiserTempsReel(serveur)

  serveur.on('error', (erreur) => {
    if (erreur.code === 'EADDRINUSE') {
      console.error(`Le port ${PORT} est déjà utilisé : ferme l'ancien serveur ou change PORT dans le .env.`)
    } else {
      console.error('Erreur du serveur :', erreur.message)
    }
    process.exit(1)
  })

  serveur.listen(PORT, () => {
    console.log(`API disponible sur http://localhost:${PORT}/api`)
  })
} catch (erreur) {
  // Sequelize range la vraie cause dans erreur.original (parfois un AggregateError)
  const cause = erreur.original ?? erreur
  const code = cause.code ?? cause.errors?.[0]?.code ?? erreur.name

  console.error('Connexion à MySQL impossible')
  console.error('   Code :', code)
  if (cause.message) console.error('   Détail :', cause.message)

  if (code === 'ECONNREFUSED') {
    console.error("   → MySQL n'est pas démarré, ou le port / l'hôte du .env est faux.")
  } else if (code === 'ER_ACCESS_DENIED_ERROR') {
    console.error('   → Utilisateur ou mot de passe MySQL incorrect dans le .env.')
  } else if (code === 'ER_BAD_DB_ERROR') {
    console.error('   → La base « ' + process.env.BD_NOM + " » n'existe pas encore.")
  }
  process.exit(1)
}