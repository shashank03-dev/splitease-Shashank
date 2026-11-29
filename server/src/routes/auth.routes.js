import { Router } from 'express'
import { getMe, login, register } from '../controllers/auth.controller.js'
import { authenticate } from '../middleware/auth.middleware.js'

const router = Router()

router.post('/register', register)
router.post('/login', login)

// The guard runs before the controller, so getMe can trust req.user.
router.get('/me', authenticate, getMe)

export default router
