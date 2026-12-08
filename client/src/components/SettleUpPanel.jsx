import { useId } from 'react'
import DataState from './DataState'
import ExpenseSummary from './ExpenseSummary'
import MemberBalances from './MemberBalances'
import Notice from './Notice'
import SettlementPlan from './SettlementPlan'

/**
 * API-backed Settle Up view.
 *
 * The totals, balances, and payment instructions come from
 * GET /api/groups/:id/settlements. The local expense summary is intentionally
 * not reused here, so the screen proves the server-side calculation is live.
 */
export default function SettleUpPanel({
  summary,
  isLoading,
  hasLoaded,
  loadError,
  onRetry,
  onBackToExpenses,
}) {
  const headingId = useId()
  const isInitialLoading = isLoading && !hasLoaded
  const hasSummary = Boolean(summary)
  const paymentCount = summary?.settlements.length ?? 0
  const isSettled = hasSummary && paymentCount === 0

  return (
    <section
      className="expense-card settle-up-card"
      id="settle-up"
      aria-labelledby={headingId}
      aria-busy={isLoading}
    >
      <div className="card-header">
        <div className="card-header__titles">
          <span className="card-header__step">Settle up</span>
          <h2 id={headingId}>Who pays whom</h2>
        </div>

        <div className="card-header__aside">
          {hasSummary ? (
            <span className="card-stat" aria-live="polite" aria-atomic="true">
              {paymentCount}
              <span> {paymentCount === 1 ? 'payment' : 'payments'}</span>
            </span>
          ) : null}
          <span
            className={`pill${isSettled ? ' pill--settled' : ''}`}
            aria-live="polite"
          >
            {isInitialLoading
              ? 'Loading'
              : isLoading
                ? 'Updating'
                : isSettled
                  ? 'All settled'
                  : 'Live'}
          </span>
        </div>
      </div>

      {isInitialLoading ? (
        <DataState
          status="loading"
          title="Calculating who pays whom…"
          message="Fetching the settlement plan from the SplitEasy API."
        />
      ) : loadError && !hasSummary ? (
        <DataState
          status="error"
          title="The settlement plan could not be loaded."
          message={loadError}
          onRetry={onRetry}
          isRetrying={isLoading}
        />
      ) : (
        <>
          {loadError ? (
            <Notice
              message={loadError}
              tone="danger"
              onRetry={onRetry}
              isRetrying={isLoading}
            />
          ) : null}

          {hasSummary ? (
            <>
              <ExpenseSummary summary={summary} />
              <div className="card-divider" />
              <MemberBalances
                balances={summary.balances}
                memberCount={summary.memberCount}
              />
              <div className="card-divider" />
              <SettlementPlan settlements={summary.settlements} />

              <p className="settle-up-note">
                Calculated by the SplitEasy API from{' '}
                {summary.expenseCount}{' '}
                {summary.expenseCount === 1 ? 'expense' : 'expenses'} and{' '}
                {summary.memberCount}{' '}
                {summary.memberCount === 1 ? 'member' : 'members'}. Refresh or
                change an expense to recalculate.
              </p>
            </>
          ) : null}

          {onBackToExpenses ? (
            <div className="settle-up-footer">
              <button
                className="button button--ghost button--small"
                type="button"
                onClick={onBackToExpenses}
              >
                Back to expenses
              </button>
            </div>
          ) : null}
        </>
      )}
    </section>
  )
}
