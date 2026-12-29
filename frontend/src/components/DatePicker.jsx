import { addDays } from '../time.js'

export default function DatePicker({ date, today, onChange }) {
  return (
    <div className="date-picker">
      <button type="button" className="button" onClick={() => onChange(addDays(date, -1))} aria-label="Previous day">
        ‹
      </button>
      <input
        type="date"
        aria-label="Chosen date"
        value={date}
        min="2000-01-01"
        max="2100-12-31"
        // Clearing the field, or typing half a year, is not a usable date.
        onChange={(event) => event.target.validity.valid && event.target.value && onChange(event.target.value)}
      />
      <button type="button" className="button" onClick={() => onChange(addDays(date, 1))} aria-label="Next day">
        ›
      </button>
      <button type="button" className="button" onClick={() => onChange(today)} disabled={date === today}>
        Today
      </button>
    </div>
  )
}
