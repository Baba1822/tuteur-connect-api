import { ErreurHttp } from '../utilitaires/erreurs.js'

export default function autoriser(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.utilisateur.role)) {
      return next(new ErreurHttp(403, 'Accès refusé.'))
    }
    next()
  }
}