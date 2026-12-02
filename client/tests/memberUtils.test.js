import test from 'node:test'
import assert from 'node:assert/strict'
import {
  getInitials,
  MAX_GROUP_SIZE,
  MAX_MEMBER_NAME_LENGTH,
  normalizeName,
  validateGroupForm,
} from '../src/utils/memberUtils.js'

test('normalizes repeated and surrounding whitespace in member names', () => {
  assert.equal(normalizeName('  Aman   Kumar  '), 'Aman Kumar')
  assert.equal(normalizeName(null), '')
  assert.equal(normalizeName(undefined), '')
})

test('accepts a valid group and returns normalized values', () => {
  assert.deepEqual(
    validateGroupForm({
      name: '  Goa   Trip ',
      members: [' Shashank ', 'Riya'],
    }),
    {
      ok: true,
      values: {
        name: 'Goa Trip',
        members: ['Shashank', 'Riya'],
      },
    },
  )
})

test('rejects an empty group name', () => {
  const result = validateGroupForm({ name: '   ', members: ['A', 'B'] })

  assert.equal(result.ok, false)
  assert.equal(result.field, 'name')
})

test('rejects too few, too many, blank, duplicate and overlong members', () => {
  assert.equal(
    validateGroupForm({ name: 'Trip', members: ['A'] }).field,
    'members',
  )

  const tooMany = Array.from({ length: MAX_GROUP_SIZE + 1 }, (_, index) =>
    `Person ${index}`,
  )
  assert.equal(validateGroupForm({ name: 'Trip', members: tooMany }).ok, false)

  const blank = validateGroupForm({ name: 'Trip', members: ['A', '  '] })
  assert.equal(blank.ok, false)
  assert.equal(blank.memberIndex, 1)

  const duplicate = validateGroupForm({
    name: 'Trip',
    members: ['Riya', ' RIYA '],
  })
  assert.equal(duplicate.ok, false)
  assert.match(duplicate.message, /appears twice/)

  const overlong = validateGroupForm({
    name: 'Trip',
    members: ['A', 'a'.repeat(MAX_MEMBER_NAME_LENGTH + 1)],
  })
  assert.equal(overlong.ok, false)
})

test('derives initials for one, two, and many-word names', () => {
  assert.equal(getInitials('Aman'), 'AM')
  assert.equal(getInitials('Aman Kumar'), 'AK')
  assert.equal(getInitials('Aman Kumar Singh'), 'AS')
  assert.equal(getInitials('   '), '?')
})
