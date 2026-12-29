import { toTimeText } from '../time.js'

function getStatus({ orders, slot, isToday, now }) {
  if (slot) return { type: 'free', text: `Available ${slot.start_time}–${slot.end_time}` }
  if (isToday) {
    const time = toTimeText(now)
    const current = orders.find((o) => o.start_time <= time && time < o.end_time)
    if (current) return { type: 'busy', text: `Occupied now, until ${current.end_time}` }
  }
  if (orders.length === 0) return { type: 'free', text: 'Free all day' }
  return { type: 'partial', text: orders.length === 1 ? '1 order' : `${orders.length} orders` }
}

/** `orders` are this room's orders on the chosen date. */
export default function RoomCard({ room, orders, slot, isToday, isPast, now, onBook }) {
  const status = getStatus({ orders, slot, isToday, now })
  return (
    <li className={`room room-${status.type}`}>
      <p className="room-status">{status.text}</p>
      <h3>{room.name}</h3>
      <div className="muted">
        <p>{room.location}</p>
        <p>Up to {room.capacity} people</p>
      </div>
      <ul className="equipment" aria-label="Equipment">
        {room.equipment.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      {orders.length > 0 && (
        <p className="room-times">
          Occupied:{' '}
          {orders.map((order) => (
            <span key={order.id}>
              {order.start_time}–{order.end_time}
            </span>
          ))}
        </p>
      )}
      <button
        type="button"
        className="button button-primary"
        onClick={() => onBook(room)}
        disabled={isPast}
        aria-label={`Order ${room.name}`}
      >
        {isPast ? 'Date has passed' : 'Order room'}
      </button>
    </li>
  )
}
