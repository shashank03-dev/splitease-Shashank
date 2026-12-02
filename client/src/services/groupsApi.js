import { mapGroup, mapGroups } from '../utils/apiMappers'
import { apiRequest } from './apiClient'

/** GET /api/groups - only the authenticated user's groups are returned. */
export async function fetchGroups({ signal } = {}) {
  const payload = await apiRequest('/groups', { signal })

  return mapGroups(payload.data)
}

/** POST /api/groups - the server ignores any owner field and uses the JWT. */
export async function createGroup({ name, members }) {
  const payload = await apiRequest('/groups', {
    method: 'POST',
    body: { name, members },
  })

  return mapGroup(payload.data)
}

/** DELETE /api/groups/:id - also deletes the group's expenses on the server. */
export async function deleteGroup(groupId) {
  const payload = await apiRequest(`/groups/${encodeURIComponent(groupId)}`, {
    method: 'DELETE',
  })

  return payload.data ?? null
}
