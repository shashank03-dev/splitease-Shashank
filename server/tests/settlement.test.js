import test from 'node:test'
import assert from 'node:assert/strict'
import {
  BALANCE_STATUS,
  calculateSettlements,
  toPaise,
} from '../src/services/settlement.service.js'

const members = ['Aman', 'Riya', 'Karan']

function expense(amount, paidBy, description = 'Expense') {
  return { description, amount, paidBy }
}

function balanceOf(result, name) {
  return result.balances.find((balance) => balance.name === name)
}

function applySettlements(result) {
  const remaining = new Map(
    result.balances.map((balance) => [balance.name, balance.balancePaise]),
  )

  result.settlements.forEach(({ from, to, amountPaise }) => {
    remaining.set(from, remaining.get(from) + amountPaise)
    remaining.set(to, remaining.get(to) - amountPaise)
  })

  return remaining
}

function assertEveryoneSettled(result) {
  const remaining = applySettlements(result)

  result.balances.forEach((balance) => {
    assert.ok(
      Math.abs(remaining.get(balance.name)) < 1,
      `${balance.name} should settle to zero, received ${remaining.get(
        balance.name,
      )} paise`,
    )
  })
}

test('Test 1: settles the three-person assignment example', () => {
  const result = calculateSettlements(members, [
    expense(900, 'Aman', 'Dinner'),
    expense(300, 'Riya', 'Snacks'),
  ])

  assert.equal(result.totalExpenses, 1200)
  assert.equal(result.totalPaise, 120000)
  assert.equal(result.sharePerPerson, 400)
  assert.equal(result.sharePerPersonPaise, 40000)
  assert.equal(result.memberCount, 3)
  assert.equal(result.expenseCount, 2)

  assert.deepEqual(
    result.balances.map(({ name, paid, share, balance, status }) => ({
      name,
      paid,
      share,
      balance,
      status,
    })),
    [
      {
        name: 'Aman',
        paid: 900,
        share: 400,
        balance: 500,
        status: BALANCE_STATUS.OWED,
      },
      {
        name: 'Riya',
        paid: 300,
        share: 400,
        balance: -100,
        status: BALANCE_STATUS.OWES,
      },
      {
        name: 'Karan',
        paid: 0,
        share: 400,
        balance: -400,
        status: BALANCE_STATUS.OWES,
      },
    ],
  )

  assert.deepEqual(
    result.settlements.map(({ from, to, amount }) => ({
      from,
      to,
      amount,
    })),
    [
      { from: 'Karan', to: 'Aman', amount: 400 },
      { from: 'Riya', to: 'Aman', amount: 100 },
    ],
  )

  assertEveryoneSettled(result)
})

test('Test 2: settles four people with three valid payments', () => {
  const result = calculateSettlements(['A', 'B', 'C', 'D'], [
    expense(1000, 'A'),
    expense(600, 'B'),
  ])

  assert.equal(result.totalExpenses, 1600)
  assert.equal(result.sharePerPerson, 400)
  assert.equal(balanceOf(result, 'A').balance, 600)
  assert.equal(balanceOf(result, 'B').balance, 200)
  assert.equal(balanceOf(result, 'C').balance, -400)
  assert.equal(balanceOf(result, 'D').balance, -400)
  assert.equal(result.settlements.length, 3)

  const paid = new Map()
  result.settlements.forEach(({ from, to, amount }) => {
    assert.ok(amount > 0)
    paid.set(from, (paid.get(from) ?? 0) + amount)
    paid.set(to, (paid.get(to) ?? 0) - amount)
  })

  assert.equal(paid.get('C'), 400)
  assert.equal(paid.get('D'), 400)
  assert.equal(paid.get('A'), -600)
  assert.equal(paid.get('B'), -200)
  assertEveryoneSettled(result)
})

test('Test 3: returns no payments when everyone paid the same amount', () => {
  const result = calculateSettlements(members, [
    expense(300, 'Aman'),
    expense(300, 'Riya'),
    expense(300, 'Karan'),
  ])

  assert.equal(result.totalExpenses, 900)
  assert.equal(result.sharePerPerson, 300)
  assert.deepEqual(result.settlements, [])
  assert.deepEqual(
    result.balances.map(({ name, balance, status }) => ({
      name,
      balance,
      status,
    })),
    members.map((name) => ({
      name,
      balance: 0,
      status: BALANCE_STATUS.SETTLED,
    })),
  )
})

test('Test 4: handles no expenses without crashing', () => {
  const result = calculateSettlements(members, [])

  assert.equal(result.totalExpenses, 0)
  assert.equal(result.sharePerPerson, 0)
  assert.equal(result.expenseCount, 0)
  assert.equal(result.memberCount, 3)
  assert.deepEqual(result.settlements, [])
  assert.deepEqual(
    result.balances.map(({ name, paid, share, balance, status }) => ({
      name,
      paid,
      share,
      balance,
      status,
    })),
    members.map((name) => ({
      name,
      paid: 0,
      share: 0,
      balance: 0,
      status: BALANCE_STATUS.SETTLED,
    })),
  )
  assertEveryoneSettled(result)
})

test('keeps decimal amounts exact in paise', () => {
  const result = calculateSettlements(members, [
    expense(100.1, 'Aman'),
    expense(200.2, 'Riya'),
    expense(0.3, 'Karan'),
  ])

  assert.equal(result.totalPaise, 30060)
  assert.equal(result.totalExpenses, 300.6)
  assert.equal(result.sharePerPersonPaise, 10020)
  assert.equal(result.sharePerPerson, 100.2)
  assert.equal(balanceOf(result, 'Aman').balance, -0.1)
  assert.equal(balanceOf(result, 'Riya').balance, 100)
  assert.equal(balanceOf(result, 'Karan').balance, -99.9)

  assert.deepEqual(
    result.settlements.map(({ from, to, amount }) => ({
      from,
      to,
      amount,
    })),
    [
      { from: 'Karan', to: 'Riya', amount: 99.9 },
      { from: 'Aman', to: 'Riya', amount: 0.1 },
    ],
  )

  assertEveryoneSettled(result)
})

test('rounds rupee amounts to the nearest paise', () => {
  assert.equal(toPaise(1.005), 101)
  assert.equal(toPaise(2.675), 268)
  assert.equal(toPaise(0.1) + toPaise(0.2), 30)

  const result = calculateSettlements(['A'], [expense(1.005, 'A')])

  assert.equal(result.totalExpenses, 1.01)
  assert.equal(result.totalPaise, 101)
  assert.deepEqual(result.settlements, [])
})

test('ignores amounts smaller than one paise', () => {
  const result = calculateSettlements(['A', 'B'], [
    expense(0.004, 'A'),
    expense(0.001, 'B'),
  ])

  assert.equal(result.totalExpenses, 0)
  assert.equal(result.expenseCount, 0)
  assert.equal(result.ignoredExpenseCount, 2)
  assert.deepEqual(result.settlements, [])
})

test('allocates an indivisible paise remainder and settles exactly', () => {
  const result = calculateSettlements(members, [expense(100, 'Aman')])

  assert.equal(result.totalPaise, 10000)
  assert.equal(result.sharePerPersonPaise, 3333)
  assert.equal(result.maxSharePerPersonPaise, 3334)
  assert.equal(result.remainderPaise, 1)
  assert.equal(result.hasUnevenShares, true)
  assert.deepEqual(
    result.balances.map(({ name, sharePaise, balancePaise }) => ({
      name,
      sharePaise,
      balancePaise,
    })),
    [
      { name: 'Aman', sharePaise: 3334, balancePaise: 6666 },
      { name: 'Riya', sharePaise: 3333, balancePaise: -3333 },
      { name: 'Karan', sharePaise: 3333, balancePaise: -3333 },
    ],
  )
  assert.equal(
    result.balances.reduce((sum, balance) => sum + balance.balancePaise, 0),
    0,
  )
  assert.equal(result.settlements.length, 2)
  assertEveryoneSettled(result)
})

test('matches the largest debtor with the largest creditor', () => {
  const result = calculateSettlements(['A', 'B', 'C', 'D'], [
    expense(6000, 'D'),
    expense(4000, 'C'),
    expense(0, 'A'),
  ])

  // The zero-value expense is ignored, but the member list still decides the
  // group size. Use direct balances to test the pairing order precisely.
  const direct = calculateSettlements(['A', 'B', 'C', 'D'], [
    expense(6000, 'D'),
    expense(4000, 'C'),
  ])

  assert.equal(result.totalExpenses, 10000)
  assert.equal(direct.totalExpenses, 10000)
  assert.deepEqual(
    direct.settlements.map(({ from, to, amountPaise }) => ({
      from,
      to,
      amountPaise,
    })),
    [
      { from: 'A', to: 'D', amountPaise: 250000 },
      { from: 'B', to: 'D', amountPaise: 100000 },
      { from: 'B', to: 'C', amountPaise: 150000 },
    ],
  )
  assertEveryoneSettled(direct)
})

test('handles malformed and empty inputs without throwing', () => {
  assert.deepEqual(calculateSettlements(null, null), {
    totalPaise: 0,
    totalExpenses: 0,
    sharePerPersonPaise: 0,
    sharePerPerson: 0,
    maxSharePerPersonPaise: 0,
    maxSharePerPerson: 0,
    remainderPaise: 0,
    hasUnevenShares: false,
    memberCount: 0,
    expenseCount: 0,
    ignoredExpenseCount: 0,
    balances: [],
    settlements: [],
  })

  const result = calculateSettlements(['A', 'B'], [
    null,
    { amount: '10', paidBy: 'A' },
    { amount: Number.NaN, paidBy: 'A' },
    { amount: 0, paidBy: 'A' },
    { amount: -5, paidBy: 'A' },
    { amount: 10, paidBy: 'Unknown' },
    { amount: 10 },
    { amount: 10, paidBy: 'a' },
  ])

  assert.equal(result.totalExpenses, 10)
  assert.equal(result.expenseCount, 1)
  assert.equal(result.ignoredExpenseCount, 7)
  assert.equal(balanceOf(result, 'A').paid, 10)
  assert.deepEqual(
    result.settlements.map(({ from, to, amount }) => ({
      from,
      to,
      amount,
    })),
    [{ from: 'B', to: 'A', amount: 5 }],
  )
  assertEveryoneSettled(result)
})

test('accepts object members and matches payer names case-insensitively', () => {
  const result = calculateSettlements(
    [
      { id: 'aman', name: 'Aman' },
      { id: 'riya', name: 'Riya' },
    ],
    [expense(100, ' aman ')],
  )

  assert.equal(result.totalExpenses, 100)
  assert.equal(balanceOf(result, 'Aman').paid, 100)
  assert.equal(balanceOf(result, 'Riya').paid, 0)
  assert.deepEqual(
    result.settlements.map(({ from, to, amount }) => ({
      from,
      to,
      amount,
    })),
    [{ from: 'Riya', to: 'Aman', amount: 50 }],
  )
  assertEveryoneSettled(result)
})

test('after applying every generated payment all balances are zero', () => {
  const scenarios = [
    {
      members: ['Aman', 'Riya', 'Karan'],
      expenses: [expense(900, 'Aman'), expense(300, 'Riya')],
    },
    {
      members: ['A', 'B', 'C', 'D'],
      expenses: [expense(1000, 'A'), expense(600, 'B')],
    },
    {
      members: ['A', 'B', 'C'],
      expenses: [expense(100, 'A')],
    },
    {
      members: ['A', 'B', 'C', 'D', 'E', 'F'],
      expenses: [expense(100, 'A')],
    },
    {
      members: ['A', 'B', 'C'],
      expenses: [
        expense(0.1, 'A'),
        expense(0.2, 'B'),
        expense(0.3, 'C'),
      ],
    },
  ]

  scenarios.forEach((scenario) => {
    const result = calculateSettlements(
      scenario.members,
      scenario.expenses,
    )

    assert.equal(
      result.balances.reduce(
        (sum, balance) => sum + balance.balancePaise,
        0,
      ),
      0,
      'stored balances must sum to zero',
    )
    assertEveryoneSettled(result)
  })
})
