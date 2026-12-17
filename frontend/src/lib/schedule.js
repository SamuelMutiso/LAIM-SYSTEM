import { addDays, addMonths, differenceInCalendarDays, endOfMonth, startOfMonth } from 'date-fns'
import { MONTHLY_EVENTS, OFFERING_SERVICES, WEEKLY_PROGRAMME } from './constants'
import { toDate } from './utils'

export function firstWeekday(monthDate, weekday) {
  const s = startOfMonth(monthDate)
  return addDays(s, (weekday - s.getDay() + 7) % 7)
}

export function lastWeekday(monthDate, weekday) {
  const e = endOfMonth(monthDate)
  return addDays(e, -((e.getDay() - weekday + 7) % 7))
}

function dateForRule(rule, month) {
  if (rule === 'first-friday') return firstWeekday(month, 5)
  if (rule === 'last-monday') return lastWeekday(month, 1)
  return null
}

export function upcomingMonthly(from) {
  const base = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  return MONTHLY_EVENTS.map((ev) => {
    let d = dateForRule(ev.rule, base)
    if (d < base) d = dateForRule(ev.rule, addMonths(base, 1))
    return { ...ev, date: d, inDays: differenceInCalendarDays(d, base) }
  }).sort((a, b) => a.date - b.date)
}

export function monthlyInMonth(month) {
  return MONTHLY_EVENTS.map((ev) => ({ ...ev, date: dateForRule(ev.rule, month) }))
}

export function offeringServices(value) {
  const date = toDate(value)
  const time = (title) => WEEKLY_PROGRAMME.find((p) => p.title === title && p.day === date.getDay())?.time
  const weekly = OFFERING_SERVICES[date.getDay()].map((title) => ({ title, time: time(title) }))
  const monthly = monthlyInMonth(date)
    .filter((e) => differenceInCalendarDays(e.date, date) === 0)
    .map((e) => ({ title: e.title, time: `${e.time} · ${e.note}` }))
  return [...weekly, ...monthly]
}
