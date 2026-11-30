import Group from '../models/group.model.js'
import { ApiError } from '../utils/apiError.js'
import { isObjectId } from '../utils/objectId.js'

/**
 * The single ownership gate for every group and group-scoped expense route.
 *
 * `findOne({ _id, owner })` is deliberate: a valid group owned by somebody else
 * is indistinguishable from a missing group, so the API never reveals that
 * another user's group exists.
 */
export async function findOwnedGroupOrThrow(groupId, ownerId) {
  if (!isObjectId(groupId)) {
    throw new ApiError(404, 'Group not found.')
  }

  const group = await Group.findOne({ _id: groupId, owner: ownerId })

  if (!group) {
    throw new ApiError(404, 'Group not found.')
  }

  return group
}

/**
 * Match a submitted payer against the group's embedded member names without
 * making the API case-sensitive. The stored spelling is returned so every
 * expense uses the exact name shown in the group.
 */
export function resolveGroupMember(group, paidBy) {
  if (typeof paidBy !== 'string') {
    return null
  }

  const candidate = paidBy.trim().toLowerCase()

  return (
    group.members.find((member) => member.toLowerCase() === candidate) ?? null
  )
}
