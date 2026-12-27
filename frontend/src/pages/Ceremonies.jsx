import { useMemo, useState } from 'react'
import { useSelector } from 'react-redux'
import { useForm } from 'react-hook-form'
import { Baby, Check, Copy, Droplets, FileDown, Link2, MessageCircle, Pencil, Plus, Trash2 } from 'lucide-react'
import { Ceremonies as Api } from '../api/services'
import { errorField, errorMessage } from '../api/client'
import { useApi, useMutation } from '../app/hooks'
import { selectBranchParam } from '../app/store'
import CeremonyFields from '../components/CeremonyFields'
import { Badge, BranchTag, Button, Card, Empty, ErrorNote, Field, Loading, Modal, PageHeader, SearchBox, Select, Stat, Tabs } from '../components/ui'
import { CEREMONY, blankCeremony } from '../lib/ceremonies'
import { asset, cx, fmtDate } from '../lib/utils'

const STATUS = {
  new: { label: 'New · filled online', tone: 'flame' },
  approved: { label: 'Waiting for the day', tone: 'altar' },
}

export default function Ceremonies() {
  const user = useSelector((s) => s.auth.user)
  const branch_id = useSelector(selectBranchParam)
  const [kind, setKind] = useState('dedication')
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(null)
  const [editing, setEditing] = useState(null)
  const [links, setLinks] = useState(false)
  const { data, loading, error } = useApi(() => Api.list({ kind, branch_id }), [kind, branch_id])
  const canWrite = user.role === 'secretary'
  const c = CEREMONY[kind]
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (data || []).filter((r) => !q || [r.name, r.father_name, r.mother_name, r.guardian_name, r.phone, r.home_church].some((v) => v?.toLowerCase().includes(q)))
  }, [data, search])
  const year = new Date().getFullYear()
  const count = (s) => (data || []).filter((r) => r.status === s).length
  const thisYear = (data || []).filter((r) => r.ceremony_date?.startsWith(String(year))).length

  return (
    <div>
      <PageHeader
        eyebrow="Church"
        title="Dedications & baptisms"
        subtitle="Every child dedicated and every person baptised, from paper forms or forms parents fill online."
        actions={
          canWrite && (
            <>
              <Button variant="secondary" icon={Link2} onClick={() => setLinks(true)}>
                Link for parents
              </Button>
              <Button icon={Plus} onClick={() => setEditing(blankCeremony(kind))}>
                Add record
              </Button>
            </>
          )
        }
      />
      <Tabs
        tabs={[
          { key: 'dedication', label: 'Child dedications', icon: Baby },
          { key: 'baptism', label: 'Water baptisms', icon: Droplets },
        ]}
        value={kind}
        onChange={(k) => (setKind(k), setSearch(''))}
      />
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat label="New online forms" value={count('new')} sub="To check" tone="flame" />
        <Stat label="Waiting" value={count('approved')} sub="Checked, not yet done" tone="altar" />
        <Stat label={`${c.done} in ${year}`} value={thisYear} tone="scripture" />
      </div>
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-ink-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <SearchBox value={search} onChange={setSearch} placeholder="Search name, parent, phone…" className="sm:w-96" />
          <a href={asset(`forms/${c.pdf}.pdf`)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-altar-700 hover:text-altar-900">
            <FileDown className="h-4 w-4" /> Blank paper form
          </a>
        </div>
        {error ? (
          <Empty icon={Baby} title={error} />
        ) : loading || !data ? (
          <Loading rows={4} />
        ) : !rows.length ? (
          <Empty
            icon={kind === 'dedication' ? Baby : Droplets}
            title={search ? 'Nobody matches your search' : `No ${c.plural.toLowerCase()} recorded yet`}
            body={canWrite && !search ? 'Add one from a paper form, or send parents a link to fill it on their phone.' : undefined}
          />
        ) : (
          <ul className="divide-y divide-ink-100">
            {rows.map((r) => (
              <li key={r.id}>
                <button onClick={() => setOpen(r)} className={cx('flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-ink-50', r.status === 'new' && 'bg-flame-50/50')}>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-ink-900">{r.name}</div>
                    <div className="mt-0.5 truncate text-xs text-ink-500">
                      {kind === 'dedication' ? [r.father_name, r.mother_name, r.guardian_name].filter(Boolean).join(' & ') || 'No parent named' : r.phone}
                      {r.home_church && ` · ${r.home_church}`}
                    </div>
                    {user.role === 'bishop' && (
                      <div className="mt-1">
                        <BranchTag id={r.branch_id} />
                      </div>
                    )}
                  </div>
                  {r.status === 'done' ? <Badge tone="green">{`${c.done} ${fmtDate(r.ceremony_date)}`}</Badge> : <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {open && <Detail record={open} canWrite={canWrite && open.branch_id === user.branch_id} onClose={() => setOpen(null)} onEdit={() => (setEditing(open), setOpen(null))} />}
      {editing && <RecordForm record={editing} onClose={() => setEditing(null)} />}
      {links && <Links onClose={() => setLinks(false)} />}
    </div>
  )
}

function Row({ label, value }) {
  if (!value) return null
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3 py-1.5 text-sm">
      <span className="text-ink-500">{label}</span>
      <span className="whitespace-pre-line text-ink-900">{value}</span>
    </div>
  )
}

function Detail({ record: r, canWrite, onClose, onEdit }) {
  const c = CEREMONY[r.kind]
  const [asking, setAsking] = useState(false)
  const [remove, busy] = useMutation(() => Api.remove(r.id), { success: 'Record removed' })
  const gender = r.gender === 'M' ? (r.kind === 'dedication' ? 'Boy' : 'Male') : r.gender === 'F' ? (r.kind === 'dedication' ? 'Girl' : 'Female') : ''
  return (
    <Modal
      open
      onClose={onClose}
      title={r.name}
      subtitle={`${c.title} · ${r.branch}${r.source === 'online' ? ' · filled online' : ''}`}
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
              <Button variant="secondary" icon={Trash2} onClick={() => setAsking(true)}>
                Remove
              </Button>
              <Button icon={r.status === 'new' ? Check : Pencil} onClick={onEdit}>
                {r.status === 'new' ? 'Check and approve' : 'Edit'}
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
      <div className="divide-y divide-ink-100">
        <div className="pb-2">
          <Row label="Date of birth" value={r.birth_date && fmtDate(r.birth_date)} />
          <Row label="Gender" value={gender} />
          <Row label="Phone" value={r.phone} />
          <Row label="Place of birth" value={r.place_of_birth} />
          <Row label="Meaning of name" value={r.name_meaning} />
          <Row label="Home church" value={r.home_church} />
          <Row label="Home church leader" value={r.home_church_leader} />
        </div>
        {r.kind === 'dedication' ? (
          <div className="py-2">
            <Row label="Father" value={[r.father_name, r.father_phone, r.father_member].filter(Boolean).join(' · ')} />
            <Row label="Mother" value={[r.mother_name, r.mother_phone, r.mother_member].filter(Boolean).join(' · ')} />
            <Row label="Guardian" value={[r.guardian_name, r.guardian_relationship, r.guardian_phone].filter(Boolean).join(' · ')} />
            <Row label="Family stays at" value={r.residence} />
            <Row label="Preferred service" value={r.preferred_service} />
          </div>
        ) : (
          <div className="py-2">
            <Row label="Born again" value={[r.born_again_on, r.born_again_where].filter(Boolean).join(' · ')} />
            <Row label="Testimony" value={r.testimony} />
            <Row label="Discipleship class" value={r.discipleship} />
          </div>
        )}
        <div className="pt-2">
          <Row label={c.done + ' on'} value={r.ceremony_date ? fmtDate(r.ceremony_date) : 'Not yet'} />
          <Row label="Place" value={r.place} />
          <Row label="Officiating minister" value={r.minister} />
          <Row label="Approved by" value={r.approved_by} />
          <Row label="Certificate no." value={r.certificate_no} />
          <Row label="Notes" value={r.notes} />
        </div>
      </div>
    </Modal>
  )
}

function RecordForm({ record, onClose }) {
  const editing = !!record.id
  const c = CEREMONY[record.kind]
  const clean = Object.fromEntries(Object.entries({ ...blankCeremony(record.kind), ...record }).map(([k, v]) => [k, v ?? '']))
  const { register, handleSubmit, setError, formState } = useForm({ defaultValues: clean })
  const [serverError, setServerError] = useState(null)
  const [save, busy] = useMutation((body) => (editing ? Api.update(record.id, body) : Api.create(body)), { success: editing ? 'Record saved' : `${c.title} recorded` })
  const err = (k) => formState.errors[k]?.message
  const submit = handleSubmit(async (body) => {
    setServerError(null)
    const { error } = await save({ ...blankCeremony(record.kind), ...Object.fromEntries(Object.keys(blankCeremony(record.kind)).map((k) => [k, body[k] ?? ''])) })
    if (!error) return onClose()
    const f = errorField(error)
    if (f) setError(f, { message: errorMessage(error) }, { shouldFocus: true })
    else setServerError(errorMessage(error))
  })
  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? (record.status === 'new' ? 'Check and approve' : 'Edit record') : `Add ${c.title.toLowerCase()}`}
      subtitle={record.status === 'new' ? 'Correct anything the family got wrong, then save to approve it.' : 'Copy the details from the paper form.'}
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
        <CeremonyFields kind={record.kind} register={register} err={err} office />
        <ErrorNote>{serverError}</ErrorNote>
      </form>
    </Modal>
  )
}

function Links({ onClose }) {
  const { data } = useApi(() => Api.links(), [])
  const [kind, setKind] = useState('dedication')
  const [days, setDays] = useState('14')
  const [copied, setCopied] = useState(null)
  const [make, busy] = useMutation(() => Api.makeLink({ kind, days: Number(days) }), { success: 'Link ready' })
  const [stop] = useMutation((id) => Api.stopLink(id), { success: 'Link stopped' })
  const url = (l) => `${window.location.origin}/f/${l.token}`
  const message = (l) => `Lord's Altar Ministries International: please fill the ${CEREMONY[l.kind].form.toLowerCase()} here: ${url(l)}`
  const copy = async (l) => {
    try {
      await navigator.clipboard.writeText(url(l))
      setCopied(l.id)
    } catch {
      setCopied(null)
    }
  }
  const live = (data || []).filter((l) => l.live)
  return (
    <Modal
      open
      onClose={onClose}
      title="Link for parents"
      subtitle="Send this link on WhatsApp. Families fill the form on their phone and it comes straight here."
      width="max-w-xl"
      footer={<Button onClick={onClose}>Done</Button>}
    >
      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-[1fr_9rem_auto] sm:items-end">
          <Field label="Form">
            <Select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="dedication">{CEREMONY.dedication.form}</option>
              <option value="baptism">{CEREMONY.baptism.form}</option>
            </Select>
          </Field>
          <Field label="Works for">
            <Select value={days} onChange={(e) => setDays(e.target.value)}>
              <option value="7">7 days</option>
              <option value="14">14 days</option>
              <option value="30">30 days</option>
            </Select>
          </Field>
          <Button icon={Plus} loading={busy} onClick={() => make()}>
            Make link
          </Button>
        </div>
        {!live.length ? (
          <p className="rounded-2xl bg-linen p-4 text-sm text-ink-600">No links working right now. Make one, then send it to the families.</p>
        ) : (
          <ul className="space-y-3">
            {live.map((l) => (
              <li key={l.id} className="rounded-2xl border border-ink-100 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-ink-900">{CEREMONY[l.kind].form}</span>
                  <span className="text-xs text-ink-500">
                    until {fmtDate(l.expires_at)} · {l.submissions} received
                  </span>
                </div>
                <div className="num mt-2 break-all rounded-xl bg-linen px-3 py-2 text-xs text-ink-700">{url(l)}</div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" icon={copied === l.id ? Check : Copy} onClick={() => copy(l)}>
                    {copied === l.id ? 'Copied' : 'Copy link'}
                  </Button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(message(l))}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> Send on WhatsApp
                  </a>
                  <Button size="sm" variant="ghost" onClick={() => stop(l.id)}>
                    Stop link
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-ink-500">Anyone with the link can send a form, but nobody can see records through it. New forms are marked for you to check.</p>
      </div>
    </Modal>
  )
}
