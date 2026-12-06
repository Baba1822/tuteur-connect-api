import Utilisateur from './Utilisateur.js'
import Localisation from './Localisation.js'
import Repetiteur from './Repetiteur.js'
import Matiere from './Matiere.js'
import Niveau from './Niveau.js'
import Enseignement from './Enseignement.js'
import Disponibilite from './Disponibilite.js'
import Qualification from './Qualification.js'
import Reservation from './Reservation.js'
import Avis from './Avis.js'
import Paiement from './Paiement.js'
import Commission from './Commission.js'
import Retrait from './Retrait.js'
import DocumentVerification from './DocumentVerification.js'
import Notification from './Notification.js'
import Message from './Message.js'
import Litige from './Litige.js'

// Utilisateur ↔ Localisation
Utilisateur.hasOne(Localisation, { foreignKey: 'utilisateurId', as: 'localisation', onDelete: 'CASCADE' })
Localisation.belongsTo(Utilisateur, { foreignKey: 'utilisateurId', as: 'utilisateur' })

// Utilisateur ↔ Repetiteur (profil pro)
Utilisateur.hasOne(Repetiteur, { foreignKey: 'utilisateurId', as: 'profilRepetiteur', onDelete: 'CASCADE' })
Repetiteur.belongsTo(Utilisateur, { foreignKey: 'utilisateurId', as: 'utilisateur' })

// Repetiteur → Enseignements, Disponibilités, Qualifications
Repetiteur.hasMany(Enseignement, { foreignKey: 'repetiteurId', as: 'enseignements', onDelete: 'CASCADE' })
Enseignement.belongsTo(Repetiteur, { foreignKey: 'repetiteurId', as: 'repetiteur' })

Repetiteur.hasMany(Disponibilite, { foreignKey: 'repetiteurId', as: 'disponibilites', onDelete: 'CASCADE' })
Disponibilite.belongsTo(Repetiteur, { foreignKey: 'repetiteurId', as: 'repetiteur' })

Repetiteur.hasMany(Qualification, { foreignKey: 'repetiteurId', as: 'qualifications', onDelete: 'CASCADE' })
Qualification.belongsTo(Repetiteur, { foreignKey: 'repetiteurId', as: 'repetiteur' })

// Documents de vérification
Repetiteur.hasMany(DocumentVerification, { foreignKey: 'repetiteurId', as: 'documents', onDelete: 'CASCADE' })
DocumentVerification.belongsTo(Repetiteur, { foreignKey: 'repetiteurId', as: 'repetiteur' })
DocumentVerification.belongsTo(Utilisateur, {
  foreignKey: 'administrateurId',
  as: 'administrateur',
  onDelete: 'SET NULL',
})

// Enseignement → Matière et Niveau
Matiere.hasMany(Enseignement, { foreignKey: 'matiereId', as: 'enseignements', onDelete: 'RESTRICT' })
Enseignement.belongsTo(Matiere, { foreignKey: 'matiereId', as: 'matiere' })

Niveau.hasMany(Enseignement, { foreignKey: 'niveauId', as: 'enseignements', onDelete: 'RESTRICT' })
Enseignement.belongsTo(Niveau, { foreignKey: 'niveauId', as: 'niveau' })

// Réservations : un client demande un cours à un répétiteur
Utilisateur.hasMany(Reservation, { foreignKey: 'clientId', as: 'reservationsClient' })
Reservation.belongsTo(Utilisateur, { foreignKey: 'clientId', as: 'client' })

Repetiteur.hasMany(Reservation, { foreignKey: 'repetiteurId', as: 'reservations' })
Reservation.belongsTo(Repetiteur, { foreignKey: 'repetiteurId', as: 'repetiteur' })

Matiere.hasMany(Reservation, { foreignKey: 'matiereId', as: 'reservations' })
Reservation.belongsTo(Matiere, { foreignKey: 'matiereId', as: 'matiere' })

Niveau.hasMany(Reservation, { foreignKey: 'niveauId', as: 'reservations' })
Reservation.belongsTo(Niveau, { foreignKey: 'niveauId', as: 'niveau' })

// Avis : un seul par réservation, supprimé avec elle
Reservation.hasOne(Avis, { foreignKey: 'reservationId', as: 'avis', onDelete: 'CASCADE' })
Avis.belongsTo(Reservation, { foreignKey: 'reservationId', as: 'reservation' })

// Paiements : on ne supprime jamais une réservation qui a un historique financier (RESTRICT)
Reservation.hasMany(Paiement, { foreignKey: 'reservationId', as: 'paiements', onDelete: 'RESTRICT' })
Paiement.belongsTo(Reservation, { foreignKey: 'reservationId', as: 'reservation' })

Paiement.hasOne(Commission, { foreignKey: 'paiementId', as: 'commission', onDelete: 'RESTRICT' })
Commission.belongsTo(Paiement, { foreignKey: 'paiementId', as: 'paiement' })

// Retraits des répétiteurs
Repetiteur.hasMany(Retrait, { foreignKey: 'repetiteurId', as: 'retraits', onDelete: 'RESTRICT' })
Retrait.belongsTo(Repetiteur, { foreignKey: 'repetiteurId', as: 'repetiteur' })

// Notifications : supprimées avec le compte
Utilisateur.hasMany(Notification, { foreignKey: 'utilisateurId', as: 'notifications', onDelete: 'CASCADE' })
Notification.belongsTo(Utilisateur, { foreignKey: 'utilisateurId', as: 'utilisateur' })

// Messages : supprimés avec le compte de l'expéditeur ou du destinataire
Utilisateur.hasMany(Message, { foreignKey: 'expediteurId', as: 'messagesEnvoyes', onDelete: 'CASCADE' })
Message.belongsTo(Utilisateur, { foreignKey: 'expediteurId', as: 'expediteur' })
Utilisateur.hasMany(Message, { foreignKey: 'destinataireId', as: 'messagesRecus', onDelete: 'CASCADE' })
Message.belongsTo(Utilisateur, { foreignKey: 'destinataireId', as: 'destinataire' })

// Litiges : un seul par réservation, jamais supprimé avec elle
Reservation.hasOne(Litige, { foreignKey: 'reservationId', as: 'litige', onDelete: 'RESTRICT' })
Litige.belongsTo(Reservation, { foreignKey: 'reservationId', as: 'reservation' })
Litige.belongsTo(Utilisateur, { foreignKey: 'ouvertParId', as: 'ouvertPar' })
Litige.belongsTo(Utilisateur, { foreignKey: 'administrateurId', as: 'administrateur', onDelete: 'SET NULL' })

export {
  Utilisateur,
  Localisation,
  Repetiteur,
  Matiere,
  Niveau,
  Enseignement,
  Disponibilite,
  Qualification,
  Reservation,
  Avis,
  Paiement,
  Commission,
  Retrait,
  DocumentVerification,
  Notification,
  Message,
  Litige,
}