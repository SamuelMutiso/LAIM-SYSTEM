import { differenceInCalendarDays, format, isSameMonth, parseISO } from 'date-fns'

export const eventDays = (e) => [parseISO(e.starts_on), parseISO(e.ends_on)]

export function whenText(e) {
  const [a, b] = eventDays(e)
  if (a.getTime() === b.getTime()) return format(a, 'EEE d MMM yyyy')
  if (isSameMonth(a, b)) return `${format(a, 'EEE d')} – ${format(b, 'EEE d MMM yyyy')}`
  return `${format(a, 'd MMM')} – ${format(b, 'd MMM yyyy')}`
}

export function countdown(e, from = new Date()) {
  const [a, b] = eventDays(e)
  const start = differenceInCalendarDays(a, from)
  if (start > 1) return `in ${start} days`
  if (start === 1) return 'tomorrow'
  if (differenceInCalendarDays(b, from) >= 0) return start === 0 ? 'today' : 'on now'
  return 'ended'
}

export const onDay = (e, day) => {
  const [a, b] = eventDays(e)
  return differenceInCalendarDays(day, a) >= 0 && differenceInCalendarDays(b, day) >= 0
}
