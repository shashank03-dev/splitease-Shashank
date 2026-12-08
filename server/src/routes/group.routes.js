import { Router } from 'express'
import {
  createGroup,
  deleteGroup,
  listGroups,
} from '../controllers/group.controller.js'
import {
  createGroupExpense,
  deleteGroupExpense,
  listGroupExpenses,
  updateGroupExpense,
} from '../controllers/expense.controller.js'
import { getGroupSettlements } from '../controllers/settlement.controller.js'
import { authenticate } from '../middleware/auth.middleware.js'

const router = Router()

// Every group and nested expense route is authenticated. Keeping the guard on
// the router, rather than on individual handlers, makes bypassing it unlikely.
router.use(authenticate)

router.get('/', listGroups)
router.post('/', createGroup)

// Group-scoped settlement summary. It is read-only and derived from the
// group's current members and expenses.
router.get('/:id/settlements', getGroupSettlements)

// Group-scoped expense collection.
router.get('/:id/expenses', listGroupExpenses)
router.post('/:id/expenses', createGroupExpense)
router.put('/:id/expenses/:expenseId', updateGroupExpense)
router.delete('/:id/expenses/:expenseId', deleteGroupExpense)

router.delete('/:id', deleteGroup)

export default router
