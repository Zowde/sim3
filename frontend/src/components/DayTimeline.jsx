import { toMinutes, toTimeText } from '../time.js'

const DAY_START = 8
const DAY_END = 20

/** One row per room on an hour axis. Colored blocks are occupied times. */
export default function DayTimeline({ rooms, orders, isToday, now }) {
  // Widen the axis when an order is outside the usual hours.
  const firstHour = Math.min(DAY_START, ...orders.map((o) => Math.floor(toMinutes(o.start_time) / 60)))
  const lastHour = Math.max(DAY_END, ...orders.map((o) => Math.ceil(toMinutes(o.end_time) / 60)))
  const span = (lastHour - firstHour) * 60
  const percent = (minutes) => `${((minutes - firstHour * 60) / span) * 100}%`

  const hours = Array.from({ length: lastHour - firstHour + 1 }, (_, i) => firstHour + i)
  const nowMinutes = toMinutes(toTimeText(now))
  const showNow = isToday && nowMinutes >= firstHour * 60 && nowMinutes <= lastHour * 60

  return (
    <>
      <p className="legend">
        <span className="swatch swatch-busy" aria-hidden="true" /> Occupied
        <span className="swatch swatch-free" aria-hidden="true" /> Free
        {showNow && (
          <>
            <span className="swatch swatch-now" aria-hidden="true" /> Now, {toTimeText(now)}
          </>
        )}
      </p>
      <div className="timeline-scroll" tabIndex={0} role="group" aria-label="Timeline, scrolls sideways">
        <div className="timeline">
          <div className="timeline-row timeline-axis" aria-hidden="true">
            <span className="timeline-room" />
            <div className="timeline-track">
              {hours.map((hour) => (
                <span key={hour} style={{ left: percent(hour * 60) }}>
                  {String(hour).padStart(2, '0')}:00
                </span>
              ))}
            </div>
          </div>
          {rooms.map((room) => (
            <div className="timeline-row" key={room.id}>
              <span className="timeline-room">{room.name}</span>
              <div className="timeline-track">
                {hours.map((hour) => (
                  <i key={hour} style={{ left: percent(hour * 60) }} />
                ))}
                {orders
                  .filter((order) => order.room_id === room.id)
                  .map((order) => {
                    const start = toMinutes(order.start_time)
                    const end = toMinutes(order.end_time)
                    const label = `${order.start_time}–${order.end_time} ${order.title}, ${order.organizer}`
                    return (
                      <div
                        key={order.id}
                        className="timeline-order"
                        title={label}
                        style={{ left: percent(start), width: `${((end - start) / span) * 100}%` }}
                      >
                        <span className="visually-hidden">{label}</span>
                        <span aria-hidden="true">{order.title}</span>
                      </div>
                    )
                  })}
                {showNow && <b style={{ left: percent(nowMinutes) }} />}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
