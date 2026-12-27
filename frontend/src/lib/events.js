import { differenceInCalendarDays, format, isSameMonth, parseISO } from 'date-fns'

export const eventDays = (e) => [parseISO(e.starts_on), parseISO(e.ends_on)]

export function whenText(e) {
  const [a, b] = eventDays(e)
  if (e.date_tbc) return `${format(a, 'MMMM yyyy')} · dates to be confirmed`
  if (a.getTime() === b.getTime()) return format(a, 'EEE d MMM yyyy')
  if (isSameMonth(a, b)) return `${format(a, 'EEE d')} – ${format(b, 'EEE d MMM yyyy')}`
  return `${format(a, 'd MMM')} – ${format(b, 'd MMM yyyy')}`
}

export function countdown(e, from = new Date()) {
  const [a, b] = eventDays(e)
  if (e.date_tbc) {
    const months = (a.getFullYear() - from.getFullYear()) * 12 + a.getMonth() - from.getMonth()
    return months > 1 ? `in about ${months} months` : months === 1 ? 'next month' : months === 0 ? 'this month' : 'ended'
  }
  const start = differenceInCalendarDays(a, from)
  if (start > 1) return `in ${start} days`
  if (start === 1) return 'tomorrow'
  if (differenceInCalendarDays(b, from) >= 0) return start === 0 ? 'today' : 'on now'
  return 'ended'
}

export const onDay = (e, day) => {
  if (e.date_tbc) return false
  const [a, b] = eventDays(e)
  return differenceInCalendarDays(day, a) >= 0 && differenceInCalendarDays(b, day) >= 0
}

export const dayLabel = (e) => (e.date_tbc ? 'TBC' : format(parseISO(e.starts_on), 'd'))

export const KINDS = {
  event: { label: 'Event' },
  crusade: { label: 'Crusade' },
  main: { label: 'Main church event' },
}

export const dateTone = (e) => (e.kind === 'main' ? 'bg-flame-400 text-altar-900' : e.kind === 'crusade' ? 'bg-scripture-600 text-white' : e.all_branches ? 'bg-altar-700 text-white' : 'bg-flame-50 text-ink-900')
export const monthTone = (e) => (e.kind === 'main' ? 'text-altar-800' : e.kind === 'crusade' ? 'text-scripture-100' : e.all_branches ? 'text-flame-300' : 'text-flame-700')
