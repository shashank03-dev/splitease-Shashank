/**
 * Typed error shared by the API client and the data mappers.
 *
 * Keeping this class in its own module means pure utilities can be tested in
 * Node without importing browser-only token or fetch code.
 */

/** Field names returned by the API mapped to the names used by the forms. */
const API_FIELD_ALIASES = Object.freeze({
  paidBy: 'payerId',
})

export class ApiError extends Error {
  constructor(message, { status = 0, details = [], kind = 'http' } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = Array.isArray(details) ? details : []
    this.kind = kind
  }
}

export function getApiErrorMessage(error, fallbackMessage) {
  if (error?.name === 'AbortError') {
    return ''
  }

  if (error instanceof ApiError) {
    const firstFieldError = error.details[0]?.message

    return firstFieldError || error.message || fallbackMessage
  }

  if (error instanceof Error && error.message) {
    return error.message
  }

  return fallbackMessage
}

export function getApiErrorField(error) {
  const field = error?.details?.[0]?.field

  if (!field) {
    return ''
  }

  return API_FIELD_ALIASES[field] ?? field
}
