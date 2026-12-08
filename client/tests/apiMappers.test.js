import test from 'node:test'
import assert from 'node:assert/strict'
import {
  mapExpense,
  mapExpenses,
  mapGroup,
  mapGroups,
  mapSettlementSummary,
  mapUser,
} from '../src/utils/apiMappers.js'

test('maps a safe API user without exposing extra fields', () => {
  assert.deepEqual(
    mapUser({
      _id: '66c8f1a2b3c4d5e6f7890abc',
      name: '  Shashank  ',
      email: '  SHASHANK@Example.com ',
      createdAt: '2026-11-25T10:00:00.000Z',
    }),
    {
      id: '66c8f1a2b3c4d5e6f7890abc',
      name: 'Shashank',
      email: 'shashank@example.com',
    },
  )
})

test('maps a group and its embedded member names', () => {
  assert.deepEqual(
    mapGroup({
      _id: '66c8f1a2b3c4d5e6f7890aaa',
      name: '  Goa Trip  ',
      members: ['Shashank', 'Riya'],
      owner: '66c8f1a2b3c4d5e6f7890abc',
      createdAt: '2026-11-25T10:00:00.000Z',
    }),
    {
      id: '66c8f1a2b3c4d5e6f7890aaa',
      name: 'Goa Trip',
      members: [
        { id: 'Shashank', name: 'Shashank' },
        { id: 'Riya', name: 'Riya' },
      ],
      createdAt: '2026-11-25T10:00:00.000Z',
    },
  )
})

test('maps an expense and keeps the group member name as the payer id', () => {
  assert.deepEqual(
    mapExpense({
      _id: '66c8f1a2b3c4d5e6f7890def',
      description: 'Dinner',
      amount: 1200,
      paidBy: 'Riya',
      date: '2026-11-25T10:00:00.000Z',
      createdAt: '2026-11-25T10:00:00.000Z',
    }),
    {
      id: '66c8f1a2b3c4d5e6f7890def',
      description: 'Dinner',
      amount: 1200,
      payerId: 'Riya',
      payerName: 'Riya',
      date: '2026-11-25T10:00:00.000Z',
      createdAt: '2026-11-25T10:00:00.000Z',
    },
  )
})

test('maps a server settlement summary into the existing UI shape', () => {
  assert.deepEqual(
    mapSettlementSummary({
      group: { _id: 'g1', name: 'Trip', members: ['Aman', 'Riya', 'Karan'] },
      totalPaise: 120000,
      totalExpenses: 1200,
      sharePerPersonPaise: 40000,
      sharePerPerson: 400,
      maxSharePerPersonPaise: 40000,
      maxSharePerPerson: 400,
      remainderPaise: 0,
      hasUnevenShares: false,
      memberCount: 3,
      expenseCount: 2,
      balances: [
        {
          name: 'Aman',
          paid: 900,
          paidPaise: 90000,
          share: 400,
          sharePaise: 40000,
          balance: 500,
          balancePaise: 50000,
          status: 'owed',
        },
        {
          name: 'Riya',
          paid: 300,
          paidPaise: 30000,
          share: 400,
          sharePaise: 40000,
          balance: -100,
          balancePaise: -10000,
          status: 'owes',
        },
        {
          name: 'Karan',
          paid: 0,
          paidPaise: 0,
          share: 400,
          sharePaise: 40000,
          balance: -400,
          balancePaise: -40000,
          status: 'owes',
        },
      ],
      settlements: [
        { from: 'Karan', to: 'Aman', amount: 400, amountPaise: 40000 },
        { from: 'Riya', to: 'Aman', amount: 100, amountPaise: 10000 },
      ],
    }),
    {
      groupId: 'g1',
      groupName: 'Trip',
      totalPaise: 120000,
      memberCount: 3,
      expenseCount: 2,
      canSplit: true,
      equalShare: {
        basePaise: 40000,
        maxPaise: 40000,
        remainderPaise: 0,
        isEven: true,
      },
      balances: [
        {
          memberId: 'Aman',
          name: 'Aman',
          contributionPaise: 90000,
          sharePaise: 40000,
          balancePaise: 50000,
          status: 'owed',
        },
        {
          memberId: 'Riya',
          name: 'Riya',
          contributionPaise: 30000,
          sharePaise: 40000,
          balancePaise: -10000,
          status: 'owes',
        },
        {
          memberId: 'Karan',
          name: 'Karan',
          contributionPaise: 0,
          sharePaise: 40000,
          balancePaise: -40000,
          status: 'owes',
        },
      ],
      settlements: [
        {
          fromId: 'Karan',
          fromName: 'Karan',
          toId: 'Aman',
          toName: 'Aman',
          amountPaise: 40000,
        },
        {
          fromId: 'Riya',
          fromName: 'Riya',
          toId: 'Aman',
          toName: 'Aman',
          amountPaise: 10000,
        },
      ],
      hasFormerPayerExpenses: false,
      unattributedPaise: 0,
    },
  )
})

test('accepts rupee-only settlement amounts and derives balance status', () => {
  const summary = mapSettlementSummary({
    totalExpenses: 100,
    sharePerPerson: 50,
    memberCount: 2,
    expenseCount: 1,
    balances: [
      { name: 'A', paid: 100, share: 50, balance: 50 },
      { name: 'B', paid: 0, share: 50, balance: -50 },
    ],
    settlements: [{ from: 'B', to: 'A', amount: 50 }],
  })

  assert.equal(summary.totalPaise, 10000)
  assert.equal(summary.equalShare.basePaise, 5000)
  assert.equal(summary.balances[0].status, 'owed')
  assert.equal(summary.balances[1].status, 'owes')
  assert.equal(summary.settlements[0].amountPaise, 5000)
})

test('rejects malformed API records instead of rendering them', () => {
  assert.throws(() => mapUser({ name: 'No id' }), /invalid user record/)
  assert.throws(
    () => mapGroup({ _id: 'g1', name: 'Trip', members: [] }),
    /invalid group record/,
  )
  assert.throws(
    () => mapExpense({ _id: 'e1', description: 'Tea', amount: '10' }),
    /invalid expense record/,
  )
  assert.throws(() => mapGroups({ data: [] }), /invalid group collection/)
  assert.throws(() => mapExpenses(null), /invalid expense collection/)
  assert.throws(
    () => mapSettlementSummary({ totalExpenses: 100 }),
    /invalid settlement summary/,
  )
  assert.throws(
    () =>
      mapSettlementSummary({
        totalExpenses: 100,
        sharePerPerson: 50,
        memberCount: 2,
        balances: [{ name: 'A', paid: 100, share: 50, balance: 50 }],
        settlements: [],
      }),
    /invalid settlement summary/,
  )
})
