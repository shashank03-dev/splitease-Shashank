import { useEffect, useRef, useState } from 'react'
import { calculateGroupBalances } from '../utils/balanceUtils'
import { formatExpenseAmount } from '../utils/expenseUtils'
import DataState from './DataState'
import ExpenseForm from './ExpenseForm'
import ExpenseList from './ExpenseList'
import ExpenseSummary from './ExpenseSummary'
import MemberBalances from './MemberBalances'

export default function ExpenseManager({
  members,
  expenses,
  canAddExpense,
  isLoading,
  hasLoaded,
  loadError,
  isAdding,
  updatingId = null,
  deletingId,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
  onRetry,
  onOpenSettleUp,
}) {
  const [feedback, setFeedback] = useState(null)
  const [editingExpense, setEditingExpense] = useState(null)
  const formAnchorRef = useRef(null)
  const summary = calculateGroupBalances(members, expenses)
  const showExpenseLog = members.length > 0 || expenses.length > 0
  const showInitialLoading = isLoading && !hasLoaded
  const isUnavailable = Boolean(loadError) && !hasLoaded
  const isWorking =
    isAdding || Boolean(updatingId) || Boolean(deletingId)

  useEffect(() => {
    if (!feedback) {
      return undefined
    }

    const timer = window.setTimeout(() => setFeedback(null), 6000)

    return () => window.clearTimeout(timer)
  }, [feedback])

  async function handleAddExpense(input) {
    const result = await onAddExpense(input)

    if (result.ok) {
      setFeedback({
        tone: 'success',
        message: `“${result.expense.description}” was added to the ledger.`,
      })
    }

    return result
  }

  async function handleUpdateExpense(input) {
    if (!editingExpense) {
      return { ok: false, field: 'form', message: 'Nothing is being edited.' }
    }

    const result = await onUpdateExpense(editingExpense.id, input)

    if (result.ok) {
      setFeedback({
        tone: 'success',
        message: `“${result.expense.description}” was updated.`,
      })
      setEditingExpense(null)
    }

    return result
  }

  async function handleDeleteExpense(expense) {
    const result = await onDeleteExpense(expense.id)

    if (result.ok) {
      if (editingExpense?.id === expense.id) {
        setEditingExpense(null)
      }

      setFeedback({
        tone: 'success',
        message: `Deleted “${expense.description}” (${formatExpenseAmount(
          expense.amount,
        )}).`,
      })
    } else {
      setFeedback({
        tone: 'danger',
        message:
          result.message ||
          'Could not delete this expense. Check the API and try again.',
      })
    }

    return result
  }

  function handleEditExpense(expense) {
    setEditingExpense(expense)
    setFeedback(null)

    window.requestAnimationFrame(() => {
      formAnchorRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
    })
  }

  let statusLabel = canAddExpense ? 'Open' : 'Locked'
  if (showInitialLoading) statusLabel = 'Loading'
  else if (isUnavailable) statusLabel = 'Offline'
  else if (editingExpense) statusLabel = 'Editing'

  return (
    <section
      className="expense-card"
      id="expenses"
      aria-labelledby="expenses-heading"
      aria-busy={showInitialLoading || isWorking}
    >
      <div className="card-header">
        <div className="card-header__titles">
          <span className="card-header__step">Expense ledger</span>
          <h2 id="expenses-heading">Expenses</h2>
        </div>

        <div className="card-header__aside">
          <span
            className="card-stat"
            aria-live="polite"
            aria-atomic="true"
          >
            {hasLoaded ? expenses.length : '—'}
            <span> logged</span>
          </span>
          <span
            className={`pill${
              canAddExpense && !showInitialLoading && !isUnavailable
                ? ' pill--success'
                : ''
            }`}
          >
            {statusLabel}
          </span>
        </div>
      </div>

      <div ref={formAnchorRef}>
        <ExpenseForm
          key={editingExpense?.id ?? 'new'}
          members={members}
          canAddExpense={canAddExpense}
          isBusy={showInitialLoading || isUnavailable}
          isAdding={isAdding}
          updating={Boolean(updatingId)}
          expense={editingExpense}
          onAddExpense={handleAddExpense}
          onUpdateExpense={handleUpdateExpense}
          onCancelEdit={() => setEditingExpense(null)}
        />
      </div>

      <div className="card-divider" />

      {showInitialLoading ? (
        <DataState
          status="loading"
          title="Loading expenses…"
          message="Fetching this group’s expense log from the SplitEasy API."
        />
      ) : isUnavailable ? (
        <DataState
          status="error"
          title="Expenses could not be loaded."
          message={loadError}
          onRetry={onRetry}
        />
      ) : (
        <>
          <ExpenseSummary summary={summary} />

          {summary.canSplit ? (
            <>
              <div className="card-divider" />
              <MemberBalances
                balances={summary.balances}
                memberCount={summary.memberCount}
              />

              <div className="settle-up-cta">
                <div className="settle-up-cta__copy">
                  <p className="settle-up-cta__title">
                    Ready to close the loop?
                  </p>
                  <p className="settle-up-cta__note">
                    The SplitEasy API turns these balances into a short list of
                    payments.
                  </p>
                </div>
                <button
                  className="button button--ghost button--small"
                  type="button"
                  onClick={onOpenSettleUp}
                >
                  Open Settle Up
                </button>
              </div>
            </>
          ) : null}

          {showExpenseLog ? (
            <>
              <div className="card-divider" />
              <ExpenseList
                expenses={expenses}
                canAddExpense={canAddExpense}
                editingId={editingExpense?.id ?? null}
                updatingId={updatingId}
                deletingId={deletingId}
                onEditExpense={handleEditExpense}
                onDeleteExpense={handleDeleteExpense}
              />
            </>
          ) : null}

          <p
            className={`action-status${
              feedback?.tone === 'danger' ? ' action-status--danger' : ''
            }`}
            role={feedback?.tone === 'danger' ? 'alert' : 'status'}
            aria-live="polite"
          >
            {feedback?.message ?? ''}
          </p>
        </>
      )}
    </section>
  )
}
