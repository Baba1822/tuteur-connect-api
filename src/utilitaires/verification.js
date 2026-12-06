// Par défaut, seuls les répétiteurs vérifiés sont visibles et réservables.
// Mettre VERIFICATION_OBLIGATOIRE=false dans le .env désactive cette règle (utile en développement).
export const verificationObligatoire = () => process.env.VERIFICATION_OBLIGATOIRE !== 'false'

export const filtreVerifie = () => (verificationObligatoire() ? { statutVerification: 'VALIDE' } : {})