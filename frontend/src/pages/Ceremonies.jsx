import { useEffect, useMemo, useState } from 'react'
import { useSelector } from 'react-redux'
import { Link, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { BadgeCheck, Check, Copy, FileDown, FolderOpen, Link2, MessageCircle, Pencil, PenLine, Plus, Printer, Trash2 } from 'lucide-react'
import { Ceremonies as Api } from '../api/services'
import { errorField, errorMessage } from '../api/client'
import { useApi, useMutation } from '../app/hooks'
import { selectBranchParam } from '../app/store'
import CeremonyFields from '../components/CeremonyFields'
import SignatureModal from '../components/SignaturePad'
import { Badge, BranchTag, Button, Card, Empty, ErrorNote, Field, Input, Loading, Modal, PageHeader, SearchBox, Select } from '../components/ui'
import { allFields, defaultsFor, shown, specFor, summaryOf } from '../lib/ceremonies'
import { asset, cx, fmtDate } from '../lib/utils'

const KINDS = ['dedication', 'baptism', 'marriage', 'new_member', 'new_believer', 'transfer', 'visitor']

export default function Ceremonies() {
  const user = useSelector((s) => s.auth.user)
  const branch_id = useSelector(selectBranchParam)
  const [params, setParams] = useSearchParams()
  const kind = KINDS.includes(params.get('kind')) ? params.get('kind') : 'dedication'
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(null)
  const [editing, setEditing] = useState(null)
  const [linksOpen, setLinks] = useState(false)
  const [signing, setSigning] = useState(false)
  const isBishop = user.role === 'bishop'
  const wantsLink = params.get('link') === '1'
  const links = linksOpen || wantsLink
  const closeLinks = () => {
    setLinks(false)
    if (wantsLink) setParams({ kind }, { replace: true })
  }
  const wantsAdd = ['done', 'request'].includes(params.get('add')) && user.role === 'secretary'
  const adding = editing || (wantsAdd ? { kind, answers: {}, already_done: params.get('add') === 'done' } : null)
  const closeForm = () => {
    setEditing(null)
    if (wantsAdd) setParams({ kind }, { replace: true })
  }
  const { data: specs } = useApi(() => Api.specs(), [])
  const { data: counts } = useApi(() => Api.counts({ branch_id }), [branch_id])
  const { data, loading, error } = useApi(() => Api.list({ kind, branch_id }), [kind, branch_id])
  const canWrite = user.role === 'secretary'
  const spec = specs?.[kind]
  useEffect(() => {
    document.getElementById(`chip-${kind}`)?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [kind, specs])
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (data || []).filter((r) => !q || [r.name, r.phone, ...Object.values(r.answers).filter((v) => typeof v === 'string')].some((v) => v?.toLowerCase().includes(q)))
  }, [data, search])
  const year = new Date().getFullYear()
  const count = (s) => (data || []).filter((r) => r.status === s).length
  const thisYear = (data || []).filter((r) => r.answers.ceremony_date?.startsWith(String(year))).length

  return (
    <div>
      <PageHeader
        eyebrow="Church"
        title="Records"
        subtitle="Every form the church receives, from paper or filled online. Send a link and it comes straight here."
        actions={
          isBishop ? (
            <Button variant="secondary" icon={PenLine} onClick={() => setSigning(true)}>
              My signature
            </Button>
          ) : (
            canWrite && (
              <>
                <Button variant="secondary" icon={Link2} onClick={() => setLinks(true)}>
                  Send a form link
                </Button>
                <Button icon={Plus} disabled={!spec} onClick={() => setEditing({ kind, answers: {} })}>
                  Add from paper
                </Button>
              </>
            )
          )
        }
      />
      <div className="mb-5 -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-thin">
        {KINDS.map((k) => (
          <button
            key={k}
            id={`chip-${k}`}
            onClick={() => (setParams({ kind: k }, { replace: true }), setSearch(''))}
            className={cx(
              'flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition',
              k === kind ? 'border-altar-600 bg-altar-600 text-white' : 'border-ink-200 bg-white text-ink-700 hover:bg-ink-50',
            )}
          >
            {specs?.[k]?.plural || '…'}
            {counts?.[k]?.[isBishop ? 'waiting' : 'new'] > 0 && (
              <span className={cx('rounded-full px-1.5 text-[11px] font-bold', k === kind ? 'bg-flame-400 text-altar-900' : 'bg-flame-100 text-flame-800')}>{counts[k][isBishop ? 'waiting' : 'new']}</span>
            )}
          </button>
        ))}
      </div>
      {spec && (
        <div className="mb-5 grid grid-cols-3 gap-2 sm:gap-4">
          {[
            ['New online', count('new'), 'text-flame-700'],
            spec.needs_bishop ? ['Waiting for Bishop', count('waiting'), 'text-altar-700'] : ['Checked', count('official'), 'text-altar-700'],
            [`${spec.done} ${year}`, thisYear, 'text-emerald-700'],
          ].map(([label, n, tone]) => (
            <Card key={label} className="p-3 sm:p-5">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 sm:text-xs">{label}</div>
              <div className={cx('mt-1 font-display text-2xl font-bold sm:text-3xl', tone)}>{n}</div>
            </Card>
          ))}
        </div>
      )}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-ink-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <SearchBox value={search} onChange={setSearch} placeholder="Search name, phone…" className="sm:w-96" />
          {spec && (
            <a href={asset(`forms/${spec.pdf}.pdf`)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-altar-700 hover:text-altar-900">
              <FileDown className="h-4 w-4" /> Blank paper form
            </a>
          )}
        </div>
        {error ? (
          <Empty icon={FolderOpen} title={error} />
        ) : loading || !data || !spec ? (
          <Loading rows={4} />
        ) : !rows.length ? (
          <Empty
            icon={FolderOpen}
            title={search ? 'Nobody matches your search' : `No ${spec.plural.toLowerCase()} yet`}
            body={canWrite && !search ? 'Add one from a paper form, or send a link to fill it on their phone.' : undefined}
          />
        ) : (
          <ul className="divide-y divide-ink-100">
            {rows.map((r) => (
              <li key={r.id}>
                <button onClick={() => setOpen(r)} className={cx('flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-ink-50', r.status === 'new' && 'bg-flame-50/60')}>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-ink-900">{r.name}</div>
                    <div className="mt-0.5 truncate text-xs text-ink-500">{summaryOf(spec, r.answers) || fmtDate(r.created_at)}</div>
                    {user.role === 'bishop' && (
                      <div className="mt-1">
                        <BranchTag id={r.branch_id} />
                      </div>
                    )}
                  </div>
                  <StatusBadge record={r} spec={spec} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {open && spec && (
        <Detail
          record={open}
          spec={spec}
          canWrite={canWrite && open.branch_id === user.branch_id}
          isBishop={isBishop}
          onSignature={() => setSigning(true)}
          onClose={() => setOpen(null)}
          onEdit={() => (setEditing(open), setOpen(null))}
        />
      )}
      {signing && <SignatureModal onClose={() => setSigning(false)} />}
      {adding && specs && <RecordForm key={adding.id || 'new'} record={adding} spec={specs[adding.kind]} onClose={closeForm} />}
      {links && specs && <Links specs={specs} start={kind} startDone={params.get('done') === '1'} onClose={closeLinks} />}
    </div>
  )
}

function Rows({ title, fields, answers }) {
  const filled = fields.map((f) => [f, shown(f, answers[f.key])]).filter(([, v]) => v)
  if (!filled.length) return null
  return (
    <div className="py-2">
      {title && <div className="mb-1 mt-1 text-xs font-bold uppercase tracking-[0.14em] text-altar-700">{title}</div>}
      {filled.map(([f, v]) => (
        <div key={f.key} className="grid grid-cols-[9.5rem_1fr] gap-3 py-1.5 text-sm">
          <span className="text-ink-500">{f.type === 'check' && f.label.length > 40 ? 'Permission' : f.label}</span>
          <span className="whitespace-pre-line text-ink-900">{f.type === 'check' && f.label.length > 40 ? 'Agreed' : v}</span>
        </div>
      ))}
    </div>
  )
}

function StatusBadge({ record: r, spec }) {
  if (r.status === 'new') return <Badge tone="flame">New · online</Badge>
  if (r.status === 'waiting') return <Badge tone="altar">Waiting for Bishop</Badge>
  return <Badge tone="green">{r.answers.ceremony_date ? `${spec.done} ${fmtDate(r.answers.ceremony_date)}` : 'Official'}</Badge>
}

function Detail({ record: r, spec: base, canWrite, isBishop, onSignature, onClose, onEdit }) {
  const spec = specFor(base, r.already_done)
  const [asking, setAsking] = useState(false)
  const [problem, setProblem] = useState(null)
  const [remove, busy] = useMutation(() => Api.remove(r.id), { success: 'Record removed' })
  const [sign, signing] = useMutation(() => Api.sign(r.id), { success: 'Approved and signed. It is now an official record.' })
  const approve = async () => {
    setProblem(null)
    const { error } = await sign()
    if (!error) return onClose()
    if (errorMessage(error).startsWith('Save your signature')) return onSignature()
    setProblem(errorMessage(error))
  }
  const print = (
    <Link to={`/records/${r.id}/print`} className="mr-auto inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-altar-700 hover:bg-altar-50">
      <Printer className="h-4 w-4" /> Print
    </Link>
  )
  return (
    <Modal
      open
      onClose={onClose}
      title={r.name}
      subtitle={`${spec.title} · ${r.branch}${r.source === 'online' ? ' · filled online' : ''} · received ${fmtDate(r.created_at)}`}
      width="max-w-xl"
      footer={
        canWrite ? (
          asking ? (
            <>
              <span className="mr-auto self-center text-sm text-ink-600">Remove this record?</span>
              <Button variant="secondary" onClick={() => setAsking(false)}>
                No
              </Button>
              <Button variant="danger" loading={busy} onClick={async () => !(await remove()).error && onClose()}>
                Remove
              </Button>
            </>
          ) : (
            <>
              {print}
              <Button variant="secondary" icon={Trash2} onClick={() => setAsking(true)} aria-label="Remove" />
              <Button icon={r.status === 'new' ? Check : Pencil} onClick={onEdit}>
                {r.status === 'new' ? 'Check and approve' : 'Edit'}
              </Button>
            </>
          )
        ) : isBishop && r.status === 'waiting' ? (
          <>
            {print}
            <Button icon={BadgeCheck} loading={signing} onClick={approve}>
              Approve and sign
            </Button>
          </>
        ) : (
          <>
            {print}
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </>
        )
      }
    >
      <div className="mb-3">
        <StatusBadge record={r} spec={spec} />
        {r.signed_at && (
          <p className="mt-2 text-sm text-emerald-800">
            Approved and signed by {r.signed_by} on {fmtDate(r.signed_at)} · check code <span className="num font-semibold">{r.sign_code}</span>
          </p>
        )}
        {r.status === 'waiting' && !isBishop && <p className="mt-2 text-sm text-ink-500">Checked by the secretary. Waiting for the Bishop to approve and sign.</p>}
        {isBishop && r.status === 'new' && <p className="mt-2 text-sm text-ink-500">The branch secretary has not checked this yet.</p>}
        <ErrorNote>{problem}</ErrorNote>
      </div>
      <div className="divide-y divide-ink-100">
        {spec.groups.map((g) => (
          <Rows key={g.title} title={g.title} fields={g.fields} answers={r.answers} />
        ))}
        <div className="pt-2">
          <div className="mb-1 mt-2 text-xs font-bold uppercase tracking-[0.14em] text-flame-700">Church office</div>
          <Rows fields={spec.office} answers={r.answers} />
          {r.status === 'new' && <p className="py-2 text-sm text-ink-500">Not checked yet.</p>}
        </div>
      </div>
    </Modal>
  )
}

function RecordForm({ record, spec: base, onClose }) {
  const editing = !!record.id
  const [done, setDone] = useState(!!record.already_done)
  const spec = specFor(base, done)
  const { register, handleSubmit, setError, formState } = useForm({ defaultValues: defaultsFor(base, true, record.answers) })
  const [serverError, setServerError] = useState(null)
  const [save, busy] = useMutation((body) => (editing ? Api.update(record.id, body) : Api.create(body)), { success: editing ? 'Record saved' : `${spec.short} recorded` })
  const err = (k) => formState.errors[k]?.message
  const submit = handleSubmit(async (body) => {
    setServerError(null)
    const clean = Object.fromEntries(allFields(spec, true).map((f) => [f.key, body[f.key] === false && f.type === 'multi' ? [] : body[f.key]]))
    const { error } = await save({ ...clean, kind: record.kind, already_done: done })
    if (!error) return onClose()
    const f = errorField(error)
    if (f) setError(f, { message: errorMessage(error) }, { shouldFocus: true })
    else setServerError(errorMessage(error))
  })
  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? (record.status === 'new' ? 'Check and approve' : 'Edit record') : `Add ${spec.title.toLowerCase()}`}
      subtitle={
        record.status === 'new'
          ? `Correct anything that is wrong, fill in the office part, then approve.${spec.needs_bishop ? ' It then goes to the Bishop to sign.' : ''}`
          : record.status === 'official' && spec.needs_bishop
            ? 'This record is signed. If you save changes, it goes back to the Bishop to sign again.'
            : spec.title
      }
      width="max-w-2xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={busy}>
            {record.status === 'new' ? 'Approve' : 'Save'}
          </Button>
        </>
      }
    >
      <form onSubmit={submit}>
        {!editing && base.can_be_done && (
          <div className="mb-5 grid grid-cols-2 gap-2 rounded-2xl bg-linen p-1">
            {[
              [false, 'Request (coming up)'],
              [true, 'Already done'],
            ].map(([v, label]) => (
              <button key={label} type="button" onClick={() => setDone(v)} className={cx('rounded-xl px-3 py-2 text-sm font-semibold transition', done === v ? 'bg-white text-altar-800 shadow-sm' : 'text-ink-600')}>
                {label}
              </button>
            ))}
          </div>
        )}
        {done && <p className="mb-4 text-sm text-ink-600">Fill in the date it was done, the place and the minister in the church office part below.</p>}
        <CeremonyFields spec={spec} register={register} err={err} office />
        <ErrorNote>{serverError}</ErrorNote>
      </form>
    </Modal>
  )
}

const STATE = { live: ['Working', 'green'], used: ['Sent', 'altar'], expired: ['Expired', 'ink'], stopped: ['Stopped', 'ink'] }

function Links({ specs, start, startDone, onClose }) {
  const { data } = useApi(() => Api.links(), [])
  const [kind, setKind] = useState(start)
  const [label, setLabel] = useState('')
  const [single, setSingle] = useState('1')
  const [days, setDays] = useState('7')
  const [done, setDone] = useState(startDone ? '1' : '0')
  const canBeDone = specs[kind].can_be_done
  const [copied, setCopied] = useState(null)
  const [make, busy] = useMutation(() => Api.makeLink({ kind, days: Number(days), single_use: single === '1', label, already_done: canBeDone && done === '1' }), { success: 'Link ready. Send it now.' })
  const [stop] = useMutation((id) => Api.stopLink(id), { success: 'Link stopped' })
  const url = (l) => `${window.location.origin}/f/${l.token}`
  const message = (l) => `Lord's Altar Ministries International${l.label ? ` — for ${l.label}` : ''}: please fill the ${specs[l.kind].title.toLowerCase()} here: ${url(l)}`
  const copy = async (l) => {
    try {
      await navigator.clipboard.writeText(url(l))
      setCopied(l.id)
    } catch {
      setCopied(null)
    }
  }
  const rows = (data || []).slice(0, 15)
  return (
    <Modal open onClose={onClose} title="Send a form link" subtitle="They fill the form on their phone and it comes straight to Records." width="max-w-xl" footer={<Button onClick={onClose}>Done</Button>}>
      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Form">
            <Select value={kind} onChange={(e) => setKind(e.target.value)}>
              {Object.entries(specs).map(([k, s]) => (
                <option key={k} value={k}>
                  {s.title}
                </option>
              ))}
            </Select>
          </Field>
          {canBeDone && (
            <Field label="Has it already happened?" hint={done === '1' ? 'The form will ask when, where and who did it.' : 'The form is for one that is coming up.'} className="sm:col-span-2">
              <Select value={done} onChange={(e) => setDone(e.target.value)}>
                <option value="0">No, first time (coming up)</option>
                <option value="1">Yes, already done, just recording it</option>
              </Select>
            </Field>
          )}
          <Field label="Who is it for? (optional)">
            <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Paul and Faith" />
          </Field>
          <Field label="Use" hint={single === '1' ? 'Closes as soon as they send it.' : 'Many people can use it, e.g. visitors at a crusade.'}>
            <Select value={single} onChange={(e) => setSingle(e.target.value)}>
              <option value="1">One person or family</option>
              <option value="0">Many people</option>
            </Select>
          </Field>
          <Field label="Works for">
            <Select value={days} onChange={(e) => setDays(e.target.value)}>
              <option value="1">1 day</option>
              <option value="3">3 days</option>
              <option value="7">7 days</option>
              <option value="14">14 days</option>
              <option value="30">30 days</option>
            </Select>
          </Field>
        </div>
        <Button icon={Plus} loading={busy} onClick={() => make()} className="w-full">
          Make link
        </Button>
        {rows.length > 0 && (
          <ul className="space-y-3">
            {rows.map((l) => (
              <li key={l.id} className={cx('rounded-2xl border p-4', l.live ? 'border-ink-100' : 'border-ink-100 bg-ink-50 opacity-80')}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-ink-900">
                    {specs[l.kind].short}
                    {l.already_done && <span className="font-normal text-ink-500"> (already done)</span>}
                    {l.label && <span className="font-normal text-ink-500"> · {l.label}</span>}
                  </span>
                  <Badge tone={STATE[l.state][1]}>{STATE[l.state][0]}</Badge>
                </div>
                <div className="mt-1 text-xs text-ink-500">
                  {l.single_use ? 'One-time' : `Open · ${l.submissions} received`} · {l.state === 'used' ? `sent ${fmtDate(l.used_at)}` : `until ${fmtDate(l.expires_at)}`}
                </div>
                {l.live && (
                  <>
                    <div className="num mt-2 break-all rounded-xl bg-linen px-3 py-2 text-xs text-ink-700">{url(l)}</div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(message(l))}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> Send on WhatsApp
                      </a>
                      <Button size="sm" variant="secondary" icon={copied === l.id ? Check : Copy} onClick={() => copy(l)}>
                        {copied === l.id ? 'Copied' : 'Copy link'}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => stop(l.id)}>
                        Stop
                      </Button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-ink-500">A link only lets someone send a form. Nobody can see any records through it.</p>
      </div>
    </Modal>
  )
}
