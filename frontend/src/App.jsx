import { useCallback, useState } from 'react'
import { cancelOrder, createOrder, getDashboard, getOrders, getRooms } from './api.js'
import ConfirmDialog from './components/ConfirmDialog.jsx'
import Dashboard from './components/Dashboard.jsx'
import DatePicker from './components/DatePicker.jsx'
import DayTimeline from './components/DayTimeline.jsx'
import Loadable from './components/Loadable.jsx'
import OrderForm from './components/OrderForm.jsx'
import OrderList from './components/OrderList.jsx'
import RoomCard from './components/RoomCard.jsx'
import RoomFilters from './components/RoomFilters.jsx'
import Toast from './components/Toast.jsx'
import { useApi } from './hooks/useApi.js'
import { useNow } from './hooks/useNow.js'
import { formatDate, toDateText } from './time.js'

/** Combine two requests, for a section that needs both. */
const both = (a, b) => ({
  loading: a.loading || b.loading,
  error: a.error ?? b.error,
  retry: () => {
    if (a.error) a.retry()
    if (b.error) b.retry()
  },
})

export default function App() {
  const now = useNow()
  const today = toDateText(now)
  const [date, setDate] = useState(today)
  const [search, setSearch] = useState(null)
  const [roomToOrder, setRoomToOrder] = useState(null)
  const [orderToCancel, setOrderToCancel] = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const [toast, setToast] = useState(null)
  const closeToast = useCallback(() => setToast(null), [])

  const slot = search?.start_time
    ? { date, start_time: search.start_time, end_time: search.end_time }
    : null

  const allRooms = useApi(getRooms, {})
  const foundRooms = useApi(getRooms, { participants: search?.participants, slot })
  const orders = useApi(getOrders, date)
  const dashboard = useApi(getDashboard, date)

  const isToday = date === today
  const isPast = date < today

  function refresh() {
    foundRooms.reload()
    orders.reload()
    dashboard.reload()
  }

  async function saveOrder(values) {
    try {
      const created = await createOrder(values)
      setRoomToOrder(null)
      setDate(created.date) // show the day the new order is on
      setToast({
        type: 'success',
        message: `${created.room_name} is ordered for ${created.start_time}–${created.end_time}.`,
      })
      return null
    } catch (error) {
      return error.message
    } finally {
      // Also after a failure: someone else may have taken the room meanwhile.
      refresh()
    }
  }

  async function confirmCancel() {
    setCancelling(true)
    try {
      await cancelOrder(orderToCancel.id)
      setToast({ type: 'success', message: `“${orderToCancel.title}” was cancelled.` })
    } catch (error) {
      setToast({ type: 'error', message: `The order was not cancelled. ${error.message}` })
    } finally {
      setCancelling(false)
      setOrderToCancel(null)
      refresh()
    }
  }

  return (
    <>
      <header className="page-header">
        <div>
          <p className="brand">Smart Meeting Room</p>
          <h1>{formatDate(date)}</h1>
        </div>
        <DatePicker date={date} today={today} onChange={setDate} />
      </header>

      <main>
        <Dashboard request={dashboard} />

        <section className="panel" aria-labelledby="timeline-title">
          <h2 id="timeline-title">Day at a glance</h2>
          <Loadable request={both(allRooms, orders)} label="the timeline">
            <DayTimeline rooms={allRooms.data} orders={orders.data} isToday={isToday} now={now} />
          </Loadable>
        </section>

        <div className="columns">
          <section aria-labelledby="rooms-title">
            <h2 id="rooms-title">{slot ? 'Available rooms' : 'Rooms'}</h2>
            <RoomFilters onSearch={setSearch} isActive={search !== null} />
            <Loadable
              request={both(foundRooms, orders)}
              label="rooms"
              isEmpty={foundRooms.data?.length === 0}
              empty="No room matches. Try fewer participants, another time or another date."
            >
              <ul className="rooms">
                {foundRooms.data?.map((room) => (
                  <RoomCard
                    key={room.id}
                    room={room}
                    orders={orders.data?.filter((order) => order.room_id === room.id) ?? []}
                    slot={slot}
                    isToday={isToday}
                    isPast={isPast}
                    now={now}
                    onBook={setRoomToOrder}
                  />
                ))}
              </ul>
            </Loadable>
          </section>

          <section className="panel" aria-labelledby="orders-title">
            <h2 id="orders-title">Orders</h2>
            <Loadable
              request={orders}
              label="orders"
              isEmpty={orders.data?.length === 0}
              empty="No orders on this date. Every room is free."
            >
              <OrderList orders={orders.data} onCancel={setOrderToCancel} />
            </Loadable>
          </section>
        </div>
      </main>

      {roomToOrder && (
        <OrderForm
          room={roomToOrder}
          today={today}
          initial={{
            date,
            participants: search?.participants ?? '',
            start_time: search?.start_time ?? '',
            end_time: search?.end_time ?? '',
          }}
          onSubmit={saveOrder}
          onClose={() => setRoomToOrder(null)}
        />
      )}
      {orderToCancel && (
        <ConfirmDialog
          order={orderToCancel}
          busy={cancelling}
          onConfirm={confirmCancel}
          onClose={() => setOrderToCancel(null)}
        />
      )}
      <Toast toast={toast} onClose={closeToast} />
    </>
  )
}
