import { Server } from 'socket.io'
import { Utilisateur } from '../modeles/index.js'
import { verifierJeton } from '../utilitaires/jeton.js'

let io = null

export function initialiserTempsReel(serveurHttp) {
  io = new Server(serveurHttp, { cors: { origin: process.env.FRONT_URL } })

  // Sans jeton valide (ou avec un compte suspendu), la connexion est refusée
  io.use(async (socket, suivant) => {
    try {
      const charge = verifierJeton(socket.handshake.auth?.token)
      const utilisateur = await Utilisateur.findByPk(charge.id)
      if (!utilisateur || utilisateur.statut === 'suspendu') throw new Error('refusé')
      socket.data.utilisateurId = utilisateur.id
      suivant()
    } catch {
      suivant(new Error('Non autorisé'))
    }
  })

  io.on('connection', (socket) => {
    socket.join(`utilisateur:${socket.data.utilisateurId}`)
  })

  return io
}

// Envoie un message en direct à une seule personne (rien ne se passe si elle n'est pas connectée)
export function emettre(utilisateurId, evenement, donnees) {
  io?.to(`utilisateur:${utilisateurId}`).emit(evenement, donnees)
}