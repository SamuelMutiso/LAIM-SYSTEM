import { useEffect, useMemo, useState } from 'react'
import { useSelector } from 'react-redux'
import { useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, parseISO, startOfMonth, startOfWeek } from 'date-fns'
import { AlertTriangle, CalendarDays, ChevronLeft, ChevronRight, Clock, MapPin, Pencil, Plus, Trash2 } from 'lucide-react'
import { Events } from '../api/services'
import { errorField, errorMessage } from '../api/client'
import { useApi, useMutation } from '../app/hooks'
import { selectBranchParam } from '../app/store'
import { Badge, BranchTag, Button, Card, ErrorNote, Field, Input, Loading, Modal, PageHeader, Tabs, Textarea } from '../components/ui'
import ComingUp from '../components/ComingUp'
import { countdown, onDay, whenText } from '../lib/events'
import { cx, today } from '../lib/utils'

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

  useEffect(() => {
    const id = Number(params.get('event'))
    if (!id || !data) return
    const hit = events.find((e) => e.id === id)
    if (hit) setOpen(hit)
    else if (data.length) {
      Events.list({ branch_id }).then((all) => {
        const e = all.find((x) => x.id === id)
        if (e) {
          setMonth(startOfMonth(parseISO(e.starts_on)))
          setOpen(e)
        }
      })
    }
    setParams({}, { replace: true })
  }, [params, data, events, branch_id, setParams])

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
              <span className="h-3 w-3 rounded-full bg-altar-700" /> Set by HQ for all branches
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-flame-400" /> One branch only
            </div>
          </Card>
        </div>
      </div>
      {open && <EventDetail event={open} user={user} onClose={() => setOpen(null)} onEdit={() => (setEditing(open), setOpen(null))} />}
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
          return (
            <button
              key={d.toISOString()}
              onClick={() => onPick(d)}
              className={cx(
                'flex aspect-square flex-col items-center justify-center rounded-xl text-sm transition sm:aspect-auto sm:h-14',
                !isSameMonth(d, month) && 'text-ink-300',
                hq ? 'bg-altar-700 font-bold text-white' : here.length ? 'bg-flame-50 font-semibold text-ink-900' : 'hover:bg-ink-50',
                picked && isSameDay(d, picked) && 'ring-2 ring-flame-400',
                isSameDay(d, t) && !hq && 'ring-1 ring-altar-400',
              )}
            >
              {format(d, 'd')}
              {here.length > 0 && (
                <span className="mt-0.5 flex gap-0.5">
                  {here.slice(0, 3).map((e) => (
                    <span key={e.id} className={cx('h-1.5 w-1.5 rounded-full', e.all_branches ? 'bg-flame-300' : 'bg-flame-400')} />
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
            <div className={cx('grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-center leading-none', e.all_branches ? 'bg-altar-700 text-white' : 'bg-flame-50 text-ink-900')}>
              <div>
                <div className={cx('text-[10px] font-bold uppercase', e.all_branches ? 'text-flame-300' : 'text-flame-700')}>{format(parseISO(e.starts_on), 'MMM')}</div>
                <div className="font-display text-xl font-bold">{format(parseISO(e.starts_on), 'd')}</div>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-ink-900">{e.title}</div>
              <div className="mt-0.5 text-xs text-ink-500">{[whenText(e), e.time, e.venue].filter(Boolean).join(' · ')}</div>
              <div className="mt-1">{e.all_branches ? <Badge tone="altar">All branches</Badge> : <BranchTag id={e.branch_id} />}</div>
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
  const [asking, setAsking] = useState(false)
  const [remove, busy] = useMutation(() => Events.remove(e.id), {
    success: 'Event removed',
  })
  return (
    <Modal
      open
      onClose={onClose}
      title={e.title}
      subtitle={e.all_branches ? 'All branches · set by HQ' : e.branch}
      width="max-w-md"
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
        {e.details && <p className="whitespace-pre-line rounded-xl bg-linen p-3.5">{e.details}</p>}
        {e.created_by && <p className="text-xs text-ink-400">Added by {e.created_by}</p>}
      </div>
    </Modal>
  )
}

function EventForm({ event, user, onClose }) {
  const editing = !!event.id
  const { register, handleSubmit, setError, setFocus, formState, watch } = useForm({
    defaultValues: {
      title: event.title || '',
      starts_on: event.starts_on || '',
      ends_on: event.ends_on && event.ends_on !== event.starts_on ? event.ends_on : '',
      time: event.time || '',
      venue: event.venue || '',
      details: event.details || '',
      all_branches: !!event.all_branches,
    },
  })
  const [serverError, setServerError] = useState(null)
  const [clashes, setClashes] = useState(null)
  const [save, busy] = useMutation((body) => (editing ? Events.update(event.id, body) : Events.create(body)), { success: editing ? 'Event updated' : 'Event added' })
  const err = (k) => formState.errors[k]?.message
  const everyone = watch('all_branches')
  const submit = (confirm) =>
    handleSubmit(async (body) => {
      setServerError(null)
      const { error } = await save({ ...body, confirm })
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
          <Field label="Event" error={err('title')}>
            <Input {...register('title', { required: 'Give the event a name' })} error={err('title')} placeholder="e.g. Passover Convention" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First day" error={err('starts_on')}>
              <Input type="date" {...register('starts_on', { required: 'Choose the date' })} error={err('starts_on')} />
            </Field>
            <Field label="Last day" error={err('ends_on')} hint="Only if it runs for several days">
              <Input type="date" {...register('ends_on')} error={err('ends_on')} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Time">
              <Input {...register('time')} placeholder="e.g. 9:00 AM – 1:00 PM" />
            </Field>
            <Field label="Venue">
              <Input {...register('venue')} placeholder="e.g. LAIM HQ" />
            </Field>
          </div>
          <Field label="Details">
            <Textarea rows={3} {...register('details')} />
          </Field>
          {user.branch_id === HQ && (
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
