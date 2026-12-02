import { mapUser } from '../utils/apiMappers'
import { apiRequest } from './apiClient'

/**
 * Authentication calls never attach an existing token. Register and login
 * return a fresh token plus the safe user shape; /me proves that a stored
 * token is still valid after a browser refresh.
 */
export async function registerAccount({ name, email, password }) {
  const payload = await apiRequest('/auth/register', {
    method: 'POST',
    body: { name, email, password },
    auth: false,
  })

  return {
    token: payload.data?.token,
    user: mapUser(payload.data?.user),
  }
}

export async function loginAccount({ email, password }) {
  const payload = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email, password },
    auth: false,
  })

  return {
    token: payload.data?.token,
    user: mapUser(payload.data?.user),
  }
}

export async function fetchCurrentUser({ signal } = {}) {
  const payload = await apiRequest('/auth/me', { signal })

  return mapUser(payload.data?.user)
}
