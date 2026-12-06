import 'dotenv/config'
import jwt from 'jsonwebtoken'

export function creerJeton(utilisateur) {
  return jwt.sign({ id: utilisateur.id, role: utilisateur.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_DUREE || '7d',
  })
}

export function verifierJeton(jeton) {
  return jwt.verify(jeton, process.env.JWT_SECRET)
}

const secretReinitialisation = (utilisateur) => `${process.env.JWT_SECRET}:${utilisateur.motDePasse}`

export function creerJetonReinitialisation(utilisateur) {
  return jwt.sign({ id: utilisateur.id, but: 'reinitialisation' }, secretReinitialisation(utilisateur), {
    expiresIn: '1h',
  })
}

export function lireIdJetonReinitialisation(jeton) {
  const charge = jwt.decode(jeton)
  return charge && charge.but === 'reinitialisation' ? charge.id : null
}

export function verifierJetonReinitialisation(jeton, utilisateur) {
  const charge = jwt.verify(jeton, secretReinitialisation(utilisateur))
  if (charge.but !== 'reinitialisation') throw new Error('Jeton invalide')
  return charge
}