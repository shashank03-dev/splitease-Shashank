import { useId, useRef, useState } from 'react'
import {
  MAX_GROUP_NAME_LENGTH,
  MAX_GROUP_SIZE,
  MAX_MEMBER_NAME_LENGTH,
  MIN_GROUP_SIZE,
  validateGroupForm,
} from '../utils/memberUtils'
import { AlertCircleIcon, PlusIcon, TrashIcon } from './ui/Icons'

export default function GroupForm({ onCreateGroup, isCreating, onCancel }) {
  const [name, setName] = useState('')
  const [members, setMembers] = useState(['', ''])
  const [fieldError, setFieldError] = useState(null)
  const nameRef = useRef(null)
  const memberRefs = useRef([])
  const baseId = useId()

  const isAtLimit = members.length >= MAX_GROUP_SIZE
  const canRemove = members.length > MIN_GROUP_SIZE

  function clearError() {
    if (fieldError) {
      setFieldError(null)
    }
  }

  function updateMember(index, value) {
    setMembers((current) =>
      current.map((member, memberIndex) =>
        memberIndex === index ? value : member,
      ),
    )
    clearError()
  }

  function addMember() {
    if (isAtLimit) {
      return
    }

    setMembers((current) => [...current, ''])
    clearError()
  }

  function removeMember(index) {
    if (!canRemove) {
      return
    }

    setMembers((current) =>
      current.filter((_, memberIndex) => memberIndex !== index),
    )
    clearError()
  }

  async function handleSubmit(event) {
    event.preventDefault()

    const validation = validateGroupForm({ name, members })

    if (!validation.ok) {
      setFieldError(validation)

      if (validation.field === 'name') {
        nameRef.current?.focus()
      } else if (typeof validation.memberIndex === 'number') {
        memberRefs.current[validation.memberIndex]?.focus()
      } else {
        memberRefs.current[0]?.focus()
      }

      return
    }

    const result = await onCreateGroup(validation.values)

    if (!result?.ok) {
      setFieldError({
        field: result?.field || 'form',
        message: result?.message || 'Could not create this group.',
      })
      return
    }

    setName('')
    setMembers(['', ''])
    setFieldError(null)
    nameRef.current?.focus()
  }

  const nameError = fieldError?.field === 'name' ? fieldError.message : ''
  const membersError =
    fieldError?.field === 'members' || fieldError?.field === 'form'
      ? fieldError.message
      : ''

  return (
    <form className="group-form" onSubmit={handleSubmit} noValidate>
      <div className="group-form__header">
        <div>
          <p className="eyebrow">New group</p>
          <h2>Who is splitting?</h2>
        </div>
        <button
          className="button button--ghost"
          type="button"
          onClick={onCancel}
          disabled={isCreating}
        >
          Cancel
        </button>
      </div>

      <div className="group-form__field">
        <label className="field-label" htmlFor={`${baseId}-name`}>
          Group name
        </label>
        <input
          ref={nameRef}
          id={`${baseId}-name`}
          className={`text-input${nameError ? ' text-input--error' : ''}`}
          type="text"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            clearError()
          }}
          placeholder="e.g. Goa Trip"
          maxLength={MAX_GROUP_NAME_LENGTH}
          autoComplete="off"
          required
          disabled={isCreating}
          aria-invalid={Boolean(nameError) || undefined}
        />
        {nameError ? (
          <p className="field-error" role="alert">
            <AlertCircleIcon size={15} />
            <span>{nameError}</span>
          </p>
        ) : null}
      </div>

      <fieldset className="group-form__members">
        <legend className="field-label">
          Members{' '}
          <span className="field-label__note">
            {members.length} of {MAX_GROUP_SIZE}
          </span>
        </legend>

        <div className="group-form__member-list">
          {members.map((member, index) => (
            <div className="group-form__member-row" key={index}>
              <span className="group-form__member-number" aria-hidden="true">
                {String(index + 1).padStart(2, '0')}
              </span>
              <input
                ref={(node) => {
                  memberRefs.current[index] = node
                }}
                className={`text-input${
                  fieldError?.memberIndex === index
                    ? ' text-input--error'
                    : ''
                }`}
                type="text"
                value={member}
                onChange={(event) => updateMember(index, event.target.value)}
                placeholder={index === 0 ? 'e.g. Shashank' : 'e.g. Riya'}
                maxLength={MAX_MEMBER_NAME_LENGTH}
                autoComplete="off"
                aria-label={`Member ${index + 1} name`}
                required
                disabled={isCreating}
                aria-invalid={
                  fieldError?.memberIndex === index || undefined
                }
              />
              <button
                className="icon-button group-form__remove"
                type="button"
                onClick={() => removeMember(index)}
                aria-label={`Remove member ${index + 1}`}
                title="Remove member"
                disabled={!canRemove || isCreating}
              >
                <TrashIcon size={15} />
              </button>
            </div>
          ))}
        </div>

        <div className="group-form__member-actions">
          <button
            className="button button--ghost"
            type="button"
            onClick={addMember}
            disabled={isAtLimit || isCreating}
          >
            <PlusIcon size={15} />
            {isAtLimit ? 'Six is the limit' : 'Add another member'}
          </button>
          <span className="field-hint">
            Names must be unique. Adding a member does not create an account.
          </span>
        </div>

        {membersError ? (
          <p className="field-error" role="alert">
            <AlertCircleIcon size={15} />
            <span>{membersError}</span>
          </p>
        ) : null}
      </fieldset>

      <div className="group-form__footer">
        <button
          className="button button--primary"
          type="submit"
          disabled={isCreating}
        >
          {isCreating ? 'Creating group…' : 'Create group'}
        </button>
      </div>
    </form>
  )
}
