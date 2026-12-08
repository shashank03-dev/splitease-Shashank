import { useCallback, useEffect, useRef, useState } from 'react'
import { getApiErrorMessage } from '../services/apiError'
import { fetchGroupSettlements } from '../services/settlementsApi'

/**
 * Owns the server-calculated settlement summary for one group.
 *
 * `version` is bumped by the expense hook after every successful write. That
 * makes the settlement screen refetch from the API whenever an expense is
 * added, edited, or deleted, instead of trusting stale client-side arithmetic.
 */
export function useGroupSettlements(groupId, version = 0) {
  const [summary, setSummary] = useState(null)
  const [isLoading, setIsLoading] = useState(Boolean(groupId))
  const [hasLoaded, setHasLoaded] = useState(false)
  const [loadError, setLoadError] = useState('')
  const latestRequestId = useRef(0)

  useEffect(() => {
    if (!groupId) {
      return undefined
    }

    const controller = new AbortController()
    const requestId = latestRequestId.current + 1
    latestRequestId.current = requestId

    fetchGroupSettlements(groupId, { signal: controller.signal })
      .then((nextSummary) => {
        if (requestId !== latestRequestId.current) {
          return
        }

        setSummary(nextSummary)
        setHasLoaded(true)
        setLoadError('')
      })
      .catch((loadFailure) => {
        if (
          loadFailure?.name === 'AbortError' ||
          requestId !== latestRequestId.current
        ) {
          return
        }

        setLoadError(
          getApiErrorMessage(
            loadFailure,
            'Could not load the settlement plan from the SplitEasy API.',
          ),
        )
      })
      .finally(() => {
        if (
          requestId === latestRequestId.current &&
          !controller.signal.aborted
        ) {
          setIsLoading(false)
        }
      })

    return () => controller.abort()
  }, [groupId, version])

  const retry = useCallback(async () => {
    if (!groupId) {
      return { ok: false }
    }

    const requestId = latestRequestId.current + 1
    latestRequestId.current = requestId
    setIsLoading(true)
    setLoadError('')

    try {
      const nextSummary = await fetchGroupSettlements(groupId)

      if (requestId === latestRequestId.current) {
        setSummary(nextSummary)
        setHasLoaded(true)
      }

      return { ok: true }
    } catch (retryError) {
      const message = getApiErrorMessage(
        retryError,
        'Could not load the settlement plan from the SplitEasy API.',
      )

      if (requestId === latestRequestId.current) {
        setLoadError(message)
      }

      return { ok: false, message }
    } finally {
      if (requestId === latestRequestId.current) {
        setIsLoading(false)
      }
    }
  }, [groupId])

  return {
    summary,
    isLoading,
    hasLoaded,
    loadError,
    retry,
  }
}
