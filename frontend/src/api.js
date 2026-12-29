// Every call to the server goes through this file.

async function request(path, options) {
  let response
  try {
    response = await fetch(path, options)
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Cannot reach the server. Check that it is running and try again.')
  }
  if (response.status === 204) return null

  // The body is not JSON when, for example, a proxy answers instead of the API.
  const body = await response.json().catch(() => null)
  if (!response.ok || body === null) {
    const message = typeof body?.detail === 'string' ? body.detail : null
    throw new Error(message ?? 'The server had a problem. Please try again.')
  }
  return body
}

// URLSearchParams encodes the values, so user input cannot change the address.
const query = (params) => new URLSearchParams(params).toString()

export const getOrders = (date, signal) => request(`/api/orders?${query({ date })}`, { signal })

export const getDashboard = (date, signal) =>
  request(`/api/dashboard?${query({ date })}`, { signal })

/** With a slot: rooms free for all of it. Without: every room that is big enough. */
export function getRooms({ participants, slot }, signal) {
  const params = participants ? { participants } : {}
  if (!slot) return request(`/api/rooms?${query(params)}`, { signal })
  return request(`/api/rooms/available?${query({ ...params, ...slot })}`, { signal })
}

export const createOrder = (order) =>
  request('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(order),
  })

export const cancelOrder = (id) => request(`/api/orders/${id}`, { method: 'DELETE' })
