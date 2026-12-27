import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'
import { ArrowRight, CalendarHeart, Star } from 'lucide-react'
import { Events } from '../api/services'
import { useApi } from '../app/hooks'
import { selectBranchParam } from '../app/store'
import { Card } from './ui'
import EventBadge from './EventBadge'
import { countdown, dateTone, dayLabel, monthTone, whenText } from '../lib/events'
import { cx, money, today } from '../lib/utils'

export default function ComingUp({ className }) {
  const branch_id = useSelector(selectBranchParam)
  const t = today()
  const range = { from: format(t, 'yyyy-MM-dd'), to: format(addDays(t, 366), 'yyyy-MM-dd') }
  const { data } = useApi(() => Events.list({ ...range, branch_id }), [branch_id, range.from])
  if (!data) return null
  const away = (e) => differenceInCalendarDays(parseISO(e.starts_on), t)
  const mains = data.filter((e) => e.kind === 'main').slice(0, 2)
  const soon = data.filter((e) => e.kind !== 'main' && (away(e) <= 7 || (e.kind === 'crusade' && away(e) <= 60)))
  return (
    <Card className={cx('overflow-hidden', className)}>
      <div className="flex items-center justify-between border-b border-ink-100 px-5 py-3.5">
        <div className="flex items-center gap-2 font-display font-semibold text-ink-900">
          <CalendarHeart className="h-4 w-4 text-flame-500" /> Coming up
        </div>
        <Link to="/calendar" className="inline-flex items-center gap-1 text-sm font-semibold text-altar-700 hover:text-altar-900">
          Calendar <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      {mains.map((e) => (
        <Link key={e.id} to={`/calendar?event=${e.id}`} className="relative block overflow-hidden bg-gradient-to-br from-altar-900 to-altar-700 px-5 py-4 text-white">
          <div className="absolute inset-0 bg-flame-glow opacity-50" />
          <div className="relative flex items-center gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-flame-400 text-center leading-none text-altar-900">
              <div>
                <div className="text-[10px] font-bold uppercase">{format(parseISO(e.starts_on), 'MMM')}</div>
                <div className={cx('font-display font-bold', e.date_tbc ? 'text-sm' : 'text-xl')}>{dayLabel(e)}</div>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.14em] text-flame-300">
                <Star className="h-3 w-3 fill-current" /> Main event · {countdown(e, t)}
              </div>
              <div className="font-display text-lg font-bold leading-tight">{e.title}</div>
              <div className="text-xs text-altar-100">
                {whenText(e)}
                {e.target ? ` · target ${money(e.target)}` : ''}
              </div>
            </div>
          </div>
        </Link>
      ))}
      <div className="divide-y divide-ink-100">
        {!soon.length && <div className="px-5 py-3.5 text-sm text-ink-500">No other events in the next 7 days.</div>}
        {soon.map((e) => (
          <Link key={e.id} to={`/calendar?event=${e.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-ink-50">
            <div className={cx('grid h-12 w-12 shrink-0 place-items-center rounded-xl text-center leading-none', dateTone(e))}>
              <div>
                <div className={cx('text-[10px] font-bold uppercase', monthTone(e))}>{format(parseISO(e.starts_on), 'MMM')}</div>
                <div className={cx('font-display font-bold', e.date_tbc ? 'text-xs' : 'text-lg')}>{dayLabel(e)}</div>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold text-ink-900">{e.title}</div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-500">
                <EventBadge event={e} />
                {e.time && <span>{e.time}</span>}
              </div>
            </div>
            <span className="shrink-0 text-xs font-bold text-altar-700">{countdown(e, t)}</span>
          </Link>
        ))}
      </div>
    </Card>
  )
}
