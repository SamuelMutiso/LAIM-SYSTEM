import { useEffect, useMemo, useState } from 'react'
import { useSelector } from 'react-redux'
import { useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, parseISO, startOfMonth, startOfWeek } from 'date-fns'
import { AlertTriangle, CalendarDays, ChevronLeft, ChevronRight, Clock, MapPin, Mic2, Pencil, Plus, Trash2, UserRound } from 'lucide-react'
import { Events, Members } from '../api/services'
import { errorField, errorMessage } from '../api/client'
import { useApi, useMutation } from '../app/hooks'
import { selectBranchParam } from '../app/store'
import { BranchTag, Button, Card, ErrorNote, Field, Input, Loading, MemberPicker, Modal, PageHeader, PledgeStatus, Select, Tabs, Textarea } from '../components/ui'
import ComingUp from '../components/ComingUp'
import EventBadge from '../components/EventBadge'
import { PaymentFields, PledgeDetail } from './Pledges'
import { useServerForm } from '../app/useServerForm'
import { KINDS, countdown, dateTone, dayLabel, monthTone, onDay, whenText } from '../lib/events'
import { cx, money, today } from '../lib/utils'

const HQ = 1
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export default function CalendarPage() {
  const user = useSelector((s) => s.auth.user)
  const branch_id = useSelector(selectBranchParam)
  const [params, setParams] = useSearchParams()
  const t = today()
  const [month, setMonth] = useState(startOfMonth(t))
  const [view, setView] = useState('month')
  const [picked, setPicked] = useState(null)
  const [open, setOpen] = useState(null)
  const [editing, setEditing] = useState(null)
  const year = month.getFullYear()
  const { data, loading } = useApi(() => Events.list({ from: `${year}-01-01`, to: `${year}-12-31`, branch_id }), [year, branch_id])
  const events = useMemo(() => data || [], [data])
  const canAdd = user.role === 'secretary'

  const wanted = Number(params.get('event')) || 0
  useEffect(() => {
    if (!wanted) return
    let live = true
    Events.list({ branch_id }).then((all) => {
      const e = all.find((x) => x.id === wanted)
      if (!live || !e) return
      setMonth(startOfMonth(parseISO(e.starts_on)))
      setOpen(e)
    })
    return () => {
      live = false
    }
  }, [wanted, branch_id])
  const closeEvent = () => {
    setOpen(null)
    if (wanted) setParams({}, { replace: true })
  }

  const shown = view === 'month' ? events.filter((e) => (picked ? onDay(e, picked) : parseISO(e.starts_on) <= endOfMonth(month) && parseISO(e.ends_on) >= month)) : events
  const byMonth = view === 'year' ? Array.from({ length: 12 }, (_, m) => [new Date(year, m, 1), events.filter((e) => parseISO(e.starts_on).getMonth() === m && parseISO(e.starts_on).getFullYear() === year)]) : []

  return (
    <div>
      <PageHeader
        eyebrow="Church"
        title="Calendar"
        subtitle="Events for every branch, January to December. When HQ sets an event for all branches, that day is kept free everywhere."
        actions={
          canAdd && (
            <Button icon={Plus} onClick={() => setEditing({})}>
              Add event
            </Button>
          )
        }
      />
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Tabs
              tabs={[
                { key: 'month', label: 'Month' },
                { key: 'year', label: 'Whole year' },
              ]}
              value={view}
              onChange={(v) => (setView(v), setPicked(null))}
            />
            <div className="flex items-center gap-1">
              <button
                aria-label="Back"
                onClick={() => (setMonth(addMonths(month, view === 'year' ? -12 : -1)), setPicked(null))}
                className="grid h-10 w-10 place-items-center rounded-xl border border-ink-200 bg-white hover:bg-ink-50"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <div className="min-w-[9.5rem] text-center font-display text-lg font-semibold">{view === 'year' ? year : format(month, 'MMMM yyyy')}</div>
              <button
                aria-label="Next"
                onClick={() => (setMonth(addMonths(month, view === 'year' ? 12 : 1)), setPicked(null))}
                className="grid h-10 w-10 place-items-center rounded-xl border border-ink-200 bg-white hover:bg-ink-50"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>
          {view === 'month' && <MonthGrid month={month} events={events} picked={picked} onPick={(d) => setPicked(picked && isSameDay(picked, d) ? null : d)} />}
          {loading ? (
            <Card>
              <Loading rows={4} />
            </Card>
          ) : view === 'month' ? (
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-ink-100 px-5 py-3">
                <div className="font-semibold text-ink-900">{picked ? format(picked, 'EEEE d MMMM') : `All of ${format(month, 'MMMM')}`}</div>
                {picked && (
                  <button className="text-sm font-semibold text-altar-700" onClick={() => setPicked(null)}>
                    Show the whole month
                  </button>
                )}
              </div>
              <EventList events={shown} onOpen={setOpen} empty={picked ? 'Nothing on this day.' : 'No events this month yet.'} />
            </Card>
          ) : (
            byMonth.map(([m, list]) => (
              <Card key={m.getMonth()} className="overflow-hidden">
                <div className="border-b border-ink-100 px-5 py-3 font-display font-semibold text-ink-900">{format(m, 'MMMM')}</div>
                <EventList events={list} onOpen={setOpen} empty="Nothing planned yet." />
              </Card>
            ))
          )}
        </div>
        <div className="space-y-4">
          <ComingUp />
          <Card className="space-y-2 p-5 text-sm text-ink-600">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-flame-400" /> Main church event
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-scripture-600" /> Crusade · one at a time, all branches support it
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-altar-700" /> Set by HQ for all branches
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full border border-flame-200 bg-flame-50" /> One branch only
            </div>
          </Card>
        </div>
      </div>
      {open && <EventDetail event={open} user={user} onClose={closeEvent} onEdit={() => (setEditing(open), closeEvent())} />}
      {editing && <EventForm event={editing} user={user} onClose={() => setEditing(null)} />}
    </div>
  )
}

function MonthGrid({ month, events, picked, onPick }) {
  const days = eachDayOfInterval({
    start: startOfWeek(month, { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
  })
  const t = today()
  return (
    <Card className="p-3">
      <div className="grid grid-cols-7 text-center text-[11px] font-bold uppercase tracking-wide text-ink-400">
        {WEEK.map((d) => (
          <div key={d} className="py-1.5">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((d) => {
          const here = events.filter((e) => onDay(e, d))
          const hq = here.some((e) => e.all_branches)
          const main = here.some((e) => e.kind === 'main')
          const crusade = here.some((e) => e.kind === 'crusade')
          return (
            <button
              key={d.toISOString()}
              onClick={() => onPick(d)}
              className={cx(
                'flex aspect-square flex-col items-center justify-center rounded-xl text-sm transition sm:aspect-auto sm:h-14',
                !isSameMonth(d, month) && 'text-ink-300',
                main
                  ? 'bg-flame-400 font-bold text-altar-900'
                  : hq
                    ? 'bg-altar-700 font-bold text-white'
                    : crusade
                      ? 'bg-scripture-600 font-bold text-white'
                      : here.length
                        ? 'bg-flame-50 font-semibold text-ink-900'
                        : 'hover:bg-ink-50',
                picked && isSameDay(d, picked) && 'ring-2 ring-flame-400',
                isSameDay(d, t) && !hq && 'ring-1 ring-altar-400',
              )}
            >
              {format(d, 'd')}
              {here.length > 0 && (
                <span className="mt-0.5 flex gap-0.5">
                  {here.slice(0, 3).map((e) => (
                    <span key={e.id} className={cx('h-1.5 w-1.5 rounded-full', main ? 'bg-altar-800' : hq || crusade ? 'bg-flame-300' : 'bg-flame-400')} />
                  ))}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </Card>
  )
}

function EventList({ events, onOpen, empty }) {
  if (!events.length) return <div className="px-5 py-6 text-sm text-ink-500">{empty}</div>
  const t = today()
  return (
    <ul className="divide-y divide-ink-100">
      {events.map((e) => (
        <li key={e.id}>
          <button onClick={() => onOpen(e)} className="flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-ink-50">
            <div className={cx('grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-center leading-none', dateTone(e))}>
              <div>
                <div className={cx('text-[10px] font-bold uppercase', monthTone(e))}>{format(parseISO(e.starts_on), 'MMM')}</div>
                <div className={cx('font-display font-bold', e.date_tbc ? 'text-sm' : 'text-xl')}>{dayLabel(e)}</div>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-ink-900">{e.title}</div>
              <div className="mt-0.5 text-xs text-ink-500">{[whenText(e), e.time, e.venue].filter(Boolean).join(' · ')}</div>
              <div className="mt-1">
                <EventBadge event={e} />
              </div>
            </div>
            <span className={cx('shrink-0 text-xs font-bold', countdown(e, t) === 'ended' ? 'text-ink-400' : 'text-altar-700')}>{countdown(e, t)}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function EventDetail({ event: e, user, onClose, onEdit }) {
  const mine = user.role === 'secretary' && user.branch_id === e.branch_id
  const moneyShown = ['bishop', 'pastor', 'secretary'].includes(user.role) && (e.target || e.kind !== 'event')
  const [asking, setAsking] = useState(false)
  const [remove, busy] = useMutation(() => Events.remove(e.id), {
    success: 'Event removed',
  })
  return (
    <Modal
      open
      onClose={onClose}
      title={e.title}
      subtitle={e.kind === 'main' ? 'Main church event · all branches' : e.kind === 'crusade' ? `Crusade · ${e.branch}` : e.all_branches ? 'All branches · set by HQ' : e.branch}
      width={moneyShown ? 'max-w-2xl' : 'max-w-md'}
      footer={
        mine ? (
          asking ? (
            <>
              <span className="mr-auto self-center text-sm text-ink-600">Remove this event?</span>
              <Button variant="secondary" onClick={() => setAsking(false)}>
                No
              </Button>
              <Button variant="danger" loading={busy} onClick={async () => !(await remove()).error && onClose()}>
                Remove
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" icon={Trash2} onClick={() => setAsking(true)}>
                Remove
              </Button>
              <Button icon={Pencil} onClick={onEdit}>
                Edit
              </Button>
            </>
          )
        ) : (
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        )
      }
    >
      <div className="space-y-3 text-sm text-ink-700">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-ink-400" /> {whenText(e)} <span className="font-bold text-altar-700">· {countdown(e)}</span>
        </div>
        {e.time && (
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-ink-400" /> {e.time}
          </div>
        )}
        {e.venue && (
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-ink-400" /> {e.venue}
          </div>
        )}
        {e.led_by && (
          <div className="flex items-center gap-2">
            <UserRound className="h-4 w-4 text-ink-400" /> Led by <b>{e.led_by}</b>
          </div>
        )}
        {e.speakers && (
          <div className="flex items-start gap-2">
            <Mic2 className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
            <span>
              Guest speakers and ministers: <b>{e.speakers}</b>
            </span>
          </div>
        )}
        {e.details && <p className="whitespace-pre-line rounded-xl bg-linen p-3.5">{e.details}</p>}
        {e.created_by && <p className="text-xs text-ink-400">Added by {e.created_by}</p>}
      </div>
      {moneyShown && <Giving event={e} />}
    </Modal>
  )
}

function EventForm({ event, user, onClose }) {
  const editing = !!event.id
  const { register, handleSubmit, setError, setFocus, formState, watch } = useForm({
    defaultValues: {
      kind: event.kind || 'event',
      target: event.target || '',
      title: event.title || '',
      starts_on: event.starts_on || '',
      ends_on: event.ends_on && event.ends_on !== event.starts_on ? event.ends_on : '',
      time: event.time || '',
      venue: event.venue || '',
      details: event.details || '',
      all_branches: !!event.all_branches,
      date_tbc: !!event.date_tbc,
      month: event.starts_on ? event.starts_on.slice(0, 7) : '',
      led_by: event.led_by || '',
      speakers: event.speakers || '',
    },
  })
  const [serverError, setServerError] = useState(null)
  const [clashes, setClashes] = useState(null)
  const [save, busy] = useMutation((body) => (editing ? Events.update(event.id, body) : Events.create(body)), { success: editing ? 'Event updated' : 'Event added' })
  const err = (k) => formState.errors[k]?.message
  const everyone = watch('all_branches')
  const kind = watch('kind')
  const tbc = watch('date_tbc')
  const hq = user.branch_id === HQ
  const submit = (confirm) =>
    handleSubmit(async (body) => {
      setServerError(null)
      const { month, ...rest } = body
      const dates = rest.date_tbc ? { starts_on: month ? `${month}-01` : '', ends_on: '' } : {}
      const { error } = await save({ ...rest, ...dates, all_branches: rest.kind === 'main' || (rest.kind === 'event' && rest.all_branches), confirm })
      if (!error) return onClose()
      const found = error.response?.data?.clashes
      if (found) return setClashes({ list: found, message: errorMessage(error) })
      const f = errorField(error)
      if (f) setError(f, { message: errorMessage(error) }, { shouldFocus: true })
      else setServerError(errorMessage(error))
    })
  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? 'Edit event' : 'Add event'}
      subtitle={user.branch_id === HQ ? 'For HQ, or for all branches.' : 'For your branch.'}
      width="max-w-lg"
      footer={
        clashes ? (
          <>
            <Button variant="secondary" onClick={() => (setClashes(null), setTimeout(() => setFocus('starts_on'), 50))}>
              Change the date
            </Button>
            <Button onClick={submit(true)} loading={busy}>
              Save anyway
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={submit(false)} loading={busy}>
              {editing ? 'Save' : 'Add event'}
            </Button>
          </>
        )
      }
    >
      {clashes ? (
        <div className="space-y-3">
          <div className="flex gap-3 rounded-2xl border border-flame-200 bg-flame-50 p-4 text-sm text-flame-900">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>{clashes.message}</span>
          </div>
          <ul className="divide-y divide-ink-100 rounded-2xl border border-ink-100">
            {clashes.list.map((c) => (
              <li key={c.id} className="px-4 py-3 text-sm">
                <div className="font-semibold text-ink-900">{c.title}</div>
                <div className="text-xs text-ink-500">{[c.branch, whenText(c), c.created_by && `added by ${c.created_by}`].filter(Boolean).join(' · ')}</div>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <form onSubmit={submit(false)} className="space-y-4">
          <Field
            label="Type of event"
            error={err('kind')}
            hint={
              kind === 'main'
                ? 'Shown to every branch as a main event, with a countdown on every home page.'
                : kind === 'crusade'
                  ? 'Only one crusade can run at a time. Every branch sees it so they can support.'
                  : undefined
            }
          >
            <Select {...register('kind')}>
              <option value="event">{KINDS.event.label}</option>
              <option value="crusade">{KINDS.crusade.label}</option>
              {hq && <option value="main">{KINDS.main.label} (e.g. Passover Convention)</option>}
            </Select>
          </Field>
          <Field label="Event" error={err('title')}>
            <Input {...register('title', { required: 'Give the event a name' })} error={err('title')} placeholder="e.g. Passover Convention" />
          </Field>
          <label className="flex items-center gap-2.5 text-sm text-ink-700">
            <input type="checkbox" className="h-4 w-4 accent-altar-600" {...register('date_tbc')} />
            Dates not confirmed yet — I only know the month
          </label>
          {tbc ? (
            <Field label="Month" error={err('starts_on')} hint="Change it to the exact dates once they are announced.">
              <Input type="month" {...register('month', { required: 'Choose the month' })} error={err('starts_on')} />
            </Field>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="First day" error={err('starts_on')}>
                <Input type="date" {...register('starts_on', { required: 'Choose the date' })} error={err('starts_on')} />
              </Field>
              <Field label="Last day" error={err('ends_on')} hint="Only if it runs for several days">
                <Input type="date" {...register('ends_on')} error={err('ends_on')} />
              </Field>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Time">
              <Input {...register('time')} placeholder="e.g. 9:00 AM – 1:00 PM" />
            </Field>
            <Field label="Venue">
              <Input {...register('venue')} placeholder="e.g. LAIM HQ" />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Led by" hint="e.g. Bishop, or the host pastor">
              <Input {...register('led_by')} />
            </Field>
            <Field label="Guest speakers and ministers" hint="Separate names with commas">
              <Input {...register('speakers')} />
            </Field>
          </div>
          <Field label="Money needed (KSh)" error={err('target')} hint="Optional. Lets everyone track gifts and pledges for this event.">
            <Input type="number" min="1" className="num" {...register('target')} error={err('target')} placeholder="e.g. 1000000" />
          </Field>
          <Field label="Details">
            <Textarea rows={3} {...register('details')} />
          </Field>
          {hq && kind === 'event' && (
            <label className={cx('flex items-start gap-3 rounded-2xl border p-4 text-sm', everyone ? 'border-altar-300 bg-altar-50' : 'border-ink-200')}>
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-altar-600" {...register('all_branches')} />
              <span>
                <span className="font-semibold text-ink-900">For all branches</span>
                <span className="block text-ink-500">No branch can add another event on these days.</span>
              </span>
            </label>
          )}
          <ErrorNote>{serverError}</ErrorNote>
        </form>
      )}
    </Modal>
  )
}

function Giving({ event }) {
  const { data: g, loading } = useApi(() => Events.giving(event.id), [event.id])
  const [adding, setAdding] = useState(null)
  const [pledge, setPledge] = useState(null)
  if (loading || !g) return <Loading rows={3} />
  const pct = g.target ? Math.min(100, (g.raised / g.target) * 100) : 0
  const current = pledge && g.pledges.find((p) => p.id === pledge)
  return (
    <div className="mt-5 space-y-4 border-t border-ink-100 pt-5">
      <div className="rounded-2xl bg-gradient-to-br from-altar-900 to-altar-700 p-5 text-white">
        <div className="text-xs font-bold uppercase tracking-[0.14em] text-flame-300">Money for this event</div>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-2">
          <div className="num font-display text-3xl font-bold">{money(g.raised)}</div>
          <div className="text-sm text-altar-100">{g.target ? `raised of ${money(g.target)}` : 'raised · no target set'}</div>
        </div>
        {g.target && (
          <>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-flame-400" style={{ width: `${pct}%` }} />
            </div>
            <div className="mt-2 flex justify-between text-xs text-altar-100">
              <span>{Math.round(pct)}% raised</span>
              <span className="font-bold text-white">{money(g.remaining)} still needed</span>
            </div>
          </>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ['Gifts in hand', g.gifts_total],
          ['Pledged', g.pledged],
          ['Pledges paid', g.pledge_paid],
          ['Still owed on pledges', g.owed],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-linen p-3">
            <div className="text-[11px] font-semibold uppercase text-ink-500">{k}</div>
            <div className="num mt-1 font-semibold text-ink-900">{money(v)}</div>
          </div>
        ))}
      </div>
      {g.by_branch.length > 1 && (
        <div className="rounded-2xl border border-ink-100">
          {g.by_branch.map((b) => (
            <div key={b.branch_id} className="flex items-center justify-between gap-3 border-b border-ink-100 px-4 py-2.5 text-sm last:border-0">
              <BranchTag id={b.branch_id} short={false} />
              <div className="text-right">
                <div className="num font-semibold text-ink-900">{money(b.raised)}</div>
                <div className="num text-xs text-ink-500">{money(b.pledged)} pledged</div>
              </div>
            </div>
          ))}
        </div>
      )}
      {g.can_record && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setAdding('gift')}>
            Record a gift
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setAdding('pledge')}>
            Record a pledge
          </Button>
        </div>
      )}
      <div>
        <h4 className="mb-2 text-sm font-semibold text-ink-900">Pledges</h4>
        {!g.pledges.length ? (
          <p className="text-sm text-ink-500">No pledges yet.</p>
        ) : (
          <ul className="divide-y divide-ink-100 rounded-2xl border border-ink-100">
            {g.pledges.map((p) => (
              <li key={p.id}>
                <button onClick={() => setPledge(p.id)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-ink-50">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-ink-900">{p.member_name}</div>
                    <div className="num text-xs text-ink-500">
                      {money(p.paid)} paid of {money(p.amount)}
                    </div>
                  </div>
                  <PledgeStatus status={p.status} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {g.gifts.length > 0 && (
        <div>
          <h4 className="mb-2 text-sm font-semibold text-ink-900">Gifts</h4>
          <ul className="divide-y divide-ink-100 rounded-2xl border border-ink-100">
            {g.gifts.slice(0, 8).map((x) => (
              <li key={x.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className="min-w-0 flex-1 truncate">{x.contributor}</span>
                <span className="num text-xs text-ink-500">{x.reference || 'Cash'}</span>
                <span className="num w-28 text-right font-semibold">{money(x.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {adding === 'gift' && <EventGift event={event} onClose={() => setAdding(null)} />}
      {adding === 'pledge' && <EventPledge event={event} onClose={() => setAdding(null)} />}
      {current && <PledgeDetail pledge={current} onClose={() => setPledge(null)} canWrite={g.can_record} />}
    </div>
  )
}

function EventGift({ event, onClose }) {
  const { data: members } = useApi(() => Members.list({ status: 'Active' }), [])
  const f = useServerForm(
    { member_id: '', contributor: '', amount: '', date: format(today(), 'yyyy-MM-dd'), method: 'mpesa', reference: '' },
    (body) => Events.gift(event.id, body),
    (c) => `${money(c.amount)} from ${c.contributor} recorded`,
    onClose,
  )
  return (
    <Modal
      open
      onClose={onClose}
      title="Record a gift"
      subtitle={`For ${event.title}`}
      width="max-w-xl"
      footer={
        <Button onClick={f.submit} loading={f.busy}>
          Save gift
        </Button>
      }
    >
      <form onSubmit={f.submit} className="space-y-4">
        <Field label="Member (optional)">
          <MemberPicker members={members || []} value={f.watch('member_id')} onChange={(id) => f.setValue('member_id', id)} />
        </Field>
        <Field label="Or name of giver / group" hint="e.g. Women’s Fellowship, Well-wisher">
          <Input {...f.register('contributor')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount (KSh)" error={f.err('amount')}>
            <Input type="number" min="1" className="num" {...f.register('amount', { required: 'Enter amount' })} error={f.err('amount')} />
          </Field>
          <Field label="Date">
            <Input type="date" {...f.register('date')} />
          </Field>
        </div>
        <PaymentFields {...f} />
        <ErrorNote>{f.serverError}</ErrorNote>
      </form>
    </Modal>
  )
}

function EventPledge({ event, onClose }) {
  const { data: members } = useApi(() => Members.list({ status: 'Active' }), [])
  const f = useServerForm(
    { member_id: '', amount: '', due_date: event.starts_on, notes: '' },
    (body) => Events.pledge(event.id, body),
    (p) => `${p.member_name} pledged ${money(p.amount)}`,
    onClose,
  )
  return (
    <Modal
      open
      onClose={onClose}
      title="Record a pledge"
      subtitle={`For ${event.title}`}
      width="max-w-xl"
      footer={
        <Button onClick={f.submit} loading={f.busy}>
          Save pledge
        </Button>
      }
    >
      <form onSubmit={f.submit} className="space-y-4">
        <Field label="Member" error={f.err('member_id')}>
          <MemberPicker members={members || []} value={f.watch('member_id')} onChange={(id) => f.setValue('member_id', id)} error={f.err('member_id')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount pledged (KSh)" error={f.err('amount')}>
            <Input type="number" min="1" className="num" {...f.register('amount', { required: 'Enter amount' })} error={f.err('amount')} />
          </Field>
          <Field label="To be paid by" error={f.err('due_date')}>
            <Input type="date" {...f.register('due_date', { required: 'Set the date' })} error={f.err('due_date')} />
          </Field>
        </div>
        <Field label="Notes">
          <Input {...f.register('notes')} />
        </Field>
        <ErrorNote>{f.serverError}</ErrorNote>
      </form>
    </Modal>
  )
}
