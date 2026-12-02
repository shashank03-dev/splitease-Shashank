export const MIN_GROUP_SIZE = 2
export const MAX_GROUP_SIZE = 6
export const MAX_MEMBER_NAME_LENGTH = 80
export const MAX_GROUP_NAME_LENGTH = 80

/**
 * Trims the edges and collapses repeated spaces so that
 * "  Aman   Kumar  " is stored as "Aman Kumar".
 */
export function normalizeName(rawName = '') {
  return String(rawName ?? '')
    .trim()
    .replace(/\s+/g, ' ')
}

/**
 * Validates the whole create-group form at once. Member rows are submitted as
 * an array of strings; blank rows are rejected rather than silently removed so
 * the user cannot think a member was added when it was not.
 */
export function validateGroupForm({ name: rawName, members: rawMembers } = {}) {
  const name = normalizeName(rawName)

  if (!name) {
    return { ok: false, field: 'name', message: 'Group name is required.' }
  }

  if (name.length > MAX_GROUP_NAME_LENGTH) {
    return {
      ok: false,
      field: 'name',
      message: `Group name must be at most ${MAX_GROUP_NAME_LENGTH} characters.`,
    }
  }

  if (!Array.isArray(rawMembers)) {
    return {
      ok: false,
      field: 'members',
      message: `Add ${MIN_GROUP_SIZE} to ${MAX_GROUP_SIZE} member names.`,
    }
  }

  if (
    rawMembers.length < MIN_GROUP_SIZE ||
    rawMembers.length > MAX_GROUP_SIZE
  ) {
    return {
      ok: false,
      field: 'members',
      message: `A group must have between ${MIN_GROUP_SIZE} and ${MAX_GROUP_SIZE} members.`,
    }
  }

  const seen = new Set()
  const members = []

  for (let index = 0; index < rawMembers.length; index += 1) {
    const member = normalizeName(rawMembers[index])

    if (!member) {
      return {
        ok: false,
        field: 'members',
        memberIndex: index,
        message: `Member ${index + 1} needs a name.`,
      }
    }

    if (member.length > MAX_MEMBER_NAME_LENGTH) {
      return {
        ok: false,
        field: 'members',
        memberIndex: index,
        message: `Member ${index + 1} must be at most ${MAX_MEMBER_NAME_LENGTH} characters.`,
      }
    }

    const key = member.toLocaleLowerCase()

    if (seen.has(key)) {
      return {
        ok: false,
        field: 'members',
        memberIndex: index,
        message: `${member} appears twice. Member names must be unique.`,
      }
    }

    seen.add(key)
    members.push(member)
  }

  return { ok: true, values: { name, members } }
}

export function getInitials(name) {
  const words = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)

  if (words.length === 0) {
    return '?'
  }

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase()
  }

  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase()
}
