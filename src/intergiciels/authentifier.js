import { verifierJeton } from '../utilitaires/jeton.js'
import { ErreurHttp } from '../utilitaires/erreurs.js'
import { Utilisateur } from '../modeles/index.js'

export default async function authentifier(req, res, next) {
  try {
    const [type, jeton] = (req.headers.authorization || '').split(' ')
    if (type !== 'Bearer' || !jeton) throw new ErreurHttp(401, 'Connexion requise.')

    let charge
    try {
      charge = verifierJeton(jeton)
    } catch {
      throw new ErreurHttp(401, 'Session expirée ou invalide. Reconnecte-toi.')
    }

    const utilisateur = await Utilisateur.findByPk(charge.id)
    if (!utilisateur) throw new ErreurHttp(401, 'Compte introuvable.')
    if (utilisateur.statut === 'suspendu') throw new ErreurHttp(403, 'Ce compte est suspendu.')

    req.utilisateur = utilisateur
    next()
  } catch (erreur) {
    next(erreur)
  }
}