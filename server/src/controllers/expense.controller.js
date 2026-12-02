import Expense, {
  MAX_DESCRIPTION_LENGTH,
} from '../models/expense.model.js'
import {
  findOwnedGroupOrThrow,
  resolveGroupMember,
} from '../services/group.service.js'
import { ApiError } from '../utils/apiError.js'
import { isObjectId } from '../utils/objectId.js'

function hasAtMostTwoDecimalPlaces(value) {
  return Math.abs(value * 100 - Math.round(value * 100)) < 1e-6
}

function normalizeDescription(value) {
  return value.trim().replace(/\s+/g, ' ')
}

function validateExpenseBody(body) {
  const input = body && typeof body === 'object' ? body : {}
  const errors = []

  let description
  let amount
  let paidBy
  let date

  if (
    typeof input.description !== 'string' ||
    input.description.trim() === ''
  ) {
    errors.push({
      field: 'description',
      message: 'Description is required.',
    })
  } else if (
    normalizeDescription(input.description).length > MAX_DESCRIPTION_LENGTH
  ) {
    errors.push({
      field: 'description',
      message: `Description must be at most ${MAX_DESCRIPTION_LENGTH} characters.`,
    })
  } else {
    description = normalizeDescription(input.description)
  }

  if (typeof input.amount !== 'number' || !Number.isFinite(input.amount)) {
    errors.push({
      field: 'amount',
      message: 'Amount must be a number.',
    })
  } else if (input.amount <= 0) {
    errors.push({
      field: 'amount',
      message: 'Amount must be greater than 0.',
    })
  } else if (!hasAtMostTwoDecimalPlaces(input.amount)) {
    errors.push({
      field: 'amount',
      message: 'Amount can have at most 2 decimal places.',
    })
  } else {
    amount = input.amount
  }

  if (
    input.paidBy === undefined ||
    input.paidBy === null ||
    (typeof input.paidBy === 'string' && input.paidBy.trim() === '')
  ) {
    errors.push({
      field: 'paidBy',
      message: 'paidBy is required.',
    })
  } else if (typeof input.paidBy !== 'string') {
    errors.push({
      field: 'paidBy',
      message: 'paidBy must be a member name.',
    })
  } else {
    paidBy = input.paidBy.trim()
  }

  if (input.date !== undefined && input.date !== null && input.date !== '') {
    const parsedDate = new Date(input.date)

    if (Number.isNaN(parsedDate.getTime())) {
      errors.push({
        field: 'date',
        message: 'date must be a valid date.',
      })
    } else {
      date = parsedDate
    }
  }

  return {
    errors,
    values: { description, amount, paidBy, date },
  }
}

function invalidPayerError() {
  return new ApiError(400, 'Validation failed.', [
    {
      field: 'paidBy',
      message: 'paidBy must be one of the group members.',
    },
  ])
}

/**
 * Find one expense inside an already-verified group. The group filter is what
 * stops a valid expense id from another group being read or changed.
 */
async function findGroupExpenseOrThrow(group, expenseId) {
  if (!isObjectId(expenseId)) {
    throw new ApiError(404, 'Expense not found.')
  }

  const expense = await Expense.findOne({
    _id: expenseId,
    group: group._id,
  })

  if (!expense) {
    throw new ApiError(404, 'Expense not found.')
  }

  return expense
}

/**
 * GET /api/groups/:id/expenses
 * Verifies ownership first, then returns only that group's expenses.
 */
export async function listGroupExpenses(req, res) {
  const group = await findOwnedGroupOrThrow(req.params.id, req.user._id)
  const expenses = await Expense.find({ group: group._id })
    .sort({ date: -1, createdAt: -1, _id: -1 })
    .lean()

  res.status(200).json({
    success: true,
    count: expenses.length,
    data: expenses,
  })
}

/**
 * POST /api/groups/:id/expenses
 * The payer must be one of the group's embedded member names.
 */
export async function createGroupExpense(req, res) {
  const group = await findOwnedGroupOrThrow(req.params.id, req.user._id)
  const { errors, values } = validateExpenseBody(req.body)

  if (errors.length > 0) {
    throw new ApiError(400, 'Validation failed.', errors)
  }

  const payerName = resolveGroupMember(group, values.paidBy)

  if (!payerName) {
    throw invalidPayerError()
  }

  const expense = await Expense.create({
    description: values.description,
    amount: values.amount,
    paidBy: payerName,
    group: group._id,
    ...(values.date ? { date: values.date } : {}),
  })

  res.status(201).json({
    success: true,
    message: 'Expense created.',
    data: expense,
  })
}

/**
 * PUT /api/groups/:id/expenses/:expenseId
 * Replaces the editable fields after verifying ownership and membership.
 */
export async function updateGroupExpense(req, res) {
  const group = await findOwnedGroupOrThrow(req.params.id, req.user._id)
  const expense = await findGroupExpenseOrThrow(group, req.params.expenseId)
  const { errors, values } = validateExpenseBody(req.body)

  if (errors.length > 0) {
    throw new ApiError(400, 'Validation failed.', errors)
  }

  const payerName = resolveGroupMember(group, values.paidBy)

  if (!payerName) {
    throw invalidPayerError()
  }

  expense.description = values.description
  expense.amount = values.amount
  expense.paidBy = payerName

  if (values.date) {
    expense.date = values.date
  }

  await expense.save()

  res.status(200).json({
    success: true,
    message: 'Expense updated.',
    data: expense,
  })
}

/**
 * DELETE /api/groups/:id/expenses/:expenseId
 * Both the group and the expense lookup are ownership-scoped.
 */
export async function deleteGroupExpense(req, res) {
  const group = await findOwnedGroupOrThrow(req.params.id, req.user._id)
  const expense = await findGroupExpenseOrThrow(group, req.params.expenseId)

  await expense.deleteOne()

  res.status(200).json({
    success: true,
    message: 'Expense deleted.',
    data: { _id: expense._id, group: group._id },
  })
}
