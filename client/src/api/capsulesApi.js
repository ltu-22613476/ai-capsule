// This file is the only place where the React frontend calls backend API routes.

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  })

  if (response.status === 401) {
    window.location.href = '/'
    throw new Error('Unauthorized')
  }

  const data = response.status === 204 ? null : await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(data?.error || `Request failed with status ${response.status}.`)
  }

  return data
}

export function getMe() {
  return requestJson('/api/me')
}

export function getCapsules() {
  return requestJson('/api/capsules')
}

export function createCapsule(capsule) {
  return requestJson('/api/capsules', { method: 'POST', body: JSON.stringify(capsule) })
}

export function updateCapsule(id, capsule) {
  return requestJson(`/api/capsules/${id}`, { method: 'PUT', body: JSON.stringify(capsule) })
}

export function deleteCapsule(id) {
  return requestJson(`/api/capsules/${id}`, { method: 'DELETE' })
}

export function logout() {
  return requestJson('/api/logout', { method: 'POST' })
}
