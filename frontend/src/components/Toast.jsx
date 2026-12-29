import { useEffect } from 'react'

export default function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(onClose, 6000)
    return () => clearTimeout(timer)
  }, [toast, onClose])

  // The container is always present so screen readers announce new messages.
  return (
    <div className="toast-area" role="status">
      {toast && (
        <div className={`toast toast-${toast.type}`}>
          <span aria-hidden="true">{toast.type === 'success' ? '✓' : '!'}</span>
          <p>{toast.message}</p>
          <button type="button" onClick={onClose} aria-label="Close message">
            ×
          </button>
        </div>
      )}
    </div>
  )
}
