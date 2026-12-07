/**
 * Pure equal-split settlement arithmetic.
 *
 * This module intentionally has no Express, Mongoose, or database imports. It
 * receives the group's member names and expense documents, calculates every
 * member's balance, and returns a short list of payments that settles the
 * group. Keeping it pure makes the money rules easy to test and lets the API
 * controller reuse exactly the same code that the tests exercise.
 */

export const BALANCE_STATUS = Object.freeze({
  OWED: 'owed',
  OWES: 'owes',
  SETTLED: 'settled',
})

const MIN_SETTLEMENT_PAISE = 1

function normalizeMemberName(member) {
  if (typeof member === 'string') {
    return member.normalize('NFC').trim()
  }

  if (
    member &&
    typeof member === 'object' &&
    typeof member.name === 'string'
  ) {
    return member.name.normalize('NFC').trim()
  }

  return ''
}

/**
 * Accept both the server's string member list and the client's
 * `{ id, name }` shape. Duplicate names are ignored case-insensitively so a
 * malformed input can never create two balance rows for the same person.
 */
function normalizeMembers(members) {
  if (!Array.isArray(members)) {
    return []
  }

  const seen = new Set()
  const normalized = []

  members.forEach((member) => {
    const name = normalizeMemberName(member)

    if (!name) {
      return
    }

    const key = name.toLowerCase()

    if (seen.has(key)) {
      return
    }

    seen.add(key)
    normalized.push(name)
  })

  return normalized
}

/**
 * Convert rupees to integer paise. Adding Number.EPSILON before rounding
 * compensates for binary values such as 1.005 * 100 = 100.49999999999999.
 * Returns null for a value that is not a finite number.
 */
export function toPaise(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    return null
  }

  return Math.round((amount + Number.EPSILON) * 100)
}

function toRupees(paise) {
  return Number((paise / 100).toFixed(2))
}

function getBalanceStatus(balancePaise) {
  if (balancePaise > 0) {
    return BALANCE_STATUS.OWED
  }

  if (balancePaise < 0) {
    return BALANCE_STATUS.OWES
  }

  return BALANCE_STATUS.SETTLED
}

/**
 * Split whole paise without losing a fraction of a rupee. The first
 * `remainderPaise` members receive one extra paise, which mirrors the client
 * and keeps the sum of all shares exactly equal to the total.
 */
function allocateShares(totalPaise, memberCount) {
  const basePaise = Math.floor(totalPaise / memberCount)
  const remainderPaise = totalPaise % memberCount
  const shares = Array.from(
    { length: memberCount },
    (_, index) => basePaise + (index < remainderPaise ? 1 : 0),
  )

  return { basePaise, remainderPaise, shares }
}

/**
 * Match the largest debtor with the largest creditor first. Each payment
 * clears at least one side, so the loop terminates after at most
 * debtors + creditors - 1 payments. All arithmetic stays in integer paise.
 */
function buildSettlements(balances) {
  const debtors = []
  const creditors = []

  balances.forEach((balance, index) => {
    const remainingPaise = Math.abs(balance.balancePaise)

    if (remainingPaise < MIN_SETTLEMENT_PAISE) {
      return
    }

    const entry = {
      name: balance.name,
      remainingPaise,
      index,
    }

    if (balance.balancePaise < 0) {
      debtors.push(entry)
    } else {
      creditors.push(entry)
    }
  })

  const largestFirst = (left, right) =>
    right.remainingPaise - left.remainingPaise || left.index - right.index

  debtors.sort(largestFirst)
  creditors.sort(largestFirst)

  const settlements = []
  let debtorIndex = 0
  let creditorIndex = 0

  while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
    const debtor = debtors[debtorIndex]
    const creditor = creditors[creditorIndex]
    const amountPaise = Math.min(
      debtor.remainingPaise,
      creditor.remainingPaise,
    )

    if (amountPaise >= MIN_SETTLEMENT_PAISE) {
      settlements.push({
        from: debtor.name,
        to: creditor.name,
        amountPaise,
      })
    }

    debtor.remainingPaise -= amountPaise
    creditor.remainingPaise -= amountPaise

    if (debtor.remainingPaise < MIN_SETTLEMENT_PAISE) {
      debtorIndex += 1
    }

    if (creditor.remainingPaise < MIN_SETTLEMENT_PAISE) {
      creditorIndex += 1
    }
  }

  return settlements
}

/**
 * Calculate the full equal-split summary for a group.
 *
 * @param {Array<string|{name: string}>} members Group member names.
 * @param {Array<{amount: number, paidBy: string}>} expenses Group expenses.
 * @returns {{
 *   totalPaise: number,
 *   totalExpenses: number,
 *   sharePerPerson: number,
 *   sharePerPersonPaise: number,
 *   maxSharePerPerson: number,
 *   maxSharePerPersonPaise: number,
 *   remainderPaise: number,
 *   hasUnevenShares: boolean,
 *   memberCount: number,
 *   expenseCount: number,
 *   ignoredExpenseCount: number,
 *   balances: Array<{
 *     name: string,
 *     paid: number,
 *     paidPaise: number,
 *     share: number,
 *     sharePaise: number,
 *     balance: number,
 *     balancePaise: number,
 *     status: string,
 *   }>,
 *   settlements: Array<{
 *     from: string,
 *     to: string,
 *     amount: number,
 *     amountPaise: number,
 *   }>,
 * }}
 */
export function calculateSettlements(members, expenses) {
  const memberNames = normalizeMembers(members)
  const memberCount = memberNames.length
  const contributions = new Map(
    memberNames.map((name) => [name.toLowerCase(), 0]),
  )
  const expenseList = Array.isArray(expenses) ? expenses : []

  let totalPaise = 0
  let expenseCount = 0
  let ignoredExpenseCount = 0

  expenseList.forEach((expense) => {
    if (!expense || typeof expense !== 'object') {
      ignoredExpenseCount += 1
      return
    }

    const amountPaise = toPaise(expense.amount)
    const payerKey =
      typeof expense.paidBy === 'string'
        ? expense.paidBy.normalize('NFC').trim().toLowerCase()
        : ''

    if (
      amountPaise === null ||
      amountPaise < MIN_SETTLEMENT_PAISE ||
      !payerKey ||
      !contributions.has(payerKey)
    ) {
      ignoredExpenseCount += 1
      return
    }

    totalPaise += amountPaise
    contributions.set(payerKey, contributions.get(payerKey) + amountPaise)
    expenseCount += 1
  })

  const { basePaise, remainderPaise, shares } =
    memberCount > 0
      ? allocateShares(totalPaise, memberCount)
      : { basePaise: 0, remainderPaise: 0, shares: [] }

  const balances = memberNames.map((name, index) => {
    const paidPaise = contributions.get(name.toLowerCase()) ?? 0
    const sharePaise = shares[index] ?? 0
    const balancePaise = paidPaise - sharePaise

    return {
      name,
      paidPaise,
      sharePaise,
      balancePaise,
      status: getBalanceStatus(balancePaise),
    }
  })

  const settlements = buildSettlements(balances)

  return {
    totalPaise,
    totalExpenses: toRupees(totalPaise),
    sharePerPersonPaise: basePaise,
    sharePerPerson: toRupees(basePaise),
    maxSharePerPersonPaise: basePaise + (remainderPaise > 0 ? 1 : 0),
    maxSharePerPerson: toRupees(
      basePaise + (remainderPaise > 0 ? 1 : 0),
    ),
    remainderPaise,
    hasUnevenShares: remainderPaise > 0,
    memberCount,
    expenseCount,
    ignoredExpenseCount,
    balances: balances.map((balance) => ({
      name: balance.name,
      paid: toRupees(balance.paidPaise),
      paidPaise: balance.paidPaise,
      share: toRupees(balance.sharePaise),
      sharePaise: balance.sharePaise,
      balance: toRupees(balance.balancePaise),
      balancePaise: balance.balancePaise,
      status: balance.status,
    })),
    settlements: settlements.map((settlement) => ({
      from: settlement.from,
      to: settlement.to,
      amount: toRupees(settlement.amountPaise),
      amountPaise: settlement.amountPaise,
    })),
  }
}
