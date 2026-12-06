import { Notification } from '../modeles/index.js'
import { versNotification } from '../services/notificationsService.js'
import { ErreurHttp } from '../utilitaires/erreurs.js'

export async function lister(req, res) {
  const utilisateurId = req.utilisateur.id
  const limite = Math.min(Math.max(Number(req.query.limite) || 30, 1), 100)

  const [liste, nonLues] = await Promise.all([
    Notification.findAll({
      where: { utilisateurId },
      order: [['createdAt', 'DESC'], ['id', 'DESC']],
      limit: limite,
    }),
    Notification.count({ where: { utilisateurId, lu: false } }),
  ])

  res.json({ notifications: liste.map(versNotification), nonLues })
}

export async function marquerLue(req, res) {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) throw new ErreurHttp(404, 'Notification introuvable.')

  const notification = await Notification.findOne({ where: { id, utilisateurId: req.utilisateur.id } })
  if (!notification) throw new ErreurHttp(404, 'Notification introuvable.')

  if (!notification.lu) await notification.update({ lu: true })
  res.status(204).send()
}

export async function toutMarquerLu(req, res) {
  await Notification.update({ lu: true }, { where: { utilisateurId: req.utilisateur.id, lu: false } })
  res.status(204).send()
}