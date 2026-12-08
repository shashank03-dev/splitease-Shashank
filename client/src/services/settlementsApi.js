import { mapSettlementSummary } from '../utils/apiMappers'
import { apiRequest } from './apiClient'

/** GET /api/groups/:id/settlements - the server-calculated payment plan. */
export async function fetchGroupSettlements(groupId, { signal } = {}) {
  const payload = await apiRequest(
    `/groups/${encodeURIComponent(groupId)}/settlements`,
    { signal },
  )

  return mapSettlementSummary(payload.data)
}
