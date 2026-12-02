import test from 'node:test'
import assert from 'node:assert/strict'
import {
  mapExpense,
  mapExpenses,
  mapGroup,
  mapGroups,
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
})
