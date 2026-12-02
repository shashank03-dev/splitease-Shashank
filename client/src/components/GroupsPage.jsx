import { useState } from 'react'
import DataState from './DataState'
import GroupCard from './GroupCard'
import GroupForm from './GroupForm'
import Notice from './Notice'
import { PlusIcon } from './ui/Icons'

export default function GroupsPage({
  groups,
  isLoading,
  hasLoaded,
  loadError,
  isCreating,
  deletingId,
  onCreateGroup,
  onDeleteGroup,
  onRetry,
  onOpenGroup,
}) {
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [feedback, setFeedback] = useState(null)

  async function handleCreateGroup(values) {
    const result = await onCreateGroup(values)

    if (result.ok) {
      setIsFormOpen(false)
      setFeedback({
        tone: 'success',
        message: `“${result.group.name}” is ready. Open it to add expenses.`,
      })
    }

    return result
  }

  async function handleDeleteGroup(group) {
    const result = await onDeleteGroup(group)

    if (result.ok) {
      setFeedback({
        tone: 'success',
        message: `“${group.name}” and its expenses were deleted.`,
      })
    } else {
      setFeedback({
        tone: 'danger',
        message: result.message || 'Could not delete this group.',
      })
    }

    return result
  }

  const showInitialLoading = isLoading && !hasLoaded

  return (
    <main className="container dashboard" id="main-content">
      <section className="dashboard-hero" aria-labelledby="groups-heading">
        <div className="dashboard-hero__copy">
          <p className="eyebrow">Your ledger</p>
          <h1 id="groups-heading">
            Where are we
            <br />
            <em>splitting next?</em>
          </h1>
          <p>
            Every group is private to your account. Open one to log expenses,
            check the maths, or settle up.
          </p>
        </div>

        <div className="dashboard-hero__aside">
          <span className="dashboard-count" aria-live="polite">
            <span className="dashboard-count__value">
              {hasLoaded ? groups.length : '—'}
            </span>
            <span className="dashboard-count__label">
              {groups.length === 1 ? 'group' : 'groups'}
            </span>
          </span>

          {!isFormOpen ? (
            <button
              className="button button--primary"
              type="button"
              onClick={() => {
                setIsFormOpen(true)
                setFeedback(null)
              }}
            >
              <PlusIcon size={16} />
              New group
            </button>
          ) : null}
        </div>
      </section>

      {feedback ? (
        <Notice
          message={feedback.message}
          tone={feedback.tone}
          onDismiss={() => setFeedback(null)}
        />
      ) : null}

      {isFormOpen ? (
        <GroupForm
          onCreateGroup={handleCreateGroup}
          isCreating={isCreating}
          onCancel={() => setIsFormOpen(false)}
        />
      ) : null}

      {showInitialLoading ? (
        <DataState
          status="loading"
          title="Loading your groups…"
          message="Fetching the groups that belong to your account."
        />
      ) : loadError && !hasLoaded ? (
        <DataState
          status="error"
          title="Your groups could not be loaded."
          message={loadError}
          onRetry={onRetry}
        />
      ) : groups.length === 0 ? (
        <section className="empty-board" aria-label="No groups yet">
          <span className="empty-board__index" aria-hidden="true">
            00
          </span>
          <div className="empty-board__copy">
            <h2>No groups yet.</h2>
            <p>
              Start with the trip, the flat, or the dinner that always ends in
              “who owes what?”
            </p>
            <button
              className="button button--primary"
              type="button"
              onClick={() => setIsFormOpen(true)}
            >
              <PlusIcon size={16} />
              Create your first group
            </button>
          </div>
        </section>
      ) : (
        <section aria-labelledby="group-list-heading">
          <div className="section-heading section-heading--board">
            <h2 id="group-list-heading">Groups</h2>
            <span className="section-note">
              {groups.length} {groups.length === 1 ? 'ledger' : 'ledgers'}
            </span>
          </div>

          <div className="group-grid">
            {groups.map((group) => (
              <GroupCard
                key={group.id}
                group={group}
                isDeleting={deletingId === group.id}
                onOpen={onOpenGroup}
                onDelete={handleDeleteGroup}
              />
            ))}
          </div>
        </section>
      )}

      {loadError && hasLoaded ? (
        <Notice
          message={loadError}
          tone="danger"
          onRetry={onRetry}
        />
      ) : null}
    </main>
  )
}
