import { ApiError } from '../services/apiError.js'

/**
 * MongoDB documents become small UI shapes at the network boundary. Every
 * component and balance utility below this layer works with ids and payer
 * names, never raw database fields.
 */

function invalidRecord(resource) {
  return new ApiError(`The API returned an invalid ${resource} record.`, {
    status: 502,
    kind: 'invalid-response',
  })
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim() !== ''
}

export function mapUser(rawUser) {
  if (
    !isRecord(rawUser) ||
    !isNonEmptyString(rawUser._id) ||
    !isNonEmptyString(rawUser.name) ||
    !isNonEmptyString(rawUser.email)
  ) {
    throw invalidRecord('user')
  }

  return {
    id: rawUser._id,
    name: rawUser.name.trim(),
    email: rawUser.email.trim().toLowerCase(),
  }
}

export function mapGroup(rawGroup) {
  if (
    !isRecord(rawGroup) ||
    !isNonEmptyString(rawGroup._id) ||
    !isNonEmptyString(rawGroup.name) ||
    !Array.isArray(rawGroup.members) ||
    rawGroup.members.length === 0 ||
    !rawGroup.members.every(isNonEmptyString)
  ) {
    throw invalidRecord('group')
  }

  return {
    id: rawGroup._id,
    name: rawGroup.name.trim(),
    // Member ids are their names because the API stores embedded member names,
    // not a separate collection. Names are unique within a group.
    members: rawGroup.members.map((member) => ({
      id: member,
      name: member,
    })),
    createdAt:
      typeof rawGroup.createdAt === 'string' ? rawGroup.createdAt : null,
  }
}

export function mapGroups(rawGroups) {
  if (!Array.isArray(rawGroups)) {
    throw invalidRecord('group collection')
  }

  return rawGroups.map(mapGroup)
}

export function mapExpense(rawExpense) {
  if (
    !isRecord(rawExpense) ||
    !isNonEmptyString(rawExpense._id) ||
    !isNonEmptyString(rawExpense.description) ||
    typeof rawExpense.amount !== 'number' ||
    !Number.isFinite(rawExpense.amount) ||
    !isNonEmptyString(rawExpense.paidBy)
  ) {
    throw invalidRecord('expense')
  }

  return {
    id: rawExpense._id,
    description: rawExpense.description,
    amount: rawExpense.amount,
    // The group API stores the canonical member name in paidBy. Keeping both
    // fields lets the existing balance utilities stay unchanged.
    payerId: rawExpense.paidBy,
    payerName: rawExpense.paidBy,
    date: typeof rawExpense.date === 'string' ? rawExpense.date : null,
    createdAt:
      typeof rawExpense.createdAt === 'string' ? rawExpense.createdAt : null,
  }
}

export function mapExpenses(rawExpenses) {
  if (!Array.isArray(rawExpenses)) {
    throw invalidRecord('expense collection')
  }

  return rawExpenses.map(mapExpense)
}
