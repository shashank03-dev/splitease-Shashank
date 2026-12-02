import { mapExpense, mapExpenses } from '../utils/apiMappers'
import { apiRequest } from './apiClient'

function groupPath(groupId) {
  return `/groups/${encodeURIComponent(groupId)}/expenses`
}

/** GET /api/groups/:id/expenses - newest first. */
export async function fetchGroupExpenses(groupId, { signal } = {}) {
  const payload = await apiRequest(groupPath(groupId), { signal })

  return mapExpenses(payload.data)
}

/** POST /api/groups/:id/expenses */
export async function createGroupExpense(groupId, { description, amount, paidBy }) {
  const payload = await apiRequest(groupPath(groupId), {
    method: 'POST',
    body: { description, amount, paidBy },
  })

  return mapExpense(payload.data)
}

/** PUT /api/groups/:id/expenses/:expenseId */
export async function updateGroupExpense(
  groupId,
  expenseId,
  { description, amount, paidBy },
) {
  const payload = await apiRequest(
    `${groupPath(groupId)}/${encodeURIComponent(expenseId)}`,
    {
      method: 'PUT',
      body: { description, amount, paidBy },
    },
  )

  return mapExpense(payload.data)
}

/** DELETE /api/groups/:id/expenses/:expenseId */
export async function deleteGroupExpense(groupId, expenseId) {
  const payload = await apiRequest(
    `${groupPath(groupId)}/${encodeURIComponent(expenseId)}`,
    { method: 'DELETE' },
  )

  return payload.data ?? null
}
