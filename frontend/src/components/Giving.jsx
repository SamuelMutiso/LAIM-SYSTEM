import { useState } from 'react'
import { format } from 'date-fns'
import { Banknote, HandCoins, Landmark, Pencil, Plus, Smartphone, Target, Trash2 } from 'lucide-react'
import { Events, Members, Pledges as PledgesApi } from '../api/services'
import { useApi, useMutation } from '../app/hooks'
import { useServerForm } from '../app/useServerForm'
import { BranchTag, Button, ErrorNote, Field, Input, Loading, MemberPicker, Modal, PledgeStatus, Tabs, Textarea } from './ui'
import { PAYMENT_METHODS } from '../lib/constants'
import { cx, fmtDate, money, today } from '../lib/utils'

const METHOD_ICON = { mpesa: Smartphone, bank: Landmark, cash: Banknote }

export function PaymentFields({ register, watch, setValue, clearErrors, err }) {
  const method = watch('method')
  const refLabel = PAYMENT_METHODS.find((m) => m.key === method)?.refLabel
  return (
    <>
      <Field label="Paid via">
        <div className="grid grid-cols-3 gap-2">
          {PAYMENT_METHODS.map((m) => {
            const I = METHOD_ICON[m.key]
            return (
              <button
                type="button"
                key={m.key}
                onClick={() => {
                  setValue('method', m.key)
                  clearErrors('reference')
                }}
                className={cx(
                  'flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition',
                  method === m.key ? 'border-altar-600 bg-altar-50 text-altar-700 ring-2 ring-altar-100' : 'border-ink-200 text-ink-600',
                )}
              >
                <I className="h-4 w-4" /> {m.label}
              </button>
            )
          })}
        </div>
      </Field>
      {refLabel && (
        <Field label={refLabel} error={err('reference')}>
          <Input
            className="num uppercase"
            autoComplete="off"
            {...register('reference', { validate: (v, all) => all.method === 'cash' || !!(v || '').trim() || `Enter the ${refLabel.toLowerCase()}` })}
            error={err('reference')}
          />
        </Field>
      )}
    </>
  )
}

function SureButton({ label, question, onYes }) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  if (!asking)
    return (
      <Button variant="ghost" size="sm" icon={Trash2} onClick={() => setAsking(true)}>
        {label}
      </Button>
    )
  return (
    <span className="inline-flex items-center gap-2">
      <span className="text-sm text-ink-600">{question}</span>
      <Button size="sm" variant="secondary" onClick={() => setAsking(false)}>
        No
      </Button>
      <Button
        size="sm"
        variant="danger"
        loading={busy}
        onClick={async () => {
          setBusy(true)
          await onYes()
          setBusy(false)
          setAsking(false)
        }}
      >
        Yes, remove
      </Button>
    </span>
  )
}

export function PledgeDetail({ pledge, onClose, canWrite }) {
  if (!pledge) return <Modal open={false} onClose={onClose} />
  return <PledgeBox key={pledge.id} pledge={pledge} onClose={onClose} canWrite={canWrite} />
}

function PledgeBox({ pledge, onClose, canWrite }) {
  const [editing, setEditing] = useState(false)
  const pay = useServerForm(
    { date: format(today(), 'yyyy-MM-dd'), amount: '', method: 'mpesa', reference: '' },
    (body) => PledgesApi.pay(pledge.id, body),
    (p) => `Payment recorded — balance ${money(p.balance)}`,
    () => {},
  )
  const edit = useServerForm(
    { amount: pledge.amount, due_date: pledge.due_date, notes: pledge.notes || '' },
    (body) => PledgesApi.edit(pledge.id, body),
    'Pledge updated',
    () => setEditing(false),
  )
  const [removePledge] = useMutation(() => PledgesApi.remove(pledge.id), { success: 'Pledge removed' })
  const [removePay] = useMutation((payId) => PledgesApi.removePayment(pledge.id, payId), { success: 'Payment removed' })
  return (
    <Modal
      open
      onClose={onClose}
      title={pledge.member_name}
      subtitle={`${pledge.project} · pledged ${fmtDate(pledge.pledged_on)}`}
      width="max-w-xl"
      footer={
        canWrite && !editing ? (
          <>
            <span className="mr-auto">
              <SureButton label="Remove pledge" question="Remove this pledge and its payments?" onYes={async () => !(await removePledge()).error && onClose()} />
            </span>
            <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
              Edit pledge
            </Button>
          </>
        ) : null
      }
    >
      {editing ? (
        <form onSubmit={edit.submit} className="space-y-4 rounded-2xl border border-altar-100 bg-altar-50/50 p-4">
          <div className="text-sm font-semibold text-altar-800">Edit pledge</div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount pledged (KSh)" error={edit.err('amount')}>
              <Input type="number" min="1" className="num" {...edit.register('amount', { required: 'Enter amount' })} error={edit.err('amount')} />
            </Field>
            <Field label="To be paid by" error={edit.err('due_date')}>
              <Input type="date" {...edit.register('due_date', { required: 'Set a date' })} error={edit.err('due_date')} />
            </Field>
          </div>
          <Field label="Notes">
            <Textarea {...edit.register('notes')} />
          </Field>
          <ErrorNote>{edit.serverError}</ErrorNote>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={edit.busy}>
              Save changes
            </Button>
          </div>
        </form>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            {[
              ['Pledged', pledge.amount, 'text-ink-900'],
              ['Paid', pledge.paid, 'text-emerald-700'],
              ['Balance', pledge.balance, pledge.balance ? 'text-scripture-700' : 'text-emerald-700'],
            ].map(([k, v, c]) => (
              <div key={k} className="rounded-2xl bg-linen p-3">
                <div className="text-[11px] font-semibold uppercase text-ink-500">{k}</div>
                <div className={cx('num mt-1 font-semibold', c)}>{money(v)}</div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between text-sm">
            <span className="text-ink-500">To be paid by {fmtDate(pledge.due_date)}</span>
            <PledgeStatus status={pledge.status} />
          </div>
          {pledge.notes && <p className="mt-2 text-sm text-ink-600">{pledge.notes}</p>}
        </>
      )}
      <h4 className="mb-2 mt-5 text-sm font-semibold">Payments</h4>
      <div className="divide-y divide-ink-100 rounded-2xl border border-ink-100">
        {pledge.payments.length === 0 && <div className="p-4 text-sm text-ink-500">No payments yet.</div>}
        {pledge.payments.map((p) => {
          const I = METHOD_ICON[p.method]
          return (
            <div key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
              <I className="h-4 w-4 text-ink-400" />
              <span className="flex-1">{fmtDate(p.date)}</span>
              <span className="num text-xs text-ink-500">{p.reference || 'Cash'}</span>
              <span className="num w-24 text-right font-semibold">{money(p.amount)}</span>
              {canWrite && <SureButton label="" question="Remove?" onYes={() => removePay(p.id)} />}
            </div>
          )
        })}
      </div>
      {canWrite && !editing && pledge.balance > 0 && (
        <form onSubmit={pay.submit} className="mt-5 space-y-4 rounded-2xl border border-altar-100 bg-altar-50/50 p-4">
          <div className="text-sm font-semibold text-altar-800">Record a payment</div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount (KSh)" error={pay.err('amount')}>
              <Input type="number" min="1" className="num" placeholder={String(pledge.balance)} {...pay.register('amount', { required: 'Enter amount' })} error={pay.err('amount')} />
            </Field>
            <Field label="Date">
              <Input type="date" {...pay.register('date')} />
            </Field>
          </div>
          <PaymentFields {...pay} />
          <ErrorNote>{pay.serverError}</ErrorNote>
          <Button type="submit" loading={pay.busy} className="w-full">
            Save payment
          </Button>
        </form>
      )}
    </Modal>
  )
}

function CashForm({ event, gift, onClose }) {
  const { data: members } = useApi(() => Members.list({ status: 'Active' }), [])
  const editing = !!gift
  const f = useServerForm(
    editing
      ? { member_id: gift.member_id || '', contributor: gift.contributor === 'Cash' ? '' : gift.contributor, amount: gift.amount, date: gift.date, method: gift.method, reference: gift.reference || '' }
      : { member_id: '', contributor: '', amount: '', date: format(today(), 'yyyy-MM-dd'), method: 'cash', reference: '' },
    (body) => (editing ? Events.editGift(event.id, gift.id, body) : Events.gift(event.id, body)),
    (c) => (editing ? 'Cash entry updated' : `${money(c.amount)} added`),
    onClose,
  )
  const [remove] = useMutation(() => Events.removeGift(event.id, gift.id), { success: 'Cash entry removed' })
  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? 'Edit cash entry' : 'Add cash'}
      subtitle={`For ${event.title}`}
      width="max-w-xl"
      footer={
        <>
          {editing && (
            <span className="mr-auto">
              <SureButton label="Remove" question="Remove this entry?" onYes={async () => !(await remove()).error && onClose()} />
            </span>
          )}
          <Button onClick={f.submit} loading={f.busy}>
            {editing ? 'Save changes' : 'Add'}
          </Button>
        </>
      }
    >
      <form onSubmit={f.submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount (KSh)" error={f.err('amount')} hint="A total is fine, e.g. 70000 collected on Sunday.">
            <Input type="number" min="1" className="num" {...f.register('amount', { required: 'Enter amount' })} error={f.err('amount')} />
          </Field>
          <Field label="Date">
            <Input type="date" {...f.register('date')} />
          </Field>
        </div>
        <Field label="Note (optional)" hint="e.g. Sunday collection, Women’s Fellowship. Left empty it shows as “Cash”.">
          <Input {...f.register('contributor')} />
        </Field>
        <Field label="Member (optional)">
          <MemberPicker members={members || []} value={f.watch('member_id')} onChange={(id) => f.setValue('member_id', id)} />
        </Field>
        <PaymentFields {...f} />
        <ErrorNote>{f.serverError}</ErrorNote>
      </form>
    </Modal>
  )
}

function PledgeForm({ event, onClose }) {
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
      title="Add a pledge"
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

export default function EventMoney({ event, framed = true }) {
  const { data: g, loading } = useApi(() => Events.giving(event.id), [event.id])
  const [tab, setTab] = useState('cash')
  const [adding, setAdding] = useState(null)
  const [gift, setGift] = useState(null)
  const [pledge, setPledge] = useState(null)
  if (loading || !g) return <Loading rows={3} />
  const pct = g.target ? Math.min(100, (g.raised / g.target) * 100) : 0
  const current = pledge && g.pledges.find((p) => p.id === pledge)
  const cashTotal = g.gifts.reduce((s, x) => s + x.amount, 0)
  return (
    <div className={cx('space-y-4', framed && 'mt-5 border-t border-ink-100 pt-5')}>
      <div className="rounded-2xl bg-gradient-to-br from-altar-900 to-altar-700 p-5 text-white">
        <div className="text-xs font-bold uppercase tracking-[0.14em] text-flame-300">{event.title}</div>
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
          ['Cash', g.gifts_total],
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
      <p className="text-xs text-ink-500">Raised = cash + what has been paid on pledges. Unpaid pledges are not counted until they are paid.</p>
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
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'cash', label: `Cash (${g.gifts.length})`, icon: HandCoins },
          { key: 'pledges', label: `Pledges (${g.pledges.length})`, icon: Target },
        ]}
      />
      {g.can_record && (
        <Button size="sm" icon={Plus} onClick={() => setAdding(tab)}>
          {tab === 'cash' ? 'Add cash' : 'Add a pledge'}
        </Button>
      )}
      {tab === 'cash' ? (
        !g.gifts.length ? (
          <p className="text-sm text-ink-500">No cash recorded yet.</p>
        ) : (
          <ul className="divide-y divide-ink-100 rounded-2xl border border-ink-100">
            {g.gifts.map((x) => {
              const I = METHOD_ICON[x.method]
              return (
                <li key={x.id}>
                  <button disabled={!g.can_record} onClick={() => setGift(x)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm enabled:hover:bg-ink-50">
                    <I className="h-4 w-4 shrink-0 text-ink-400" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-ink-900">{x.contributor}</div>
                      <div className="num text-xs text-ink-500">
                        {fmtDate(x.date)}
                        {x.reference ? ` · ${x.reference}` : ''}
                      </div>
                    </div>
                    <span className="num text-right font-semibold">{money(x.amount)}</span>
                    {g.can_record && <Pencil className="h-3.5 w-3.5 text-ink-400" />}
                  </button>
                </li>
              )
            })}
            <li className="flex justify-between bg-linen/60 px-4 py-2.5 text-sm font-semibold">
              <span>Total</span>
              <span className="num">{money(cashTotal)}</span>
            </li>
          </ul>
        )
      ) : !g.pledges.length ? (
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
      {adding === 'cash' && <CashForm event={event} onClose={() => setAdding(null)} />}
      {gift && <CashForm event={event} gift={gift} onClose={() => setGift(null)} />}
      {adding === 'pledges' && <PledgeForm event={event} onClose={() => setAdding(null)} />}
      {current && <PledgeDetail pledge={current} onClose={() => setPledge(null)} canWrite={g.can_record} />}
    </div>
  )
}
