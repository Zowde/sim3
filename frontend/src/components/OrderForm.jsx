import { useState } from 'react'
import Dialog from './Dialog.jsx'

function findProblem(values) {
  if (!values.title.trim()) return 'Enter a meeting title.'
  if (!values.organizer.trim()) return 'Enter the organizer’s name.'
  if (values.end_time <= values.start_time) return 'End time must be later than start time.'
  return null
}

/** onSubmit returns an error message, or null when the order was saved. */
export default function OrderForm({ room, initial, today, onSubmit, onClose }) {
  const [values, setValues] = useState({ title: '', organizer: '', ...initial })
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  const field = (name) => ({
    name,
    value: values[name],
    required: true,
    onChange: (event) => setValues({ ...values, [name]: event.target.value }),
  })

  async function submit(event) {
    event.preventDefault()
    const problem = findProblem(values)
    setError(problem)
    if (problem || saving) return
    setSaving(true)
    const failure = await onSubmit({
      ...values,
      room_id: room.id,
      participants: Number(values.participants),
    })
    // On success the parent removes this form.
    if (failure) {
      setError(failure)
      setSaving(false)
    }
  }

  return (
    <Dialog title={`Order ${room.name}`} busy={saving} onClose={onClose}>
      <p className="muted">
        {room.location} · Up to {room.capacity} people
      </p>
      <form className="order-form" onSubmit={submit}>
        <label>
          Meeting title
          <input type="text" maxLength="100" {...field('title')} />
        </label>
        <label>
          Organizer name
          <input type="text" maxLength="100" autoComplete="name" {...field('organizer')} />
        </label>
        <div className="form-row">
          <label>
            Participants
            <input type="number" min="1" max={room.capacity} step="1" {...field('participants')} />
          </label>
          <label>
            Date
            <input type="date" min={today} max="2100-12-31" {...field('date')} />
          </label>
        </div>
        <div className="form-row">
          <label>
            Start time
            <input type="time" {...field('start_time')} />
          </label>
          <label>
            End time
            <input type="time" {...field('end_time')} />
          </label>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" className="button" onClick={onClose} disabled={saving}>
            Close
          </button>
          <button type="submit" className="button button-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Create order'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
