import { ApiError } from '../services/apiError.js'
import { BALANCE_STATUS } from './balanceUtils.js'
import { toPaise } from './expenseUtils.js'
import { MIN_GROUP_SIZE } from './memberUtils.js'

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

function readPaise(record, paiseKey, rupeesKey) {
  const paise = record[paiseKey]

  if (typeof paise === 'number' && Number.isFinite(paise)) {
    return Math.round(paise)
  }

  const rupees = record[rupeesKey]

  return typeof rupees === 'number' && Number.isFinite(rupees)
    ? toPaise(rupees)
    : null
}

function mapSettlementBalance(rawBalance) {
  if (!isRecord(rawBalance) || !isNonEmptyString(rawBalance.name)) {
    throw invalidRecord('settlement balance')
  }

  const paidPaise = readPaise(rawBalance, 'paidPaise', 'paid')
  const sharePaise = readPaise(rawBalance, 'sharePaise', 'share')
  const balancePaise = readPaise(rawBalance, 'balancePaise', 'balance')

  if (
    paidPaise === null ||
    sharePaise === null ||
    balancePaise === null
  ) {
    throw invalidRecord('settlement balance')
  }

  const status =
    balancePaise > 0
      ? BALANCE_STATUS.OWED
      : balancePaise < 0
        ? BALANCE_STATUS.OWES
        : BALANCE_STATUS.SETTLED

  const name = rawBalance.name.trim()

  return {
    memberId: name,
    name,
    contributionPaise: paidPaise,
    sharePaise,
    balancePaise,
    status,
  }
}

function mapSettlementPayment(rawSettlement) {
  if (
    !isRecord(rawSettlement) ||
    !isNonEmptyString(rawSettlement.from) ||
    !isNonEmptyString(rawSettlement.to)
  ) {
    throw invalidRecord('settlement payment')
  }

  const amountPaise = readPaise(
    rawSettlement,
    'amountPaise',
    'amount',
  )

  if (amountPaise === null || amountPaise < 1) {
    throw invalidRecord('settlement payment')
  }

  return {
    fromId: rawSettlement.from,
    fromName: rawSettlement.from,
    toId: rawSettlement.to,
    toName: rawSettlement.to,
    amountPaise,
  }
}

/**
 * Converts GET /api/groups/:id/settlements into the same summary shape the
 * existing summary, balance, and payment-plan components already understand.
 * The server remains the source of truth; this boundary only normalises ids
 * and rupee values into the client's integer-paise UI model.
 */
export function mapSettlementSummary(rawSummary) {
  if (
    !isRecord(rawSummary) ||
    !Array.isArray(rawSummary.balances) ||
    !Array.isArray(rawSummary.settlements)
  ) {
    throw invalidRecord('settlement summary')
  }

  const totalPaise = readPaise(rawSummary, 'totalPaise', 'totalExpenses')
  const sharePerPersonPaise = readPaise(
    rawSummary,
    'sharePerPersonPaise',
    'sharePerPerson',
  )

  if (totalPaise === null || sharePerPersonPaise === null) {
    throw invalidRecord('settlement summary')
  }

  const balances = rawSummary.balances.map(mapSettlementBalance)
  const memberCount = Number.isInteger(rawSummary.memberCount)
    ? rawSummary.memberCount
    : balances.length

  if (memberCount !== balances.length) {
    throw invalidRecord('settlement summary')
  }

  const remainderPaise =
    Number.isInteger(rawSummary.remainderPaise) &&
    rawSummary.remainderPaise >= 0
      ? rawSummary.remainderPaise
      : rawSummary.hasUnevenShares
        ? 1
        : 0
  const maxSharePerPersonPaise =
    Number.isInteger(rawSummary.maxSharePerPersonPaise) &&
    rawSummary.maxSharePerPersonPaise >= sharePerPersonPaise
      ? rawSummary.maxSharePerPersonPaise
      : sharePerPersonPaise + (remainderPaise > 0 ? 1 : 0)

  return {
    groupId:
      isRecord(rawSummary.group) && isNonEmptyString(rawSummary.group._id)
        ? rawSummary.group._id
        : null,
    groupName:
      isRecord(rawSummary.group) && isNonEmptyString(rawSummary.group.name)
        ? rawSummary.group.name
        : null,
    totalPaise,
    memberCount,
    expenseCount: Number.isInteger(rawSummary.expenseCount)
      ? rawSummary.expenseCount
      : 0,
    canSplit: memberCount >= MIN_GROUP_SIZE,
    equalShare: {
      basePaise: sharePerPersonPaise,
      maxPaise: maxSharePerPersonPaise,
      remainderPaise,
      isEven: remainderPaise === 0,
    },
    balances,
    settlements: rawSummary.settlements.map(mapSettlementPayment),
    hasFormerPayerExpenses: false,
    unattributedPaise: 0,
  }
}
