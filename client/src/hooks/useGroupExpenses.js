import { useCallback, useEffect, useRef, useState } from 'react'
import { getApiErrorField, getApiErrorMessage } from '../services/apiError'
import {
  createGroupExpense,
  deleteGroupExpense,
  fetchGroupExpenses,
  updateGroupExpense,
} from '../services/groupExpensesApi'
import { validateExpense } from '../utils/expenseUtils'

function sortNewestFirst(expenses) {
  return [...expenses].sort((left, right) => {
    const leftDate = new Date(left.date ?? left.createdAt ?? 0).getTime()
    const rightDate = new Date(right.date ?? right.createdAt ?? 0).getTime()

    return rightDate - leftDate
  })
}

/**
 * Owns the expense collection for exactly one selected group. GroupPage is
 * keyed by group id, so a different group mounts a fresh hook rather than
 * reusing another group's state.
 */
export function useGroupExpenses(groupId, members = []) {
  const [expenses, setExpenses] = useState([])
  const [isLoading, setIsLoading] = useState(Boolean(groupId))
  const [hasLoaded, setHasLoaded] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [isAdding, setIsAdding] = useState(false)
  const [updatingId, setUpdatingId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [dataVersion, setDataVersion] = useState(0)
  const latestRequestId = useRef(0)

  useEffect(() => {
    if (!groupId) {
      return undefined
    }

    const controller = new AbortController()
    const requestId = latestRequestId.current + 1
    latestRequestId.current = requestId

    fetchGroupExpenses(groupId, { signal: controller.signal })
      .then((nextExpenses) => {
        if (requestId !== latestRequestId.current) {
          return
        }

        setExpenses(sortNewestFirst(nextExpenses))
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
            'Could not load this group’s expenses from the SplitEasy API.',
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
  }, [groupId])

  const addExpense = useCallback(
    async (input) => {
      if (!groupId) {
        return {
          ok: false,
          field: 'form',
          message: 'Choose a group before adding an expense.',
        }
      }

      const validation = validateExpense(input, members)

      if (!validation.ok) {
        return validation
      }

      setIsAdding(true)

      try {
        const createdExpense = await createGroupExpense(groupId, {
          description: validation.expense.description,
          amount: validation.expense.amount,
          paidBy: validation.expense.payerId,
        })

        setExpenses((currentExpenses) =>
          sortNewestFirst([
            createdExpense,
            ...currentExpenses.filter(
              (expense) => expense.id !== createdExpense.id,
            ),
          ]),
        )
        setHasLoaded(true)
        setLoadError('')
        setDataVersion((currentVersion) => currentVersion + 1)

        return { ok: true, expense: createdExpense }
      } catch (createError) {
        return {
          ok: false,
          field: getApiErrorField(createError) || 'form',
          message: getApiErrorMessage(
            createError,
            'Could not add this expense. Please try again.',
          ),
        }
      } finally {
        setIsAdding(false)
      }
    },
    [groupId, members],
  )

  const editExpense = useCallback(
    async (expenseId, input) => {
      if (!groupId) {
        return {
          ok: false,
          field: 'form',
          message: 'Choose a group before editing an expense.',
        }
      }

      const validation = validateExpense(input, members)

      if (!validation.ok) {
        return validation
      }

      setUpdatingId(expenseId)

      try {
        const updatedExpense = await updateGroupExpense(groupId, expenseId, {
          description: validation.expense.description,
          amount: validation.expense.amount,
          paidBy: validation.expense.payerId,
        })

        setExpenses((currentExpenses) =>
          sortNewestFirst(
            currentExpenses.map((expense) =>
              expense.id === updatedExpense.id ? updatedExpense : expense,
            ),
          ),
        )
        setDataVersion((currentVersion) => currentVersion + 1)
        setLoadError('')

        return { ok: true, expense: updatedExpense }
      } catch (updateError) {
        return {
          ok: false,
          field: getApiErrorField(updateError) || 'form',
          message: getApiErrorMessage(
            updateError,
            'Could not update this expense. Please try again.',
          ),
        }
      } finally {
        setUpdatingId(null)
      }
    },
    [groupId, members],
  )

  const removeExpense = useCallback(
    async (expenseId) => {
      if (!groupId) {
        return { ok: false, message: 'Choose a group first.' }
      }

      setDeletingId(expenseId)

      try {
        await deleteGroupExpense(groupId, expenseId)
        setExpenses((currentExpenses) =>
          currentExpenses.filter((expense) => expense.id !== expenseId),
        )
        setDataVersion((currentVersion) => currentVersion + 1)
        setLoadError('')

        return { ok: true }
      } catch (deleteError) {
        return {
          ok: false,
          message: getApiErrorMessage(
            deleteError,
            'Could not delete this expense. Please try again.',
          ),
        }
      } finally {
        setDeletingId(null)
      }
    },
    [groupId],
  )

  const retry = useCallback(async () => {
    if (!groupId) {
      return { ok: false }
    }

    const requestId = latestRequestId.current + 1
    latestRequestId.current = requestId
    setIsLoading(true)
    setLoadError('')

    try {
      const nextExpenses = await fetchGroupExpenses(groupId)

      if (requestId === latestRequestId.current) {
        setExpenses(sortNewestFirst(nextExpenses))
        setHasLoaded(true)
        setDataVersion((currentVersion) => currentVersion + 1)
      }

      return { ok: true }
    } catch (retryError) {
      const message = getApiErrorMessage(
        retryError,
        'Could not load this group’s expenses from the SplitEasy API.',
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
    expenses,
    isLoading,
    hasLoaded,
    loadError,
    isAdding,
    updatingId,
    deletingId,
    dataVersion,
    addExpense,
    editExpense,
    removeExpense,
    retry,
  }
}
