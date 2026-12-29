import Loadable from './Loadable.jsx'

const METRICS = [
  ['total_rooms', 'Meeting rooms'],
  ['total_orders', 'Orders this day'],
  ['rooms_with_orders', 'Rooms with an order'],
  ['total_hours', 'Meeting hours'],
]

export default function Dashboard({ request }) {
  return (
    <section aria-label="Day summary" className="dashboard">
      <Loadable request={request} label="the summary">
        <dl className="metrics">
          {METRICS.map(([key, label]) => (
            <div key={key}>
              <dt>{label}</dt>
              <dd>{request.data?.[key]}</dd>
            </div>
          ))}
        </dl>
      </Loadable>
    </section>
  )
}
