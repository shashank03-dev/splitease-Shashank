import { useState } from 'react'
import { formatExpenseDate } from '../utils/dateUtils'
import { getInitials } from '../utils/memberUtils'
import { TrashIcon, UsersIcon } from './ui/Icons'

export default function GroupCard({
  group,
  isDeleting,
  onOpen,
  onDelete,
}) {
  const [isConfirming, setIsConfirming] = useState(false)

  async function handleDelete() {
    const result = await onDelete(group)

    if (!result?.ok) {
      setIsConfirming(false)
    }
  }

  return (
    <article className="group-tile">
      <button
        className="group-tile__main"
        type="button"
        onClick={() => onOpen(group)}
        aria-label={`Open ${group.name}`}
      >
        <span className="group-tile__topline">
          <span className="group-tile__status">
            <span className="group-tile__status-dot" aria-hidden="true" />
            {group.members.length} members
          </span>
          <span className="group-tile__date">
            {group.createdAt
              ? `Started ${formatExpenseDate(group.createdAt)}`
              : 'New group'}
          </span>
        </span>

        <span className="group-tile__name">{group.name}</span>

        <span className="group-tile__members">
          <span className="avatar-stack" aria-hidden="true">
            {group.members.slice(0, 4).map((member) => (
              <span className="avatar avatar--small" key={member.id}>
                {getInitials(member.name)}
              </span>
            ))}
            {group.members.length > 4 ? (
              <span className="avatar avatar--small avatar--count">
                +{group.members.length - 4}
              </span>
            ) : null}
          </span>
          <span className="group-tile__member-names">
            {group.members.map((member) => member.name).join(' · ')}
          </span>
        </span>

        <span className="group-tile__open">
          Open ledger
          <span aria-hidden="true">→</span>
        </span>
      </button>

      <div className="group-tile__footer">
        {isConfirming ? (
          <div className="group-tile__confirm" role="alert">
            <span>
              Delete <strong>{group.name}</strong> and its expenses?
            </span>
            <div className="group-tile__confirm-actions">
              <button
                className="button button--danger button--small"
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
              >
                {isDeleting ? 'Deleting…' : 'Delete'}
              </button>
              <button
                className="button button--ghost button--small"
                type="button"
                onClick={() => setIsConfirming(false)}
                disabled={isDeleting}
              >
                Keep
              </button>
            </div>
          </div>
        ) : (
          <>
            <span className="group-tile__members-icon">
              <UsersIcon size={15} />
              {group.members.length} people
            </span>
            <button
              className="group-tile__delete"
              type="button"
              onClick={() => setIsConfirming(true)}
              aria-label={`Delete ${group.name}`}
            >
              <TrashIcon size={15} />
              <span>Delete</span>
            </button>
          </>
        )}
      </div>
    </article>
  )
}
