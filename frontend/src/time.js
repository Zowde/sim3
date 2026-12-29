// Dates are 'YYYY-MM-DD' and times 'HH:MM', as in the API, so they compare as text.

const pad = (number) => String(number).padStart(2, '0')

export const toDateText = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

export const toTimeText = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`

export function toMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

export function addDays(dateText, days) {
  const [year, month, day] = dateText.split('-').map(Number)
  return toDateText(new Date(year, month - 1, day + days))
}

export function formatDate(dateText) {
  const [year, month, day] = dateText.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}
