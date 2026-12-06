import multer from 'multer'
import { ErreurHttp } from '../utilitaires/erreurs.js'

const analyseur = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 5 },
}).single('fichier')

export default function recevoirFichier(req, res, next) {
  analyseur(req, res, (erreur) => {
    if (!erreur) {
      req.body = { ...req.body } // objet ordinaire, plus simple à valider ensuite
      return next()
    }
    if (erreur.code === 'LIMIT_FILE_SIZE') {
      return next(new ErreurHttp(413, 'Le fichier est trop lourd (5 Mo maximum).'))
    }
    next(new ErreurHttp(400, "L'envoi du fichier a échoué. Vérifie le fichier et réessaie."))
  })
}