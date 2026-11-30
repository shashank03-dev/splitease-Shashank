import Group, {
  MAX_GROUP_NAME_LENGTH,
  MAX_GROUP_MEMBERS,
  MAX_MEMBER_NAME_LENGTH,
  MIN_GROUP_MEMBERS,
} from '../models/group.model.js'
import Expense from '../models/expense.model.js'
import { findOwnedGroupOrThrow } from '../services/group.service.js'
import { ApiError } from '../utils/apiError.js'

function normalizeName(value) {
  return value.normalize('NFC').trim().replace(/\s+/g, ' ')
}

/**
 * Validate the full group body and collect every problem at once.
 * `owner` is intentionally not read: ownership comes only from req.user.
 */
function validateGroupBody(body) {
  const input = body && typeof body === 'object' ? body : {}
  const errors = []

  let name
  let members

  if (typeof input.name !== 'string' || input.name.trim() === '') {
    errors.push({ field: 'name', message: 'Group name is required.' })
  } else {
    name = normalizeName(input.name)

    if (name.length > MAX_GROUP_NAME_LENGTH) {
      errors.push({
        field: 'name',
        message: `Group name must be at most ${MAX_GROUP_NAME_LENGTH} characters.`,
      })
    }
  }

  if (!Array.isArray(input.members)) {
    errors.push({
      field: 'members',
      message: `Members must be an array of ${MIN_GROUP_MEMBERS} to ${MAX_GROUP_MEMBERS} names.`,
    })
  } else {
    if (
      input.members.length < MIN_GROUP_MEMBERS ||
      input.members.length > MAX_GROUP_MEMBERS
    ) {
      errors.push({
        field: 'members',
        message: `A group must have between ${MIN_GROUP_MEMBERS} and ${MAX_GROUP_MEMBERS} members.`,
      })
    }

    const seen = new Set()
    const normalizedMembers = []

    input.members.forEach((member, index) => {
      const position = index + 1

      if (typeof member !== 'string' || member.trim() === '') {
        errors.push({
          field: 'members',
          message: `Member ${position} must be a non-empty name.`,
        })
        return
      }

      const normalizedMember = normalizeName(member)

      if (normalizedMember.length > MAX_MEMBER_NAME_LENGTH) {
        errors.push({
          field: 'members',
          message: `Member ${position} must be at most ${MAX_MEMBER_NAME_LENGTH} characters.`,
        })
        return
      }

      const key = normalizedMember.toLowerCase()

      if (seen.has(key)) {
        errors.push({
          field: 'members',
          message: `Member names must be unique. "${normalizedMember}" is repeated.`,
        })
        return
      }

      seen.add(key)
      normalizedMembers.push(normalizedMember)
    })

    members = normalizedMembers
  }

  return {
    errors,
    values: { name, members },
  }
}

/**
 * GET /api/groups
 * Only groups whose owner is the authenticated user are queryable.
 */
export async function listGroups(req, res) {
  const groups = await Group.find({ owner: req.user._id })
    .sort({ createdAt: -1, _id: -1 })
    .lean()

  res.status(200).json({
    success: true,
    count: groups.length,
    data: groups,
  })
}

/**
 * POST /api/groups
 * Creates a group owned by req.user. Any `owner` key in the body is ignored.
 */
export async function createGroup(req, res) {
  const { errors, values } = validateGroupBody(req.body)

  if (errors.length > 0) {
    throw new ApiError(400, 'Validation failed.', errors)
  }

  const group = await Group.create({
    name: values.name,
    members: values.members,
    owner: req.user._id,
  })

  res.status(201).json({
    success: true,
    message: 'Group created.',
    data: group,
  })
}

/**
 * DELETE /api/groups/:id
 * The group lookup is owner-scoped, so another user's id returns 404. Expenses
 * are removed first; if the group delete then fails, the group remains empty
 * and the operation can be retried without losing another group's data.
 */
export async function deleteGroup(req, res) {
  const group = await findOwnedGroupOrThrow(req.params.id, req.user._id)
  const expenseResult = await Expense.deleteMany({ group: group._id })

  await group.deleteOne()

  res.status(200).json({
    success: true,
    message: 'Group deleted.',
    data: {
      group: {
        _id: group._id,
        name: group.name,
      },
      deletedExpenseCount: expenseResult.deletedCount,
    },
  })
}
