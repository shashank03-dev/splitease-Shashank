import User, {
  EMAIL_PATTERN,
  MAX_EMAIL_LENGTH,
  MAX_NAME_LENGTH,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
} from '../models/user.model.js'
import { ApiError } from '../utils/apiError.js'
import { signAccessToken } from '../utils/jwt.js'

function normalizeName(value) {
  return value.normalize('NFC').trim().replace(/\s+/g, ' ')
}

function normalizeEmail(value) {
  return value.normalize('NFC').trim().toLowerCase()
}

function duplicateEmailError() {
  return new ApiError(409, 'An account with this email already exists.', [
    {
      field: 'email',
      message: 'An account with this email already exists.',
    },
  ])
}

/**
 * Validate the registration body and return every problem at once so the
 * client can show field-level messages.
 */
function validateRegistrationBody(body) {
  const input = body && typeof body === 'object' ? body : {}
  const errors = []

  let name
  let email
  let password

  if (typeof input.name !== 'string' || input.name.trim() === '') {
    errors.push({ field: 'name', message: 'Name is required.' })
  } else {
    name = normalizeName(input.name)

    if (name.length > MAX_NAME_LENGTH) {
      errors.push({
        field: 'name',
        message: `Name must be at most ${MAX_NAME_LENGTH} characters.`,
      })
    }
  }

  if (typeof input.email !== 'string' || input.email.trim() === '') {
    errors.push({ field: 'email', message: 'Email is required.' })
  } else {
    email = normalizeEmail(input.email)

    if (email.length > MAX_EMAIL_LENGTH) {
      errors.push({
        field: 'email',
        message: `Email must be at most ${MAX_EMAIL_LENGTH} characters.`,
      })
    } else if (!EMAIL_PATTERN.test(email)) {
      errors.push({
        field: 'email',
        message: 'Email must be a valid email address.',
      })
    }
  }

  if (typeof input.password !== 'string' || input.password === '') {
    errors.push({ field: 'password', message: 'Password is required.' })
  } else if (input.password.length < MIN_PASSWORD_LENGTH) {
    errors.push({
      field: 'password',
      message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
    })
  } else if (input.password.length > MAX_PASSWORD_LENGTH) {
    errors.push({
      field: 'password',
      message: `Password must be at most ${MAX_PASSWORD_LENGTH} characters.`,
    })
  } else {
    // Passwords are intentionally not trimmed: spaces are valid characters.
    password = input.password
  }

  return {
    errors,
    values: { name, email, password },
  }
}

/**
 * Login validates only presence and shape. Password policy is not re-applied
 * here, and failures always use one generic message so an attacker cannot tell
 * whether the email exists.
 */
function validateLoginBody(body) {
  const input = body && typeof body === 'object' ? body : {}
  const errors = []

  let email
  let password

  if (typeof input.email !== 'string' || input.email.trim() === '') {
    errors.push({ field: 'email', message: 'Email is required.' })
  } else {
    email = normalizeEmail(input.email)

    if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
      errors.push({
        field: 'email',
        message: 'Email must be a valid email address.',
      })
    }
  }

  if (typeof input.password !== 'string' || input.password === '') {
    errors.push({ field: 'password', message: 'Password is required.' })
  } else {
    password = input.password
  }

  return {
    errors,
    values: { email, password },
  }
}

/**
 * POST /api/auth/register
 * Creates an account, hashes the password in the User model hook, then returns
 * a seven-day access token and the safe user shape.
 */
export async function register(req, res) {
  const { errors, values } = validateRegistrationBody(req.body)

  if (errors.length > 0) {
    throw new ApiError(400, 'Validation failed.', errors)
  }

  const existingUser = await User.exists({ email: values.email })

  if (existingUser) {
    throw duplicateEmailError()
  }

  let user

  try {
    user = await User.create(values)
  } catch (error) {
    // Covers two simultaneous registrations that both pass the check above.
    if (error?.code === 11000) {
      throw duplicateEmailError()
    }

    throw error
  }

  const token = signAccessToken(user)

  res.status(201).json({
    success: true,
    message: 'Account created.',
    data: {
      token,
      user: user.toSafeObject(),
    },
  })
}

/**
 * POST /api/auth/login
 * Verifies the password with bcrypt.compare and returns a fresh access token.
 */
export async function login(req, res) {
  const { errors, values } = validateLoginBody(req.body)

  if (errors.length > 0) {
    throw new ApiError(400, 'Validation failed.', errors)
  }

  const user = await User.findOne({ email: values.email }).select('+password')

  if (
    !user ||
    typeof user.password !== 'string' ||
    !(await user.verifyPassword(values.password))
  ) {
    throw new ApiError(401, 'Invalid email or password.')
  }

  const token = signAccessToken(user)

  res.status(200).json({
    success: true,
    message: 'Login successful.',
    data: {
      token,
      user: user.toSafeObject(),
    },
  })
}

/**
 * GET /api/auth/me
 * Reaches this controller only after the authentication middleware has
 * verified the JWT and loaded the user from MongoDB.
 */
export async function getMe(req, res) {
  res.status(200).json({
    success: true,
    data: {
      user: req.user.toSafeObject(),
    },
  })
}
