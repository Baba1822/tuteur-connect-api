import { appendFile } from 'node:fs/promises'

export default async function journaliser(action, details = {}) {
  const ligne = JSON.stringify({ date: new Date().toISOString(), action, ...details }) + '\n'
  try {
    await appendFile('journal.log', ligne)
  } catch (erreur) {
    console.error('Écriture du journal impossible :', erreur.message)
  }
}