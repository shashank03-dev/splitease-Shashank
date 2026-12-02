export const MIN_PASSWORD_LENGTH = 8
export const MAX_PASSWORD_LENGTH = 72
export const MAX_ACCOUNT_NAME_LENGTH = 80

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_EMAIL_LENGTH = 254

export function normalizeEmail(rawEmail = '') {
  return String(rawEmail ?? '')
    .trim()
    .toLowerCase()
}

export function normalizeAccountName(rawName = '') {
  return String(rawName ?? '')
    .trim()
    .replace(/\s+/g, ' ')
}

function validateEmail(rawEmail) {
  const email = normalizeEmail(rawEmail)

  if (!email) {
    return { field: 'email', message: 'Email is required.' }
  }

  if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
    return { field: 'email', message: 'Email must be a valid email address.' }
  }

  return null
}

/**
 * Login validation is intentionally lighter than registration: it only checks
 * presence and email shape so an old account is never locked out by a newer
 * password policy.
 */
export function validateLoginForm({ email: rawEmail, password } = {}) {
  const emailError = validateEmail(rawEmail)

  if (emailError) {
    return { ok: false, ...emailError }
  }

  if (typeof password !== 'string' || password === '') {
    return { ok: false, field: 'password', message: 'Password is required.' }
  }

  return {
    ok: true,
    values: { email: normalizeEmail(rawEmail), password },
  }
}

export function validateRegisterForm({
  name: rawName,
  email: rawEmail,
  password,
  confirmPassword,
} = {}) {
  const name = normalizeAccountName(rawName)

  if (!name) {
    return { ok: false, field: 'name', message: 'Name is required.' }
  }

  if (name.length > MAX_ACCOUNT_NAME_LENGTH) {
    return {
      ok: false,
      field: 'name',
      message: `Name must be at most ${MAX_ACCOUNT_NAME_LENGTH} characters.`,
    }
  }

  const emailError = validateEmail(rawEmail)

  if (emailError) {
    return { ok: false, ...emailError }
  }

  if (typeof password !== 'string' || password === '') {
    return { ok: false, field: 'password', message: 'Password is required.' }
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      field: 'password',
      message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
    }
  }

  if (password.length > MAX_PASSWORD_LENGTH) {
    return {
      ok: false,
      field: 'password',
      message: `Password must be at most ${MAX_PASSWORD_LENGTH} characters.`,
    }
  }

  if (password !== confirmPassword) {
    return {
      ok: false,
      field: 'confirmPassword',
      message: 'Passwords do not match.',
    }
  }

  return {
    ok: true,
    values: {
      name,
      email: normalizeEmail(rawEmail),
      password,
    },
  }
}
