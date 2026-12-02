import { useCallback, useEffect, useRef, useState } from 'react'
import { getApiErrorMessage } from '../services/apiError'
import { createGroup, deleteGroup, fetchGroups } from '../services/groupsApi'

/**
 * Loads the authenticated user's groups. The list is scoped on the server by
 * the JWT owner id; this hook never sends an owner value from the browser.
 *
 * The hook is mounted only after authentication, so there is no signed-out
 * reset state to synchronise.
 */
export function useGroups() {
  const [groups, setGroups] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const latestRequestId = useRef(0)

  const loadGroups = useCallback(async () => {
    const requestId = latestRequestId.current + 1
    latestRequestId.current = requestId
    setIsLoading(true)
    setLoadError('')

    try {
      const nextGroups = await fetchGroups()

      if (requestId === latestRequestId.current) {
        setGroups(nextGroups)
        setHasLoaded(true)
      }

      return { ok: true }
    } catch (loadFailure) {
      const message = getApiErrorMessage(
        loadFailure,
        'Could not load your groups from the SplitEasy API.',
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
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const requestId = latestRequestId.current + 1
    latestRequestId.current = requestId

    fetchGroups({ signal: controller.signal })
      .then((nextGroups) => {
        if (requestId !== latestRequestId.current) {
          return
        }

        setGroups(nextGroups)
        setHasLoaded(true)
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
            'Could not load your groups from the SplitEasy API.',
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
  }, [])

  const addGroup = useCallback(async (values) => {
    setIsCreating(true)

    try {
      const createdGroup = await createGroup(values)

      setGroups((currentGroups) => [
        createdGroup,
        ...currentGroups.filter((group) => group.id !== createdGroup.id),
      ])
      setHasLoaded(true)

      return { ok: true, group: createdGroup }
    } catch (createError) {
      return {
        ok: false,
        field: createError?.details?.[0]?.field || 'form',
        message: getApiErrorMessage(
          createError,
          'Could not create this group. Please try again.',
        ),
      }
    } finally {
      setIsCreating(false)
    }
  }, [])

  const removeGroup = useCallback(async (groupId) => {
    setDeletingId(groupId)

    try {
      await deleteGroup(groupId)
      setGroups((currentGroups) =>
        currentGroups.filter((group) => group.id !== groupId),
      )

      return { ok: true }
    } catch (deleteError) {
      return {
        ok: false,
        message: getApiErrorMessage(
          deleteError,
          'Could not delete this group. Please try again.',
        ),
      }
    } finally {
      setDeletingId(null)
    }
  }, [])

  const retry = useCallback(() => loadGroups(), [loadGroups])

  return {
    groups,
    isLoading,
    hasLoaded,
    loadError,
    isCreating,
    deletingId,
    addGroup,
    removeGroup,
    retry,
  }
}
