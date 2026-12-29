import { useState } from 'react'

const EMPTY = { participants: '', start_time: '', end_time: '' }

function findProblem({ participants, start_time, end_time }) {
  if (!participants && !start_time && !end_time) return 'Enter participants, a time range, or both.'
  if (Boolean(start_time) !== Boolean(end_time)) return 'Enter both a start and an end time.'
  if (start_time && end_time <= start_time) return 'End time must be later than start time.'
  return null
}

/** onSearch receives { participants, start_time, end_time }, or null when cleared. */
export default function RoomFilters({ onSearch, isActive }) {
  const [values, setValues] = useState(EMPTY)
  const [problem, setProblem] = useState(null)

  const change = (event) => setValues({ ...values, [event.target.name]: event.target.value })

  function submit(event) {
    event.preventDefault()
    const found = findProblem(values)
    setProblem(found)
    if (!found) onSearch({ ...values, participants: Number(values.participants) || null })
  }

  function clear() {
    setValues(EMPTY)
    setProblem(null)
    onSearch(null)
  }

  return (
    <form className="filters" onSubmit={submit} aria-label="Find a room">
      <label>
        Participants
        <input type="number" name="participants" min="1" max="1000" step="1" placeholder="Any" value={values.participants} onChange={change} />
      </label>
      <label>
        From
        <input type="time" name="start_time" value={values.start_time} onChange={change} />
      </label>
      <label>
        To
        <input type="time" name="end_time" value={values.end_time} onChange={change} />
      </label>
      <button type="submit" className="button button-primary">
        Find rooms
      </button>
      {isActive && (
        <button type="button" className="button" onClick={clear}>
          Clear
        </button>
      )}
      {problem && (
        <p className="form-error" role="alert">
          {problem}
        </p>
      )}
    </form>
  )
}
