import { sequelize } from '../configuration/base.js'
import { Utilisateur, Repetiteur } from '../modeles/index.js'
import {
  creerJeton,
  creerJetonReinitialisation,
  lireIdJetonReinitialisation,
  verifierJetonReinitialisation,
} from '../utilitaires/jeton.js'
import { versClient } from '../utilitaires/formaterUtilisateur.js'
import { ErreurHttp } from '../utilitaires/erreurs.js'
import envoyerEmail from '../utilitaires/email.js'

export async function inscription(req, res) {
  const { prenom, nomFamille, email, telephone, motDePasse, role, typeClient } = req.body

  const existe = await Utilisateur.findOne({ where: { email } })
  if (existe) throw new ErreurHttp(409, 'Cet email est déjà utilisé.')

  const utilisateur = await sequelize.transaction(async (transaction) => {
    const nouveau = await Utilisateur.create(
      {
        prenom,
        nom: nomFamille,
        email,
        telephone,
        motDePasse,
        role,
        typeClient: role === 'client' ? typeClient : null,
      },
      { transaction },
    )
    if (role === 'repetiteur') {
      await Repetiteur.create({ utilisateurId: nouveau.id }, { transaction })
    }
    return nouveau
  })

  res.status(201).json({ utilisateur: versClient(utilisateur), token: creerJeton(utilisateur) })
}

export async function connexion(req, res) {
  const { email, motDePasse } = req.body

  const utilisateur = await Utilisateur.findOne({ where: { email } })
  const valide = utilisateur && (await utilisateur.verifierMotDePasse(motDePasse))

  
  if (!valide) throw new ErreurHttp(401, 'Email ou mot de passe incorrect.')
  if (utilisateur.statut === 'suspendu') {
    throw new ErreurHttp(403, 'Ce compte est suspendu. Contacte un administrateur.')
  }

  res.json({ utilisateur: versClient(utilisateur), token: creerJeton(utilisateur) })
}

export async function motDePasseOublie(req, res) {
  const { email } = req.body
  const utilisateur = await Utilisateur.findOne({ where: { email } })

  if (utilisateur) {
    const jeton = creerJetonReinitialisation(utilisateur)
    const lien = `${process.env.FRONT_URL}/reinitialiser-mot-de-passe?token=${jeton}`

    await envoyerEmail({
      a: utilisateur.email,
      sujet: 'Réinitialisation de ton mot de passe TuteurConnect',
      texte:
        `Bonjour ${utilisateur.prenom},\n\n` +
        `Clique sur ce lien pour choisir un nouveau mot de passe (valable 1 heure) :\n${lien}\n\n` +
        `Si tu n'es pas à l'origine de cette demande, ignore simplement ce message.`,
    })
  }

  res.json({ message: 'Si ce compte existe, un lien de réinitialisation a été envoyé.' })
}

export async function reinitialiserMotDePasse(req, res) {
  const { token, nouveau } = req.body
  const messageInvalide = 'Ce lien est invalide ou expiré. Refais une demande de réinitialisation.'

  const id = lireIdJetonReinitialisation(token)
  const utilisateur = id ? await Utilisateur.findByPk(id) : null
  if (!utilisateur) throw new ErreurHttp(400, messageInvalide)

  try {
    verifierJetonReinitialisation(token, utilisateur)
  } catch {
    throw new ErreurHttp(400, messageInvalide)
  }

  utilisateur.motDePasse = nouveau 
  await utilisateur.save()

  res.json({ message: 'Mot de passe modifié. Tu peux te connecter.' })
}

export async function moi(req, res) {
  res.json({ utilisateur: versClient(req.utilisateur) })
}