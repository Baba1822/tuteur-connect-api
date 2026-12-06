import { DataTypes } from 'sequelize'
import bcrypt from 'bcryptjs'
import { sequelize } from '../configuration/base.js'

const Utilisateur = sequelize.define(
  'Utilisateur',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    nom: { type: DataTypes.STRING(100), allowNull: false },
    prenom: { type: DataTypes.STRING(100), allowNull: false },
    email: {
      type: DataTypes.STRING(150),
      allowNull: false,
      unique: true,
      validate: { isEmail: true },
    },
    telephone: { type: DataTypes.STRING(20) },
    motDePasse: { type: DataTypes.STRING(255), allowNull: false },
    photo: { type: DataTypes.STRING(255) },
    role: {
      type: DataTypes.ENUM('client', 'repetiteur', 'admin'),
      allowNull: false,
      defaultValue: 'client',
    },
    typeClient: { type: DataTypes.ENUM('eleve', 'parent'), allowNull: true },
    statut: {
      type: DataTypes.ENUM('actif', 'suspendu'),
      allowNull: false,
      defaultValue: 'actif',
    },
  },
  { tableName: 'utilisateurs' },
)

// Hachage du mot de passe à la création et à chaque modification
async function hacher(utilisateur) {
  if (utilisateur.changed('motDePasse')) {
    utilisateur.motDePasse = await bcrypt.hash(utilisateur.motDePasse, 10)
  }
}
Utilisateur.beforeCreate(hacher)
Utilisateur.beforeUpdate(hacher)

Utilisateur.prototype.verifierMotDePasse = function (motDePasse) {
  return bcrypt.compare(motDePasse, this.motDePasse)
}

// Le mot de passe ne sort jamais dans une réponse
Utilisateur.prototype.toJSON = function () {
  const valeurs = { ...this.get({ plain: true }) }
  delete valeurs.motDePasse
  return valeurs
}

export default Utilisateur