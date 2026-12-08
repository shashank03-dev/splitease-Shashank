import Expense from '../models/expense.model.js'
import { findOwnedGroupOrThrow } from '../services/group.service.js'
import { calculateSettlements } from '../services/settlement.service.js'

/**
 * GET /api/groups/:id/settlements
 *
 * The ownership gate runs before any expense query, so another user's group id
 * returns 404 exactly like a missing group. The response contains only the
 * signed-in owner's group name, member names, balances, and payment plan.
 */
export async function getGroupSettlements(req, res) {
  const group = await findOwnedGroupOrThrow(req.params.id, req.user._id)
  const expenses = await Expense.find({ group: group._id })
    .select('amount paidBy')
    .lean()
  const summary = calculateSettlements(group.members, expenses)

  res.status(200).json({
    success: true,
    data: {
      group: {
        _id: group._id,
        name: group.name,
        members: group.members,
      },
      ...summary,
    },
  })
}
