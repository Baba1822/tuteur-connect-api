import { randomBytes } from 'node:crypto'


const attendre = (ms) =>
  new Promise((resolve) => setTimeout(resolve, process.env.NODE_ENV === 'test' ? 0 : ms))

const reference = (prefixe) =>
  `${prefixe}-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`


export async function encaisser({ telephone }) {
  await attendre(600)
  const dernierChiffre = telephone.slice(-1)

  if (dernierChiffre === '0') {
    return { reussi: false, motif: 'Solde insuffisant sur le compte Mobile Money.' }
  }
  if (dernierChiffre === '9') {
    return { reussi: false, motif: "La transaction n'a pas été confirmée à temps. Réessaie." }
  }
  return { reussi: true, reference: reference('SIM-PAY') }
}

export async function rembourser() {
  await attendre(300)
  return { reussi: true, reference: reference('SIM-REF') }
}

export async function verser() {
  await attendre(500)
  return { reussi: true, reference: reference('SIM-OUT') }
}