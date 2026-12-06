import { Op, QueryTypes, fn, col } from 'sequelize'
import { sequelize } from '../configuration/base.js'
import { Message, Reservation, Utilisateur } from '../modeles/index.js'
import { emettre } from '../services/tempsReel.js'
import { ErreurHttp } from '../utilitaires/erreurs.js'

const LIMITE_PAR_DEFAUT = 50
const nomComplet = (u) => `${u.prenom} ${u.nom}`.trim()

export const versMessage = (m) => ({
  id: m.id,
  expediteurId: m.expediteurId,
  destinataireId: m.destinataireId,
  contenu: m.contenu,
  date: m.createdAt,
  lu: m.lu,
})

function idValide(valeur) {
  const id = Number(valeur)
  if (!Number.isInteger(id) || id <= 0) throw new ErreurHttp(404, 'Conversation introuvable.')
  return id
}

// Les personnes avec qui on a le droit d'échanger : celles avec qui on a une réservation
// (sauf les réservations refusées)
async function partenaires(utilisateurId) {
  const lignes = await Reservation.findAll({
    where: {
      statut: { [Op.ne]: 'REFUSEE' },
      [Op.or]: [{ clientId: utilisateurId }, { repetiteurId: utilisateurId }],
    },
    attributes: ['clientId', 'repetiteurId'],
  })
  return new Set(lignes.map((l) => (l.clientId === utilisateurId ? l.repetiteurId : l.clientId)))
}

// ---------- La liste des conversations ----------

export async function listerConversations(req, res) {
  const moi = req.utilisateur.id

  const [autorises, derniers, nonLus] = await Promise.all([
    partenaires(moi),
    // Le dernier message de chaque conversation, en une seule requête
    sequelize.query(
      `SELECT MAX(id) AS id FROM messages
       WHERE expediteurId = :moi OR destinataireId = :moi
       GROUP BY IF(expediteurId = :moi, destinataireId, expediteurId)`,
      { replacements: { moi }, type: QueryTypes.SELECT },
    ),
    // Le nombre de messages non lus, par expéditeur
    Message.findAll({
      attributes: ['expediteurId', [fn('COUNT', col('id')), 'total']],
      where: { destinataireId: moi, lu: false },
      group: ['expediteurId'],
      raw: true,
    }),
  ])

  const messages = derniers.length
    ? await Message.findAll({ where: { id: { [Op.in]: derniers.map((d) => d.id) } } })
    : []
  const dernierParAutre = new Map(
    messages.map((m) => [m.expediteurId === moi ? m.destinataireId : m.expediteurId, m]),
  )
  const nonLusParAutre = new Map(nonLus.map((n) => [n.expediteurId, Number(n.total)]))

  // Les personnes avec qui on a déjà échangé + celles à qui on peut écrire
  const ids = new Set([...autorises, ...dernierParAutre.keys()])
  const utilisateurs = ids.size
    ? await Utilisateur.findAll({
        where: { id: { [Op.in]: [...ids] } },
        attributes: ['id', 'prenom', 'nom', 'role', 'statut'],
      })
    : []

  const liste = utilisateurs
    // Un compte suspendu sans aucun échange n'a pas à apparaître
    .filter((u) => u.statut === 'actif' || dernierParAutre.has(u.id))
    .map((u) => {
      const dernier = dernierParAutre.get(u.id)
      return {
        interlocuteur: { id: u.id, nom: nomComplet(u), role: u.role },
        dernierMessage: dernier
          ? { contenu: dernier.contenu, date: dernier.createdAt, deMoi: dernier.expediteurId === moi }
          : null,
        nonLus: nonLusParAutre.get(u.id) ?? 0,
        peutEcrire: autorises.has(u.id) && u.statut === 'actif',
      }
    })
    .sort((a, b) => {
      if (a.dernierMessage && b.dernierMessage) {
        return new Date(b.dernierMessage.date) - new Date(a.dernierMessage.date)
      }
      if (a.dernierMessage) return -1
      if (b.dernierMessage) return 1
      return a.interlocuteur.nom.localeCompare(b.interlocuteur.nom, 'fr')
    })

  res.json(liste)
}

// ---------- Les messages d'une conversation ----------

export async function lireConversation(req, res) {
  const moi = req.utilisateur.id
  const autreId = idValide(req.params.id)
  if (autreId === moi) throw new ErreurHttp(404, 'Conversation introuvable.')

  const limite = Math.min(Math.max(Number(req.query.limite) || LIMITE_PAR_DEFAUT, 1), 100)
  const avant = Number(req.query.avant)
  const aUnCurseur = Number.isInteger(avant) && avant > 0

  const [autre, autorises] = await Promise.all([Utilisateur.findByPk(autreId), partenaires(moi)])
  if (!autre || autre.role === 'admin') throw new ErreurHttp(404, 'Conversation introuvable.')

  const lignes = await Message.findAll({
    where: {
      [Op.or]: [
        { expediteurId: moi, destinataireId: autreId },
        { expediteurId: autreId, destinataireId: moi },
      ],
      ...(aUnCurseur ? { id: { [Op.lt]: avant } } : {}),
    },
    order: [['id', 'DESC']],
    limit: limite + 1, // un de plus pour savoir s'il en reste d'anciens
  })

  // Ni échange ni réservation : on ne révèle même pas que cette personne existe
  if (lignes.length === 0 && !aUnCurseur && !autorises.has(autreId)) {
    throw new ErreurHttp(404, 'Conversation introuvable.')
  }

  res.json({
    interlocuteur: { id: autre.id, nom: nomComplet(autre), role: autre.role },
    peutEcrire: autorises.has(autreId) && autre.statut === 'actif',
    messages: lignes.slice(0, limite).reverse().map(versMessage), // du plus ancien au plus récent
    plusAnciens: lignes.length > limite,
  })
}

export async function marquerLus(req, res) {
  const autreId = idValide(req.params.id)
  await Message.update(
    { lu: true },
    { where: { expediteurId: autreId, destinataireId: req.utilisateur.id, lu: false } },
  )
  res.status(204).send()
}

export async function compterNonLus(req, res) {
  const nonLus = await Message.count({ where: { destinataireId: req.utilisateur.id, lu: false } })
  res.json({ nonLus })
}

// ---------- Envoyer ----------

export async function envoyer(req, res) {
  const moi = req.utilisateur.id
  const { destinataireId, contenu } = req.body

  if (destinataireId === moi) throw new ErreurHttp(400, "Tu ne peux pas t'écrire à toi-même.")

  const destinataire = await Utilisateur.findByPk(destinataireId)
  if (!destinataire || destinataire.role === 'admin') throw new ErreurHttp(404, 'Destinataire introuvable.')
  if (destinataire.statut !== 'actif') throw new ErreurHttp(409, "Ce compte n'est plus actif.")

  if (!(await partenaires(moi)).has(destinataireId)) {
    throw new ErreurHttp(403, "Tu ne peux écrire qu'aux personnes avec qui tu as une réservation.")
  }

  const message = await Message.create({ expediteurId: moi, destinataireId, contenu })
  const vue = versMessage(message)

  // En direct chez le destinataire, et dans les autres onglets de l'expéditeur
  emettre(destinataireId, 'message', vue)
  emettre(moi, 'message', vue)

  res.status(201).json(vue)
}