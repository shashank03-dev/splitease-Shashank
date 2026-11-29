import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'

const JWT_EXPIRES_IN = '7d'
const JWT_ISSUER = 'splitease-api'
const JWT_ALGORITHM = 'HS256'

/**
 * Create a short, signed access token. Only the user id goes into the payload;
 * names and emails are personal data and are fetched fresh from MongoDB by the
 * authentication middleware instead.
 */
export function signAccessToken(user) {
  return jwt.sign({}, env.jwtSecret, {
    subject: user._id.toString(),
    expiresIn: JWT_EXPIRES_IN,
    algorithm: JWT_ALGORITHM,
    issuer: JWT_ISSUER,
  })
}

/**
 * Verify signature, expiry, issuer and algorithm. Throws a jsonwebtoken error
 * on failure; the middleware translates those into safe 401 responses.
 */
export function verifyAccessToken(token) {
  return jwt.verify(token, env.jwtSecret, {
    algorithms: [JWT_ALGORITHM],
    issuer: JWT_ISSUER,
  })
}

export { JWT_EXPIRES_IN, JWT_ISSUER }
