import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchCurrentUser, loginAccount, registerAccount } from '../services/authApi'
import { getApiErrorMessage } from '../services/apiError'
import { UNAUTHORIZED_EVENT } from '../services/apiClient'
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from '../services/authToken'
import { validateLoginForm, validateRegisterForm } from '../utils/authUtils'

/**
 * Owns the browser session.
 *
 * On mount the stored token is verified with GET /api/auth/me. Any 401 from any
 * request clears the token and moves the app back to the unauthenticated state.
 */
export function useAuth() {
  const [status, setStatus] = useState('restoring')
  const [user, setUser] = useState(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const isMountedRef = useRef(true)

  useEffect(() => {
    isMountedRef.current = true

    const controller = new AbortController()

    function handleUnauthorized(event) {
      clearStoredToken()
      setUser(null)
      setStatus('anonymous')
      setNotice(
        event?.detail?.message ||
          'Your session has expired. Please log in again.',
      )
    }

    globalThis.addEventListener?.(UNAUTHORIZED_EVENT, handleUnauthorized)

    async function restoreSession() {
      if (!getStoredToken()) {
        setStatus('anonymous')
        return
      }

      try {
        const restoredUser = await fetchCurrentUser({
          signal: controller.signal,
        })

        if (controller.signal.aborted) {
          return
        }

        setUser(restoredUser)
        setStatus('authenticated')
      } catch (restoreError) {
        if (
          restoreError?.name === 'AbortError' ||
          controller.signal.aborted
        ) {
          return
        }

        clearStoredToken()
        setUser(null)
        setStatus('anonymous')

        if (restoreError?.status !== 401) {
          setNotice(
            getApiErrorMessage(
              restoreError,
              'Could not restore your session. Please log in again.',
            ),
          )
        }
      }
    }

    restoreSession()

    return () => {
      isMountedRef.current = false
      controller.abort()
      globalThis.removeEventListener?.(UNAUTHORIZED_EVENT, handleUnauthorized)
    }
  }, [])

  const login = useCallback(async (input) => {
    const validation = validateLoginForm(input)

    if (!validation.ok) {
      setError(validation.message)
      return { ...validation, message: validation.message }
    }

    setIsSubmitting(true)
    setError('')
    setNotice('')

    try {
      const session = await loginAccount(validation.values)

      if (typeof session.token !== 'string' || !session.token) {
        throw new Error('The API did not return an access token.')
      }

      setStoredToken(session.token)

      if (isMountedRef.current) {
        setUser(session.user)
        setStatus('authenticated')
      }

      return { ok: true }
    } catch (loginError) {
      const message = getApiErrorMessage(
        loginError,
        'Could not log in. Please try again.',
      )

      if (isMountedRef.current) {
        setError(message)
      }

      return {
        ok: false,
        field: loginError?.details?.[0]?.field,
        message,
        status: loginError?.status,
      }
    } finally {
      if (isMountedRef.current) {
        setIsSubmitting(false)
      }
    }
  }, [])

  const register = useCallback(async (input) => {
    const validation = validateRegisterForm(input)

    if (!validation.ok) {
      setError(validation.message)
      return { ...validation, message: validation.message }
    }

    setIsSubmitting(true)
    setError('')
    setNotice('')

    try {
      const session = await registerAccount(validation.values)

      if (typeof session.token !== 'string' || !session.token) {
        throw new Error('The API did not return an access token.')
      }

      setStoredToken(session.token)

      if (isMountedRef.current) {
        setUser(session.user)
        setStatus('authenticated')
      }

      return { ok: true }
    } catch (registerError) {
      const message = getApiErrorMessage(
        registerError,
        'Could not create your account. Please try again.',
      )

      if (isMountedRef.current) {
        setError(message)
      }

      return {
        ok: false,
        field: registerError?.details?.[0]?.field,
        message,
        status: registerError?.status,
      }
    } finally {
      if (isMountedRef.current) {
        setIsSubmitting(false)
      }
    }
  }, [])

  const logout = useCallback(() => {
    clearStoredToken()
    setUser(null)
    setStatus('anonymous')
    setError('')
    setNotice('You have been logged out.')
  }, [])

  const clearFeedback = useCallback(() => {
    setError('')
    setNotice('')
  }, [])

  return {
    status,
    user,
    isAuthenticated: status === 'authenticated',
    isSubmitting,
    error,
    notice,
    login,
    register,
    logout,
    clearFeedback,
  }
}
