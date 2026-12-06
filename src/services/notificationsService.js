import { Notification, Utilisateur } from '../modeles/index.js'
import { emettre } from './tempsReel.js'
import { calculerCommission } from './paiementsService.js'
import { delaiGarantieHeures } from '../utilitaires/regleLitige.js'

const monnaie = (n) => `${new Intl.NumberFormat('fr-FR').format(n)} GNF`

// "2026-12-07" → "lundi 7 décembre"
function dateFr(texte) {
  const [annee, mois, jour] = String(texte).split('-').map(Number)
  return new Date(annee, mois - 1, jour).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
}

const cours = (v) => `${v.matiere} (${v.niveau}) le ${dateFr(v.dateCours)}`

export const versNotification = (n) => ({
  id: n.id,
  type: n.type,
  titre: n.titre,
  contenu: n.contenu,
  lien: n.lien,
  lue: n.lu,
  date: n.createdAt,
})

// Enregistre la notification puis la pousse en direct.
// Elle ne lance jamais d'erreur : une notification ratée ne doit pas casser l'action qui l'a provoquée.
export async function notifier(utilisateurId, { type, titre, contenu, lien = null }) {
  try {
    const notification = await Notification.create({ utilisateurId, type, titre, contenu, lien })
    emettre(utilisateurId, 'notification', versNotification(notification))
    return notification
  } catch (erreur) {
    console.error('Notification non envoyée :', erreur.message)
    return null
  }
}

export async function notifierAdmins(contenu) {
  try {
    const admins = await Utilisateur.findAll({
      where: { role: 'admin', statut: 'actif' },
      attributes: ['id'],
    })
    await Promise.all(admins.map((a) => notifier(a.id, contenu)))
  } catch (erreur) {
    console.error('Notification aux administrateurs non envoyée :', erreur.message)
  }
}

// `v` est une réservation au format renvoyé par versReservation
async function reservationMiseAJour(v, statutDemande, roleActeur) {
  const versClient = (contenu) =>
    notifier(v.client.id, { type: 'RESERVATION', lien: '/mes-reservations', ...contenu })
  const versRepetiteur = (contenu) =>
    notifier(v.repetiteur.id, { type: 'RESERVATION', lien: '/mes-reservations', ...contenu })

  if (statutDemande === 'ACCEPTEE') {
    return versClient({
      titre: 'Demande acceptée',
      contenu: `${v.repetiteur.nom} a accepté ta demande de cours de ${cours(v)}. Paie pour confirmer ton cours.`,
    })
  }

  if (statutDemande === 'REFUSEE') {
    return versClient({
      titre: 'Demande refusée',
      contenu: `${v.repetiteur.nom} ne peut pas assurer le cours de ${cours(v)}. Tu peux chercher un autre répétiteur.`,
    })
  }

  if (statutDemande === 'TERMINEE') {
    const part = v.paiement?.statut === 'REUSSI' ? calculerCommission(v.paiement.montant).partRepetiteur : null
    await Promise.all([
      versClient({
        titre: 'Cours terminé',
        contenu: `Ton cours de ${v.matiere} avec ${v.repetiteur.nom} est terminé. Donne ton avis !`,
      }),
      part !== null
        ? notifier(v.repetiteur.id, {
            type: 'PAIEMENT',
            titre: 'Paiement reçu',
                        contenu: `Le cours de ${cours(v)} est terminé : ${monnaie(part)} seront retirables dans ${delaiGarantieHeures()} h (période de garantie).`,
            lien: '/paiements',
          })
        : null,
    ])
    return
  }

  if (statutDemande === 'ANNULEE') {
    const rembourse = v.statut === 'REMBOURSEE'
    if (roleActeur === 'client') {
      return versRepetiteur({
        titre: 'Cours annulé',
        contenu: `${v.client.nom} a annulé le cours de ${cours(v)}.${rembourse ? ' Le paiement lui a été remboursé.' : ''}`,
      })
    }
    return versClient({
      titre: 'Cours annulé',
      contenu: `${v.repetiteur.nom} a annulé le cours de ${cours(v)}.${rembourse ? ' Tu as été intégralement remboursé.' : ''}`,
    })
  }
}

// Un événement par situation : les contrôleurs n'ont qu'à appeler la bonne fonction
export const evenements = {
  demandeCreee: (v) =>
    notifier(v.repetiteur.id, {
      type: 'RESERVATION',
      titre: 'Nouvelle demande de cours',
      contenu: `${v.client.nom} demande un cours de ${cours(v)}, de ${v.heureDebut} à ${v.heureFin}.`,
      lien: '/mes-reservations',
    }),

  reservationMiseAJour,

  paiementRecu: (v) =>
    notifier(v.repetiteur.id, {
      type: 'PAIEMENT',
      titre: 'Cours payé',
      contenu: `${v.client.nom} a payé le cours de ${cours(v)}. Il est confirmé : tu seras crédité à la fin du cours.`,
      lien: '/mes-reservations',
    }),

  avisPublie: (repetiteurId, auteur, note) =>
    notifier(repetiteurId, {
      type: 'AVIS',
      titre: 'Nouvel avis',
      contenu: `${auteur} t'a donné ${note} sur 5.`,
      lien: `/repetiteurs/${repetiteurId}`,
    }),

  retraitDemande: (nomRepetiteur, montant) =>
    notifierAdmins({
      type: 'RETRAIT',
      titre: 'Demande de retrait',
      contenu: `${nomRepetiteur} demande un retrait de ${monnaie(montant)}.`,
      lien: '/admin/finances',
    }),

  retraitTraite: (repetiteurId, montant, decision) =>
    notifier(
      repetiteurId,
      decision === 'TRAITE'
        ? { type: 'RETRAIT', titre: 'Retrait versé', contenu: `Ton retrait de ${monnaie(montant)} a été versé.`, lien: '/paiements' }
        : {
            type: 'RETRAIT',
            titre: 'Retrait refusé',
            contenu: `Ton retrait de ${monnaie(montant)} a été refusé. Le montant est revenu dans ton solde.`,
            lien: '/paiements',
          },
    ),

  verificationSoumise: (nomRepetiteur) =>
    notifierAdmins({
      type: 'VERIFICATION',
      titre: 'Nouveau dossier à vérifier',
      contenu: `${nomRepetiteur} a soumis son dossier de vérification.`,
      lien: '/admin/verifications',
    }),

  verificationDecidee: (repetiteurId, decision, motif) =>
    notifier(
      repetiteurId,
      decision === 'VALIDE'
        ? {
            type: 'VERIFICATION',
            titre: 'Profil vérifié ✓',
            contenu: 'Ton profil est vérifié : tu apparais dans la recherche et les familles peuvent te réserver.',
            lien: '/repetiteur/verification',
          }
        : {
            type: 'VERIFICATION',
            titre: 'Dossier refusé',
            contenu: `Ton dossier a été refusé. Motif : ${motif}`,
            lien: '/repetiteur/verification',
          },
    ),
}