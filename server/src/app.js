import cors from 'cors'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import { env } from './config/env.js'
import { ensureDatabase } from './middleware/ensureDatabase.js'
import { errorHandler } from './middleware/errorHandler.js'
import { notFound } from './middleware/notFound.js'
import authRoutes from './routes/auth.routes.js'
import groupRoutes from './routes/group.routes.js'
import healthRoutes from './routes/health.routes.js'

const app = express()

// Do not advertise the framework in response headers.
app.disable('x-powered-by')

// Vercel terminates TLS in front of the serverless function. Trust exactly one
// proxy hop so rate limiting sees the client address, not the platform proxy.
if (env.nodeEnv === 'production') {
  app.set('trust proxy', 1)
}

// JSON responses can contain private account and expense data. Never allow a
// browser, proxy, or CDN to cache them.
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  res.set('X-Content-Type-Options', 'nosniff')
  res.set('X-Frame-Options', 'DENY')
  res.set('Referrer-Policy', 'no-referrer')
  next()
})

const corsOptions = {
  origin(origin, callback) {
    // Requests from curl, Postman or server-to-server calls have no Origin.
    if (!origin || env.clientOrigins.includes(origin)) {
      callback(null, true)
      return
    }

    const error = new Error(`Origin ${origin} is not allowed by CORS.`)
    error.status = 403
    callback(error)
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  // Browsers cache a successful preflight for this long, so repeat requests
  // to the same endpoint skip the extra OPTIONS round trip.
  maxAge: 86_400,
}

// Authentication is the most valuable endpoint to brute-force. This in-memory
// limiter protects each warm serverless instance; it is deliberately not
// presented as a replacement for a distributed production rate limiter.
const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please wait and try again.',
  },
})

// Order matters: CORS and body parsing run before any route, and the database
// check runs before any handler that reads or writes data.
app.use(cors(corsOptions))
app.use(express.json({ limit: '10kb' }))
app.use(ensureDatabase)

app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'SplitEasy API',
    health: '/api/health',
    auth: '/api/auth',
    groups: '/api/groups',
  })
})

app.use('/api/health', healthRoutes)
app.use('/api/auth', authRateLimiter, authRoutes)
app.use('/api/groups', groupRoutes)

// Unknown routes and thrown errors are handled in one place.
app.use(notFound)
app.use(errorHandler)

export default app
