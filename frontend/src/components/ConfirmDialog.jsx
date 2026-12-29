import Dialog from './Dialog.jsx'
import { formatDate } from '../time.js'

export default function ConfirmDialog({ order, busy, onConfirm, onClose }) {
  return (
    <Dialog title="Cancel this order?" busy={busy} onClose={onClose}>
      <p>
        <strong>{order.title}</strong> in {order.room_name}, {formatDate(order.date)},{' '}
        {order.start_time}–{order.end_time}, ordered by {order.organizer}.
      </p>
      <p className="muted">The room becomes free for others. This cannot be undone.</p>
      <div className="dialog-actions">
        <button type="button" className="button" onClick={onClose} disabled={busy}>
          Keep order
        </button>
        <button type="button" className="button button-danger" onClick={onConfirm} disabled={busy}>
          {busy ? 'Cancelling…' : 'Yes, cancel order'}
        </button>
      </div>
    </Dialog>
  )
}
