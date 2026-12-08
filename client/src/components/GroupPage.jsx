import { useState } from 'react'
import { useGroupExpenses } from '../hooks/useGroupExpenses'
import { useGroupSettlements } from '../hooks/useGroupSettlements'
import { formatExpenseDate } from '../utils/dateUtils'
import {
  getInitials,
  MAX_GROUP_SIZE,
  MIN_GROUP_SIZE,
} from '../utils/memberUtils'
import ExpenseManager from './ExpenseManager'
import Notice from './Notice'
import SettleUpPanel from './SettleUpPanel'
import { ArrowLeftIcon, TrashIcon, UsersIcon } from './ui/Icons'

const GROUP_VIEWS = Object.freeze({
  EXPENSES: 'expenses',
  SETTLE_UP: 'settle-up',
})

export default function GroupPage({ group, onBack, onDeleteGroup }) {
  const {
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
  } = useGroupExpenses(group.id, group.members)
  const {
    summary: settlementSummary,
    isLoading: isSettlementsLoading,
    hasLoaded: hasLoadedSettlements,
    loadError: settlementsLoadError,
    retry: retrySettlements,
  } = useGroupSettlements(group.id, dataVersion)
  const [activeView, setActiveView] = useState(GROUP_VIEWS.EXPENSES)
  const [feedback, setFeedback] = useState(null)
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const [isDeletingGroup, setIsDeletingGroup] = useState(false)

  async function handleDeleteGroup() {
    setIsDeletingGroup(true)

    try {
      const result = await onDeleteGroup(group)

      if (!result.ok) {
        setFeedback({
          tone: 'danger',
          message: result.message || 'Could not delete this group.',
        })
        setIsConfirmingDelete(false)
      }
    } finally {
      setIsDeletingGroup(false)
    }
  }

  return (
    <main className="container group-page" id="main-content">
      <button className="back-link" type="button" onClick={onBack}>
        <ArrowLeftIcon size={16} />
        All groups
      </button>

      <section className="group-hero" aria-labelledby="group-title">
        <div className="group-hero__copy">
          <p className="eyebrow">
            Group · {formatExpenseDate(group.createdAt) || 'New'}
          </p>
          <h1 id="group-title">{group.name}</h1>

          <div className="member-chips" aria-label="Group members">
            {group.members.map((member) => (
              <span className="member-chip" key={member.id}>
                <span className="avatar avatar--small" aria-hidden="true">
                  {getInitials(member.name)}
                </span>
                {member.name}
              </span>
            ))}
          </div>
        </div>

        <div className="group-hero__side">
          {isConfirmingDelete ? (
            <div className="group-delete-card" role="alert">
              <p>
                Delete <strong>{group.name}</strong>? Every expense in this
                group is removed too. This cannot be undone.
              </p>
              <div className="group-delete-card__actions">
                <button
                  className="button button--danger button--small"
                  type="button"
                  onClick={handleDeleteGroup}
                  disabled={isDeletingGroup}
                >
                  {isDeletingGroup ? 'Deleting…' : 'Delete group'}
                </button>
                <button
                  className="button button--ghost button--small"
                  type="button"
                  onClick={() => setIsConfirmingDelete(false)}
                  disabled={isDeletingGroup}
                >
                  Keep group
                </button>
              </div>
            </div>
          ) : (
            <button
              className="button button--ghost button--danger-text"
              type="button"
              onClick={() => setIsConfirmingDelete(true)}
            >
              <TrashIcon size={15} />
              Delete group
            </button>
          )}
        </div>
      </section>

      {feedback ? (
        <Notice
          message={feedback.message}
          tone={feedback.tone}
          onDismiss={() => setFeedback(null)}
        />
      ) : null}

      <div className="group-tabs" aria-label="Group views">
        <button
          className={`group-tab${
            activeView === GROUP_VIEWS.EXPENSES ? ' is-active' : ''
          }`}
          type="button"
          aria-pressed={activeView === GROUP_VIEWS.EXPENSES}
          onClick={() => setActiveView(GROUP_VIEWS.EXPENSES)}
        >
          Expenses
        </button>
        <button
          className={`group-tab${
            activeView === GROUP_VIEWS.SETTLE_UP ? ' is-active' : ''
          }`}
          type="button"
          aria-pressed={activeView === GROUP_VIEWS.SETTLE_UP}
          onClick={() => setActiveView(GROUP_VIEWS.SETTLE_UP)}
        >
          Settle Up
          {hasLoadedSettlements && settlementSummary ? (
            <span className="group-tab__count">
              {settlementSummary.settlements.length}
            </span>
          ) : null}
        </button>
      </div>

      <div className="group-page__grid">
        <aside className="card-block group-members-panel">
          <div className="card-header">
            <div className="card-header__titles">
              <span className="card-header__step">The group</span>
              <h2>Members</h2>
            </div>
            <span className="pill">
              {group.members.length} / {MAX_GROUP_SIZE}
            </span>
          </div>

          <ul className="member-list__items" aria-label="Group members">
            {group.members.map((member) => (
              <li className="member-item" key={member.id}>
                <div className="member">
                  <span className="avatar" aria-hidden="true">
                    {getInitials(member.name)}
                  </span>
                  <span className="member__person">
                    <span className="member__name">{member.name}</span>
                  </span>
                </div>
              </li>
            ))}
          </ul>

          <p className="panel-note">
            <UsersIcon size={15} />
            {group.members.length >= MIN_GROUP_SIZE
              ? 'Every expense is split equally across these members.'
              : 'Add at least two members to unlock equal splitting.'}
          </p>
          <p className="panel-note panel-note--muted">
            Member names are fixed when a group is created. Create a new group
            to change the lineup.
          </p>
        </aside>

        <div className="group-page__expenses">
          {activeView === GROUP_VIEWS.EXPENSES ? (
            <ExpenseManager
              members={group.members}
              expenses={expenses}
              canAddExpense={group.members.length >= MIN_GROUP_SIZE}
              isLoading={isLoading}
              hasLoaded={hasLoaded}
              loadError={loadError}
              isAdding={isAdding}
              updatingId={updatingId}
              deletingId={deletingId}
              onAddExpense={addExpense}
              onUpdateExpense={editExpense}
              onDeleteExpense={removeExpense}
              onRetry={retry}
              onOpenSettleUp={() => setActiveView(GROUP_VIEWS.SETTLE_UP)}
            />
          ) : (
            <SettleUpPanel
              summary={settlementSummary}
              isLoading={isSettlementsLoading}
              hasLoaded={hasLoadedSettlements}
              loadError={settlementsLoadError}
              onRetry={retrySettlements}
              onBackToExpenses={() => setActiveView(GROUP_VIEWS.EXPENSES)}
            />
          )}
        </div>
      </div>
    </main>
  )
}
