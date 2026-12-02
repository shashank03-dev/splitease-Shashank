import test from 'node:test'
import assert from 'node:assert/strict'
import {
  normalizeAccountName,
  normalizeEmail,
  validateLoginForm,
  validateRegisterForm,
} from '../src/utils/authUtils.js'

test('normalizes account names and email addresses', () => {
  assert.equal(normalizeAccountName('  Shashank   Kumar '), 'Shashank Kumar')
  assert.equal(normalizeEmail('  SHASHANK@Example.COM '), 'shashank@example.com')
})

test('validates a correct login', () => {
  assert.deepEqual(
    validateLoginForm({ email: ' User@Example.com ', password: 'password123' }),
    {
      ok: true,
      values: { email: 'user@example.com', password: 'password123' },
    },
  )
})

test('rejects missing, malformed and short login fields', () => {
  assert.equal(validateLoginForm({ email: 'nope', password: 'x' }).field, 'email')
  assert.equal(validateLoginForm({ email: 'a@b.co' }).field, 'password')
})

test('validates registration and rejects mismatched passwords', () => {
  const valid = validateRegisterForm({
    name: ' Shashank ',
    email: ' USER@example.com ',
    password: 'password123',
    confirmPassword: 'password123',
  })

  assert.deepEqual(valid, {
    ok: true,
    values: {
      name: 'Shashank',
      email: 'user@example.com',
      password: 'password123',
    },
  })

  const mismatch = validateRegisterForm({
    name: 'Shashank',
    email: 'user@example.com',
    password: 'password123',
    confirmPassword: 'different',
  })

  assert.equal(mismatch.ok, false)
  assert.equal(mismatch.field, 'confirmPassword')
})

test('rejects short and overlong registration passwords', () => {
  const base = {
    name: 'Shashank',
    email: 'user@example.com',
    confirmPassword: 'x',
  }

  assert.equal(
    validateRegisterForm({ ...base, password: 'short' }).field,
    'password',
  )

  const longPassword = 'a'.repeat(73)
  assert.equal(
    validateRegisterForm({
      ...base,
      password: longPassword,
      confirmPassword: longPassword,
    }).field,
    'password',
  )
})
