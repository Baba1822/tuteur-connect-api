import path from 'node:path'
import { Op } from 'sequelize'
import { sequelize } from '../configuration/base.js'
import {
  Repetiteur,
  Utilisateur,
  Localisation,
  DocumentVerification,
} from '../modeles/index.js'
import { cheminFichier } from '../utilitaires/fichiers.js'
import { versDocument } from './verificationControleur.js'
import { ErreurHttp } from '../utilitaires/erreurs.js'
import { evenements } from '../services/notificationsService.js'
import journaliser from '../utilitaires/journal.js'

const STATUTS = ['EN_VERIFICATION', 'VALIDE', 'REFUSE']

// Les dossiers à examiner, avec le nombre de dossiers par statut (pour les onglets)
export async function listerVerifications(req, res) {
  const { statut } = req.query
  const where = STATUTS.includes(statut)
    ? { statutVerification: statut }
    : { statutVerification: { [Op.ne]: 'EN_ATTENTE' } }

  const [lignes, ...nombres] = await Promise.all([
    Repetiteur.findAll({
      where,
      include: [
        {
          model: Utilisateur,
          as: 'utilisateur',
          include: [{ model: Localisation, as: 'localisation' }],
        },
        { model: DocumentVerification, as: 'documents' },
      ],
      order: [['updatedAt', 'DESC']],
    }),
    ...STATUTS.map((s) => Repetiteur.count({ where: { statutVerification: s } })),
  ])

  res.json({
    compteurs: Object.fromEntries(STATUTS.map((s, i) => [s, nombres[i]])),
    repetiteurs: lignes.map((r) => ({
      id: r.utilisateurId,
      nom: `${r.utilisateur.prenom} ${r.utilisateur.nom}`.trim(),
      email: r.utilisateur.email,
      telephone: r.utilisateur.telephone,
      ville: r.utilisateur.localisation?.ville ?? '',
      statut: r.statutVerification,
      motifRefus: r.motifRefus,
      documents: [...r.documents]
        .sort((a, b) => a.createdAt - b.createdAt)
        .map(versDocument),
    })),
  })
}

export async function deciderVerification(req, res) {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) throw new ErreurHttp(404, 'Répétiteur introuvable.')
  const { decision, motif } = req.body

  await sequelize.transaction(async (transaction) => {
    const repetiteur = await Repetiteur.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE })
    if (!repetiteur) throw new ErreurHttp(404, 'Répétiteur introuvable.')
    if (repetiteur.statutVerification !== 'EN_VERIFICATION') {
      throw new ErreurHttp(409, "Ce dossier n'est pas en attente de vérification.")
    }

    await repetiteur.update(
      {
        statutVerification: decision,
        motifRefus: decision === 'REFUSE' ? motif : null,
      },
      { transaction },
    )

    // Tous les documents examinés prennent la décision
    await DocumentVerification.update(
      {
        statut: decision === 'VALIDE' ? 'ACCEPTE' : 'REFUSE',
        administrateurId: req.utilisateur.id,
        dateVerification: new Date(),
      },
      { where: { repetiteurId: id, statut: 'EN_ATTENTE' }, transaction },
    )
  })

  await journaliser(decision === 'VALIDE' ? 'VERIFICATION_VALIDEE' : 'VERIFICATION_REFUSEE', {
    adminId: req.utilisateur.id,
    repetiteurId: id,
  })
    await evenements.verificationDecidee(id, decision, motif)

  res.json({ id, statut: decision })
}

// Envoie un document à l'admin connecté (jamais accessible autrement)
export async function telechargerDocument(req, res, next) {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) throw new ErreurHttp(404, 'Document introuvable.')

  const document = await DocumentVerification.findByPk(id)
  if (!document) throw new ErreurHttp(404, 'Document introuvable.')

  // Consulter une pièce d'identité est une opération sensible : on la trace
  await journaliser('DOCUMENT_CONSULTE', { adminId: req.utilisateur.id, documentId: id })

  res.setHeader('Content-Type', document.typeMime)
  res.setHeader(
    'Content-Disposition',
    `inline; filename="document-${document.id}${path.extname(document.cheminFichier)}"`,
  )
  res.setHeader('Cache-Control', 'private, no-store')
  res.sendFile(cheminFichier(document.cheminFichier), (erreur) => {
    if (erreur && !res.headersSent) next(new ErreurHttp(404, 'Fichier introuvable sur le serveur.'))
  })
}