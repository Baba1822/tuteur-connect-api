// En développement, l'email est affiché dans le terminal.
// En production, on le remplacera par un vrai envoi (Nodemailer avec un service d'emails)
// et on ne devra plus jamais afficher le lien dans les logs.
export default async function envoyerEmail({ a, sujet, texte }) {
  console.log('\n EMAIL (simulé)')
  console.log('   À     :', a)
  console.log('   Sujet :', sujet)
  console.log('   ' + texte.split('\n').join('\n   '))
  console.log()
}