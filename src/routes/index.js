import { Router } from 'express'
import authRoutes from './authRoutes.js'
import repetiteursRoutes from './repetiteursRoutes.js'
import utilisateursRoutes from './utilisateursRoutes.js'
import referentielRoutes from './referentielRoutes.js'
import adminRoutes from './adminRoutes.js'
import reservationsRoutes from './reservationsRoutes.js'
import avisRoutes from './avisRoutes.js'
import paiementsRoutes from './paiementsRoutes.js'
import notificationsRoutes from './notificationsRoutes.js'
import messagesRoutes from './messagesRoutes.js'
import litigesRoutes from './litigesRoutes.js'

const routeur = Router()

routeur.use('/auth', authRoutes)
routeur.use('/repetiteurs', repetiteursRoutes)
routeur.use('/utilisateurs', utilisateursRoutes)
routeur.use('/referentiel', referentielRoutes)
routeur.use('/admin', adminRoutes)
routeur.use('/reservations', reservationsRoutes)
routeur.use('/avis', avisRoutes)
routeur.use('/paiements', paiementsRoutes)
routeur.use('/notifications', notificationsRoutes)
routeur.use('/messages', messagesRoutes)
routeur.use('/litiges', litigesRoutes)

export default routeur