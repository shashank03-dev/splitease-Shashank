/**
 * The access token is the only authentication state kept in the browser.
 * It is stored in localStorage so a refresh can restore the session through
 * GET /api/auth/me. Logout removes it immediately.
 */
const TOKEN_STORAGE_KEY = 'splitease.auth.token'

function getStorage() {
  try {
    return globalThis.localStorage ?? null
  } catch {
    // Storage can be disabled by browser privacy settings. The app still works
    // for the current tab, but the session cannot survive a refresh.
    return null
  }
}

export function getStoredToken() {
  const storage = getStorage()

  if (!storage) {
    return ''
  }

  try {
    return storage.getItem(TOKEN_STORAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

export function setStoredToken(token) {
  const storage = getStorage()

  if (!storage) {
    return
  }

  try {
    storage.setItem(TOKEN_STORAGE_KEY, token)
  } catch {
    // A full quota or disabled storage is not fatal for the current session.
  }
}

export function clearStoredToken() {
  const storage = getStorage()

  if (!storage) {
    return
  }

  try {
    storage.removeItem(TOKEN_STORAGE_KEY)
  } catch {
    // Nothing else can be done if storage refuses the removal.
  }
}
