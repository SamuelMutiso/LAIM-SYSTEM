import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'
import { ArrowRight, CalendarHeart } from 'lucide-react'
import { Events } from '../api/services'
import { useApi } from '../app/hooks'
import { selectBranchParam } from '../app/store'
import { Badge, BranchTag, Card } from './ui'
import { countdown } from '../lib/events'
import { today } from '../lib/utils'

export default function ComingUp({ className }) {
  const branch_id = useSelector(selectBranchParam)
  const t = today()
  const range = {
    from: format(t, 'yyyy-MM-dd'),
    to: format(addDays(t, 180), 'yyyy-MM-dd'),
  }
  const { data } = useApi(() => Events.list({ ...range, branch_id }), [branch_id, range.from])
  const events = data || []
  const week = events.filter((e) => differenceInCalendarDays(parseISO(e.starts_on), t) <= 7)
  const big = events.filter((e) => e.all_branches && differenceInCalendarDays(parseISO(e.starts_on), t) > 7).slice(0, 2)
  if (!data) return null
  return (
    <Card className={className}>
      <div className="flex items-center justify-between border-b border-ink-100 px-5 py-3.5">
        <div className="flex items-center gap-2 font-display font-semibold text-ink-900">
          <CalendarHeart className="h-4 w-4 text-flame-500" /> Coming up
        </div>
        <Link to="/calendar" className="inline-flex items-center gap-1 text-sm font-semibold text-altar-700 hover:text-altar-900">
          Calendar <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="divide-y divide-ink-100">
        {!week.length && <div className="px-5 py-3.5 text-sm text-ink-500">No events in the next 7 days.</div>}
        {[...week, ...big].map((e) => (
          <Link key={e.id} to={`/calendar?event=${e.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-ink-50">
            <div className={'grid h-12 w-12 shrink-0 place-items-center rounded-xl text-center leading-none ' + (e.all_branches ? 'bg-altar-700 text-white' : 'bg-linen text-ink-800')}>
              <div>
                <div className={'text-[10px] font-bold uppercase ' + (e.all_branches ? 'text-flame-300' : 'text-ink-400')}>{format(parseISO(e.starts_on), 'MMM')}</div>
                <div className="font-display text-lg font-bold">{format(parseISO(e.starts_on), 'd')}</div>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold text-ink-900">{e.title}</div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-500">
                {e.all_branches ? <Badge tone="flame">All branches</Badge> : <BranchTag id={e.branch_id} />}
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
