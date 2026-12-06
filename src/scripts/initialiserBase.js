import 'dotenv/config'
import { sequelize } from '../configuration/base.js'
import { Utilisateur, Matiere, Niveau } from '../modeles/index.js'


const reinitialiser = process.argv.includes('--reset')

const MATIERES = [
  'Mathématiques',
  'Physique-Chimie',
  'SVT',
  'Français',
  'Anglais',
  'Histoire-Géographie',
  'Philosophie',
  'Informatique',
]
const NIVEAUX = ['Primaire', 'Collège', 'Lycée', 'Université']

try {
  await sequelize.authenticate()
  await sequelize.sync({ force: reinitialiser })
  console.log(reinitialiser ? ' Tables recréées à zéro' : ' Tables prêtes')

  for (const nom of MATIERES) await Matiere.findOrCreate({ where: { nom } })
  for (const libelle of NIVEAUX) await Niveau.findOrCreate({ where: { libelle } })

  await Utilisateur.findOrCreate({
    where: { email: 'admin@tuteurconnect.test' },
    defaults: {
      nom: 'Administrateur',
      prenom: 'Compte',
      motDePasse: 'Admin123!',
      role: 'admin',
    },
  })

  console.log(' Matières, niveaux et compte administrateur en place')
  console.log(' Admin : admin@tuteurconnect.test / Admin123!')
} catch (erreur) {
  console.error(' Échec :', erreur.message)
  process.exitCode = 1
} finally {
  await sequelize.close()
}