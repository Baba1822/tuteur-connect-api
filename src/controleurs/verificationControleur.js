import path from 'node:path'
import { Repetiteur, DocumentVerification, Enseignement } from '../modeles/index.js'
import { detecterType, enregistrerFichier, supprimerFichier } from '../utilitaires/fichiers.js'
import { ErreurHttp } from '../utilitaires/erreurs.js'
import journaliser from '../utilitaires/journal.js'
import { evenements } from '../services/notificationsService.js'

const MAX_DOCUMENTS = 10

// Ce que tout dossier doit contenir
const OBLIGATOIRES = [
  { type: 'PIECE_IDENTITE', libelle: "une pièce d'identité" },
  { type: 'DIPLOME', libelle: 'un diplôme ou une attestation' },
]

export const versDocument = (d) => ({
  id: d.id,
  type: d.typeDocument,
  nom: d.nomOriginal,
  taille: d.taille,
  statut: d.statut,
  date: d.createdAt,
})

// Nettoie le nom envoyé par le navigateur (il sert uniquement à l'affichage)
function nettoyerNom(nom = 'document') {
  // Les navigateurs envoient les noms en UTF-8 que le serveur lit en latin1 : on remet d'aplomb
  const redresse = Buffer.from(nom, 'latin1').toString('utf8')
  return path
    .basename(redresse)
    .replace(/[^\p{L}\p{N}._ ()-]/gu, '_')
    .slice(0, 200)
}

async function etatVerification(repetiteurId) {
  const [repetiteur] = await Repetiteur.findOrCreate({ where: { utilisateurId: repetiteurId } })
  const documents = await DocumentVerification.findAll({
    where: { repetiteurId },
    order: [['createdAt', 'DESC']],
  })

  // Les documents refusés ne comptent plus : le répétiteur doit les remplacer
  const retenus = documents.filter((d) => d.statut !== 'REFUSE')
  const manquants = OBLIGATOIRES.filter((o) => !retenus.some((d) => d.typeDocument === o.type)).map(
    (o) => o.libelle,
  )
  const profilComplet = (await Enseignement.count({ where: { repetiteurId } })) > 0
  const statut = repetiteur.statutVerification

  return {
    statut,
    motifRefus: repetiteur.motifRefus,
    documents: documents.map(versDocument),
    manquants,
    profilComplet,
    peutSoumettre:
      (statut === 'EN_ATTENTE' || statut === 'REFUSE') && manquants.length === 0 && profilComplet,
  }
}

export async function maVerification(req, res) {
  res.json(await etatVerification(req.utilisateur.id))
}

export async function ajouterDocument(req, res) {
  const id = req.utilisateur.id
  const { typeDocument } = req.body

  if (!req.file) throw new ErreurHttp(400, 'Ajoute un fichier.')

  // On vérifie le contenu réel du fichier, pas seulement son extension
  const type = detecterType(req.file.buffer)
  if (!type) throw new ErreurHttp(400, 'Format non accepté : envoie un PDF, un JPEG ou un PNG.')

  const [repetiteur] = await Repetiteur.findOrCreate({ where: { utilisateurId: id } })
  if (repetiteur.statutVerification === 'EN_VERIFICATION') {
    throw new ErreurHttp(409, "Ton dossier est en cours de vérification : tu ne peux plus l'modifier pour l'instant.")
  }

  const nombre = await DocumentVerification.count({ where: { repetiteurId: id } })
  if (nombre >= MAX_DOCUMENTS) {
    throw new ErreurHttp(409, `Tu as atteint le maximum de ${MAX_DOCUMENTS} documents. Supprime-en un avant d'en ajouter.`)
  }

  const nomStocke = await enregistrerFichier(req.file.buffer, type.ext)
  try {
    const document = await DocumentVerification.create({
      repetiteurId: id,
      typeDocument,
      nomOriginal: nettoyerNom(req.file.originalname),
      cheminFichier: nomStocke,
      typeMime: type.mime,
      taille: req.file.size,
    })
    res.status(201).json(versDocument(document))
  } catch (erreur) {
    await supprimerFichier(nomStocke) // pas de fichier orphelin si l'enregistrement échoue
    throw erreur
  }
}

export async function supprimerDocument(req, res) {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) throw new ErreurHttp(404, 'Document introuvable.')

  const document = await DocumentVerification.findOne({
    where: { id, repetiteurId: req.utilisateur.id },
  })
  if (!document) throw new ErreurHttp(404, 'Document introuvable.')

  const repetiteur = await Repetiteur.findByPk(req.utilisateur.id)
  if (repetiteur.statutVerification === 'EN_VERIFICATION') {
    throw new ErreurHttp(409, 'Ton dossier est en cours de vérification : tu ne peux pas supprimer de document.')
  }
  if (document.statut === 'ACCEPTE') {
    throw new ErreurHttp(409, 'Un document déjà validé ne peut pas être supprimé.')
  }

  await document.destroy()
  await supprimerFichier(document.cheminFichier)
  res.status(204).send()
}

export async function soumettreVerification(req, res) {
  const id = req.utilisateur.id
  const etat = await etatVerification(id)

  if (etat.statut === 'EN_VERIFICATION') {
    throw new ErreurHttp(409, 'Ton dossier est déjà en cours de vérification.')
  }
  if (etat.statut === 'VALIDE') throw new ErreurHttp(409, 'Ton profil est déjà vérifié.')
  if (!etat.profilComplet) {
    throw new ErreurHttp(409, "Complète d'abord ton profil (matières, niveaux, tarif…) avant de le faire vérifier.")
  }
  if (etat.manquants.length > 0) {
    throw new ErreurHttp(409, `Il te manque : ${etat.manquants.join(' et ')}.`)
  }

  await Repetiteur.update(
    { statutVerification: 'EN_VERIFICATION', motifRefus: null },
    { where: { utilisateurId: id } },
  )
  await journaliser('VERIFICATION_SOUMISE', { repetiteurId: id })
  await evenements.verificationSoumise(`${req.utilisateur.prenom} ${req.utilisateur.nom}`)

  res.json(await etatVerification(id))
}