/** Shows the loading, error or empty state of a request, or else its content. */
export default function Loadable({ request, label, isEmpty, empty, children }) {
  if (request.loading) {
    return (
      <p className="state" role="status">
        <span className="spinner" aria-hidden="true" /> Loading {label}…
      </p>
    )
  }
  if (request.error) {
    return (
      <div className="state state-error" role="alert">
        <p>
          Could not load {label}. {request.error}
        </p>
        <button type="button" className="button" onClick={request.retry}>
          Try again
        </button>
      </div>
    )
  }
  if (isEmpty) return <div className="state">{empty}</div>
  return children
}
