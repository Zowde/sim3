export default function OrderList({ orders, onCancel }) {
  return (
    <ul className="orders">
      {orders.map((order) => (
        <li key={order.id}>
          <div>
            <p className="order-time">
              {order.start_time}–{order.end_time}
            </p>
            <h3>{order.title}</h3>
            <p className="muted">
              {order.room_name} · {order.organizer} · {order.participants}{' '}
              {order.participants === 1 ? 'person' : 'people'}
            </p>
          </div>
          <button
            type="button"
            className="button button-quiet"
            onClick={() => onCancel(order)}
            aria-label={`Cancel ${order.title}, ${order.start_time}`}
          >
            Cancel
          </button>
        </li>
      ))}
    </ul>
  )
}
