import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.jsx'
import { addDays, toDateText } from './time.js'

const today = toDateText(new Date())
const tomorrow = addDays(today, 1)
const ROOMS = [
  { id: 1, name: 'Jerusalem', capacity: 4, location: 'Floor 1', equipment: ['Whiteboard'] },
  { id: 2, name: 'Masada', capacity: 30, location: 'Floor 4', equipment: ['Projector'] },
]

let server // a small stand-in for the backend

const reply = (status, body) => ({ ok: status < 400, status, json: async () => body })

function handle(url, { method = 'GET', body } = {}) {
  const { pathname, searchParams } = new URL(url, 'http://localhost')
  server.calls.push(`${method} ${url}`)
  if (server.failWith && (server.failOn ?? method) === method) return reply(...server.failWith)

  if (method === 'POST') {
    const order = { ...JSON.parse(body), id: 100, room_name: 'Jerusalem' }
    server.orders.push(order)
    return reply(201, order)
  }
  if (method === 'DELETE') {
    server.orders = server.orders.filter((o) => !pathname.endsWith(`/${o.id}`))
    return reply(204)
  }
  const orders = server.orders.filter((o) => o.date === searchParams.get('date'))
  if (pathname === '/api/orders') return reply(200, orders)
  if (pathname === '/api/dashboard') {
    return reply(200, { total_rooms: 2, total_orders: orders.length, rooms_with_orders: 0, total_hours: 0 })
  }
  const participants = Number(searchParams.get('participants') ?? 1)
  return reply(200, ROOMS.filter((r) => r.capacity >= participants))
}

beforeEach(() => {
  server = {
    calls: [],
    orders: [
      {
        id: 7, room_id: 2, room_name: 'Masada', title: 'Company update', organizer: 'Ron',
        participants: 20, date: today, start_time: '10:00', end_time: '11:00',
      },
    ],
  }
  vi.stubGlobal('fetch', vi.fn(async (url, options) => handle(url, options)))
})
afterEach(() => vi.unstubAllGlobals())

const ordersPanel = () => within(screen.getByRole('region', { name: 'Orders' }))
const orderCount = () => screen.getByText('Orders this day').nextSibling

async function fillOrderForm(user) {
  await user.click(await screen.findByRole('button', { name: 'Order Jerusalem' }))
  await user.type(screen.getByLabelText('Meeting title'), 'Planning')
  await user.type(screen.getByLabelText('Organizer name'), 'Dana')
  await user.type(screen.getByLabelText('Participants', { selector: 'dialog input' }), '3')
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: tomorrow } })
  fireEvent.change(screen.getByLabelText('Start time'), { target: { value: '10:00' } })
  fireEvent.change(screen.getByLabelText('End time'), { target: { value: '11:00' } })
}

test('shows a loading state, then rooms with their details', async () => {
  render(<App />)
  expect(screen.getByText(/Loading rooms/)).toBeInTheDocument()
  const card = (await screen.findByRole('heading', { name: 'Jerusalem' })).closest('li')
  expect(card).toHaveTextContent('Floor 1')
  expect(card).toHaveTextContent('Up to 4 people')
  expect(card).toHaveTextContent('Whiteboard')
  expect(card).toHaveTextContent('Free all day')
})

test('a new order appears without reloading the page', async () => {
  const user = userEvent.setup()
  render(<App />)
  await fillOrderForm(user)
  await user.click(screen.getByRole('button', { name: 'Create order' }))

  expect(await screen.findByText(/Jerusalem is ordered for 10:00–11:00/)).toBeInTheDocument()
  expect(await ordersPanel().findByText('Planning')).toBeInTheDocument()
  await waitFor(() => expect(orderCount()).toHaveTextContent('1'))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('a rejected order keeps the form open with the typed data', async () => {
  const user = userEvent.setup()
  render(<App />)
  await fillOrderForm(user)
  server.failOn = 'POST'
  server.failWith = [409, { detail: 'Jerusalem is already ordered.' }]
  await user.click(screen.getByRole('button', { name: 'Create order' }))

  expect(await screen.findByText('Jerusalem is already ordered.')).toBeInTheDocument()
  expect(screen.getByLabelText('Meeting title')).toHaveValue('Planning')
  expect(screen.getByRole('button', { name: 'Create order' })).toBeEnabled()
})

test('an end time before the start time is not sent to the server', async () => {
  const user = userEvent.setup()
  render(<App />)
  await fillOrderForm(user)
  fireEvent.change(screen.getByLabelText('End time'), { target: { value: '09:00' } })
  await user.click(screen.getByRole('button', { name: 'Create order' }))

  expect(screen.getByText('End time must be later than start time.')).toBeInTheDocument()
  expect(server.calls.some((call) => call.startsWith('POST'))).toBe(false)
})

test('cancelling needs confirmation and then updates the page', async () => {
  const user = userEvent.setup()
  render(<App />)
  const cancelButton = await screen.findByRole('button', { name: /Cancel Company update/ })

  await user.click(cancelButton)
  await user.click(screen.getByRole('button', { name: 'Keep order' }))
  expect(server.calls.some((call) => call.startsWith('DELETE'))).toBe(false)

  await user.click(cancelButton)
  await user.click(screen.getByRole('button', { name: 'Yes, cancel order' }))
  expect(await screen.findByText(/No orders on this date/)).toBeInTheDocument()
  expect(screen.getByText(/was cancelled/)).toBeInTheDocument()
  await waitFor(() => expect(orderCount()).toHaveTextContent('0'))
})

test('a failed cancel shows an error and keeps the order', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /Cancel Company update/ }))
  server.failOn = 'DELETE'
  server.failWith = [500, { detail: 'Something went wrong.' }]
  await user.click(screen.getByRole('button', { name: 'Yes, cancel order' }))

  expect(await screen.findByText(/The order was not cancelled/)).toBeInTheDocument()
  expect(ordersPanel().getByText('Company update')).toBeInTheDocument()
})

test('searches free rooms by participants, date and time', async () => {
  const user = userEvent.setup()
  render(<App />)
  await screen.findByRole('heading', { name: 'Jerusalem' })
  await user.type(screen.getByLabelText('Participants'), '10')
  fireEvent.change(screen.getByLabelText('From'), { target: { value: '12:00' } })
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '13:00' } })
  await user.click(screen.getByRole('button', { name: 'Find rooms' }))

  expect(await screen.findByText('Available 12:00–13:00')).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Jerusalem' })).not.toBeInTheDocument()
  expect(server.calls).toContain(
    `GET /api/rooms/available?participants=10&date=${today}&start_time=12%3A00&end_time=13%3A00`,
  )
})

test('explains when no room matches', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.type(await screen.findByLabelText('Participants'), '500')
  await user.click(screen.getByRole('button', { name: 'Find rooms' }))
  expect(await screen.findByText(/No room matches/)).toBeInTheDocument()
})

test('shows load errors and can try again', async () => {
  const user = userEvent.setup()
  server.failWith = [500, { detail: 'Something went wrong.' }]
  render(<App />)
  expect(await screen.findByText(/Could not load orders/)).toBeInTheDocument()

  server.failWith = null
  await user.click(ordersPanel().getByRole('button', { name: 'Try again' }))
  expect(await ordersPanel().findByText('Company update')).toBeInTheDocument()
})

test('text that looks like HTML is shown as plain text', async () => {
  server.orders[0].title = '<img src=x onerror=alert(1)>'
  const { container } = render(<App />)
  expect(await ordersPanel().findByText('<img src=x onerror=alert(1)>')).toBeInTheDocument()
  expect(container.querySelector('img')).toBeNull()
})
