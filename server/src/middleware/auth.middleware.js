import User from '../models/user.model.js'
import { isObjectId } from '../utils/objectId.js'
import { verifyAccessToken } from '../utils/jwt.js'

function sendUnauthorized(res, message) {
  res.set('WWW-Authenticate', 'Bearer')
  return res.status(401).json({
    success: false,
    message,
  })
}

/**
 * Reusable authentication guard for every protected route.
 *
 * The user identity comes only from a verified JWT subject. A user id in the
 * URL, body or query string is never trusted. On success `req.user` is a
 * Mongoose user document with the password field excluded.
 */
export async function authenticate(req, res, next) {
  const header = req.get('authorization')

  if (!header) {
    return sendUnauthorized(res, 'Authentication required.')
  }

  const match = /^Bearer\s+(\S+)$/i.exec(header.trim())

  if (!match) {
    return sendUnauthorized(
      res,
      'Authentication required. Use the Authorization: Bearer <token> header.',
    )
  }

  let payload

  try {
    payload = verifyAccessToken(match[1])
  } catch (error) {
    if (error?.name === 'TokenExpiredError') {
      return sendUnauthorized(
        res,
        'Your session has expired. Please log in again.',
      )
    }

    // Signature, algorithm, issuer and malformed-token failures all land here.
    // The raw library message is never sent to the client.
    return sendUnauthorized(res, 'Invalid authentication token.')
  }

  if (
    typeof payload !== 'object' ||
    payload === null ||
    !isObjectId(payload.sub)
  ) {
    return sendUnauthorized(res, 'Invalid authentication token.')
  }

  const user = await User.findById(payload.sub).select('-password')

  if (!user) {
    return sendUnauthorized(
      res,
      'The account for this token no longer exists.',
    )
  }

  req.user = user
  next()
}
