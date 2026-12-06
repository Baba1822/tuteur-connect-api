import { randomBytes } from 'node:crypto'
import { mkdir, writeFile, unlink } from 'node:fs/promises'
import path from 'node:path'

// Dossier privé : il n'est servi par aucune route publique
export const DOSSIER_VERIFICATION = path.resolve('uploads', 'verification')

// Les premiers octets d'un fichier indiquent son vrai format (l'extension, elle, se falsifie)
const SIGNATURES = [
  { mime: 'application/pdf', ext: '.pdf', debut: [0x25, 0x50, 0x44, 0x46, 0x2d] },
  { mime: 'image/jpeg', ext: '.jpg', debut: [0xff, 0xd8, 0xff] },
  { mime: 'image/png', ext: '.png', debut: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
]

export function detecterType(buffer) {
  return SIGNATURES.find((s) => s.debut.every((octet, i) => buffer[i] === octet)) ?? null
}

// Retourne le nom aléatoire sous lequel le fichier est stocké
export async function enregistrerFichier(buffer, extension) {
  await mkdir(DOSSIER_VERIFICATION, { recursive: true })
  const nom = `${randomBytes(16).toString('hex')}${extension}`
  await writeFile(path.join(DOSSIER_VERIFICATION, nom), buffer)
  return nom
}

// path.basename empêche toute tentative de sortir du dossier (« ../../.env »)
export const cheminFichier = (nom) => path.join(DOSSIER_VERIFICATION, path.basename(nom))

export async function supprimerFichier(nom) {
  try {
    await unlink(cheminFichier(nom))
  } catch {
    /* déjà supprimé : rien à faire */
  }
}