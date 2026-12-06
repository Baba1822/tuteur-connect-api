import { notifier, notifierAdmins } from './notificationsService.js'

const monnaie = (n) => `${new Intl.NumberFormat('fr-FR').format(n)} GNF`
const LIEN = '/litiges'

function issue(role, typeDecision, montantRembourse, montantTotal) {
  if (typeDecision === 'FAVEUR_CLIENT') {
    return role === 'client'
      ? `Tu es intégralement remboursé (${monnaie(montantTotal)}).`
      : 'Le paiement a été remboursé au client.'
  }
  if (typeDecision === 'FAVEUR_REPETITEUR') {
    return role === 'client'
      ? 'Le paiement est maintenu en faveur du répétiteur.'
      : 'Le paiement est maintenu en ta faveur et débloqué.'
  }
  return role === 'client'
    ? `Tu es remboursé de ${monnaie(montantRembourse)}.`
    : `${monnaie(montantRembourse)} ont été remboursés au client, le reste t'est acquis.`
}

export const evenementsLitiges = {
  // `vue` : la réservation au format versReservation (ou versLitige().reservation)
  ouvert: (vue, nomAuteur, autreId) =>
    Promise.all([
      notifier(autreId, {
        type: 'LITIGE',
        titre: 'Un litige a été ouvert',
        contenu: `${nomAuteur} a signalé un problème sur le cours de ${vue.matiere} (${vue.niveau}). Tu peux donner ta version.`,
        lien: LIEN,
      }),
      notifierAdmins({
        type: 'LITIGE',
        titre: 'Nouveau litige',
        contenu: `${nomAuteur} a ouvert un litige sur ${vue.matiere} (${vue.client.nom} et ${vue.repetiteur.nom}).`,
        lien: '/admin/litiges',
      }),
    ]),

  reponse: (ouvertParId, nomRepondant) =>
    Promise.all([
      notifier(ouvertParId, {
        type: 'LITIGE',
        titre: 'Réponse à ton litige',
        contenu: `${nomRepondant} a donné sa version des faits.`,
        lien: LIEN,
      }),
      notifierAdmins({
        type: 'LITIGE',
        titre: 'Réponse sur un litige',
        contenu: `${nomRepondant} a répondu à un litige.`,
        lien: '/admin/litiges',
      }),
    ]),

  resolu: (vue, typeDecision, montantRembourse, explication) =>
    Promise.all(
      [
        ['client', vue.client.id],
        ['repetiteur', vue.repetiteur.id],
      ].map(([role, id]) =>
        notifier(id, {
          type: 'LITIGE',
          titre: 'Litige résolu',
          contenu: `${issue(role, typeDecision, montantRembourse, vue.montantTotal)} Explication : ${explication}`,
          lien: LIEN,
        }),
      ),
    ),
}