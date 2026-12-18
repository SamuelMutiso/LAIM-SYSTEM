import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Check, Copy, KeyRound, LogOut, Pencil, Plus, UserCheck, UserCog, UserX } from 'lucide-react'
import { Accounts as Api } from '../api/services'
import { errorField, errorMessage } from '../api/client'
import { useApi, useMutation } from '../app/hooks'
import { Avatar, Badge, Button, Card, Empty, ErrorNote, Field, Input, Loading, Modal, PageHeader, SearchBox, Select } from '../components/ui'
import { BRANCHES, ROLES, branchById } from '../lib/constants'
import { cx, fmtDate } from '../lib/utils'

const TYPES = ['secretary', 'pastor', 'cell_leader', 'dept_leader', 'instruments', 'bishop']

export default function Accounts() {
  const { data, loading, error } = useApi(() => Api.list(), [])
  const [search, setSearch] = useState('')
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState(null)
  const [asking, setAsking] = useState(null)
  const [issued, setIssued] = useState(null)
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (data?.accounts || []).filter((a) => !q || [a.name, a.email, ROLES[a.role]?.label, branchById(a.branch_id)?.name, a.works_in].some((v) => v?.toLowerCase().includes(q)))
  }, [data, search])

  return (
    <div>
      <PageHeader
        eyebrow="System"
        title="Accounts"
        subtitle="Everyone who can sign in. Close an account and that person is signed out within seconds."
        actions={
          <Button icon={Plus} onClick={() => setAdding(true)}>
            Add account
          </Button>
        }
      />
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-ink-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <SearchBox value={search} onChange={setSearch} placeholder="Search name, email, role or branch…" className="sm:w-96" />
          {data && <span className="text-sm text-ink-500">{data.accounts.filter((a) => a.active).length} open · {data.accounts.filter((a) => !a.active).length} closed</span>}
        </div>
        {error ? (
          <Empty icon={UserCog} title={error} />
        ) : loading || !data ? (
          <Loading />
        ) : !rows.length ? (
          <Empty icon={UserCog} title="Nobody matches your search" />
        ) : (
          <ul className="divide-y divide-ink-100">
            {rows.map((a) => (
              <li key={a.id} className={cx('flex flex-col gap-3 px-4 py-4 lg:flex-row lg:items-center', !a.active && 'bg-ink-50')}>
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar name={a.name} size={40} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cx('font-semibold', a.active ? 'text-ink-900' : 'text-ink-500')}>{a.name}</span>
                      {!a.active && <Badge tone="red">Closed</Badge>}
                      {a.locked && <Badge tone="flame">Locked</Badge>}
                    </div>
                    <div className="break-all text-xs text-ink-500">{a.email}</div>
                    <div className="mt-0.5 text-xs text-ink-500">
                      {[ROLES[a.role]?.label, ['bishop', 'admin'].includes(a.role) ? 'All branches' : branchById(a.branch_id)?.short, a.works_in].filter(Boolean).join(' · ')} · {a.last_login_at ? `last signed in ${fmtDate(a.last_login_at, 'd MMM, HH:mm')}` : 'never signed in'}
                    </div>
                  </div>
                </div>
                {a.role === 'admin' ? (
                  <span className="text-xs text-ink-400">You</span>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setEditing(a)}>
                      Edit
                    </Button>
                    {a.active && (
                      <Button size="sm" variant="secondary" icon={KeyRound} onClick={() => setAsking({ kind: 'password', account: a })}>
                        Change password
                      </Button>
                    )}
                    {a.active && a.last_login_at && (
                      <Button size="sm" variant="secondary" icon={LogOut} onClick={() => setAsking({ kind: 'signout', account: a })}>
                        Sign out everywhere
                      </Button>
                    )}
                    <Button size="sm" variant={a.active ? 'danger' : 'secondary'} icon={a.active ? UserX : UserCheck} onClick={() => setAsking({ kind: a.active ? 'close' : 'open', account: a })}>
                      {a.active ? 'Close account' : 'Reopen'}
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
      {adding && <AddAccount data={data} onClose={() => setAdding(false)} onIssued={setIssued} />}
      {editing && <AddAccount data={data} account={editing} onClose={() => setEditing(null)} onIssued={setIssued} />}
      {asking && <Confirm {...asking} onClose={() => setAsking(null)} onIssued={setIssued} />}
      {issued && <Issued {...issued} onClose={() => setIssued(null)} />}
    </div>
  )
}

function useSave(save, { setError, setServerError, onDone }) {
  return async (body) => {
    setServerError(null)
    const { data, error } = await save(body)
    if (!error) return onDone(data)
    const f = errorField(error)
    if (f) setError(f, { message: errorMessage(error) }, { shouldFocus: true })
    else setServerError(errorMessage(error))
  }
}

function AddAccount({ data, account, onClose, onIssued }) {
  const editing = !!account
  const { register, handleSubmit, watch, setError, formState } = useForm({
    defaultValues: editing
      ? { role: account.role, branch_id: String(account.branch_id), cell_id: account.cell_id ? String(account.cell_id) : '', department_id: account.department_id ? String(account.department_id) : '', name: account.name, email: account.email, password: '' }
      : { role: 'secretary', branch_id: '', cell_id: '', department_id: '', name: '', email: '', password: '' },
  })
  const [serverError, setServerError] = useState(null)
  const [save, busy] = useMutation((body) => (editing ? Api.update(account.id, body) : Api.create(body)), { success: editing ? 'Account updated' : undefined })
  const err = (k) => formState.errors[k]?.message
  const role = watch('role')
  const branch = Number(watch('branch_id'))
  const submit = useSave(save, {
    setError,
    setServerError,
    onDone: (d) => {
      onClose()
      if (d.password) onIssued(d)
    },
  })
  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? 'Edit account' : 'Add account'}
      subtitle={editing ? 'Changing the type or branch signs them out, so they start fresh.' : 'Type a password, or leave it empty and the system makes one.'}
      width="max-w-lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSubmit(submit)} loading={busy}>
            {editing ? 'Save' : 'Create account'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(submit)} className="space-y-4">
        <Field label="Type of account" error={err('role')} hint={ROLES[role].scope}>
          <Select {...register('role')}>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {ROLES[t].label}
              </option>
            ))}
          </Select>
        </Field>
        {role !== 'bishop' && (
          <Field label="Branch" error={err('branch_id')}>
            <Select {...register('branch_id', { required: 'Choose the branch' })}>
              <option value="">Choose…</option>
              {BRANCHES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {role === 'cell_leader' && (
          <Field label="Home church" error={err('cell_id')}>
            <Select {...register('cell_id', { required: 'Choose the home church' })} disabled={!branch}>
              <option value="">{branch ? 'Choose…' : 'Choose the branch first'}</option>
              {(data?.cells || []).filter((c) => c.branch_id === branch).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {role === 'dept_leader' && (
          <Field label="Department" error={err('department_id')}>
            <Select {...register('department_id', { required: 'Choose the department' })} disabled={!branch}>
              <option value="">{branch ? 'Choose…' : 'Choose the branch first'}</option>
              {(data?.departments || []).filter((c) => c.branch_id === branch).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Person’s name" error={err('name')}>
          <Input autoComplete="off" {...register('name', { required: 'Enter the person’s name' })} error={err('name')} />
        </Field>
        <Field label="Login email" error={err('email')} hint="It is only used to sign in.">
          <Input type="email" autoComplete="off" {...register('email', { required: 'Enter an email' })} error={err('email')} />
        </Field>
        {!editing && (
          <Field label="Password (optional)" error={err('password')} hint="At least 10 characters. Leave empty for a made-up one.">
            <Input autoComplete="new-password" {...register('password')} error={err('password')} />
          </Field>
        )}
        <ErrorNote>{serverError}</ErrorNote>
      </form>
    </Modal>
  )
}

const ASK = {
  close: { title: 'Close this account?', body: 'They are signed out on every device and can’t sign in again. Records they entered stay in the system.', action: 'Close account', variant: 'danger', run: (id) => Api.setActive(id, false) },
  open: { title: 'Reopen this account?', body: 'They get a new password. The old one will not work.', action: 'Reopen account', variant: 'primary', run: (id) => Api.setActive(id, true) },
  password: { title: 'Change password', body: 'The old password stops working and they are signed out on every device.', action: 'Change password', variant: 'primary', run: (id, password) => Api.resetPassword(id, { password }), typed: true },
  signout: { title: 'Sign out everywhere?', body: 'They are signed out on every phone and computer. Their password stays the same.', action: 'Sign out everywhere', variant: 'primary', run: (id) => Api.signOut(id) },
}

function Confirm({ kind, account, onClose, onIssued }) {
  const ask = ASK[kind]
  const [serverError, setServerError] = useState(null)
  const [password, setPassword] = useState('')
  const [run, busy] = useMutation(() => ask.run(account.id, password), { success: { close: `${account.name}’s account is closed`, signout: `${account.name} is signed out everywhere` }[kind] })
  const go = async () => {
    setServerError(null)
    const { data, error } = await run()
    if (error) return setServerError(errorMessage(error))
    onClose()
    if (data.password) onIssued(data)
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={ask.title}
      subtitle={`${account.name} · ${account.email}`}
      width="max-w-md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant={ask.variant} onClick={go} loading={busy}>
            {ask.action}
          </Button>
        </>
      }
    >
      <p className="text-sm text-ink-700">{ask.body}</p>
      {ask.typed && (
        <div className="mt-4">
          <Field label="New password (optional)" hint="At least 10 characters. Leave empty and the system makes one.">
            <Input autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
        </div>
      )}
      <ErrorNote>{serverError}</ErrorNote>
    </Modal>
  )
}

function Issued({ account, password, onClose }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`LAIM Office\n${window.location.origin}/login\nEmail: ${account.email}\nPassword: ${password}`)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }
  return (
    <Modal open onClose={onClose} title="Login ready" subtitle={`For ${account.name}. The password is shown only once.`} width="max-w-md" footer={<Button onClick={onClose}>Done</Button>}>
      <div className="space-y-3">
        <div className="rounded-2xl bg-linen p-4">
          <div className="text-xs font-semibold uppercase text-ink-400">Email</div>
          <div className="num break-all font-semibold text-ink-900">{account.email}</div>
          <div className="mt-3 text-xs font-semibold uppercase text-ink-400">Password</div>
          <div className="num text-lg font-bold tracking-wide text-altar-700">{password}</div>
        </div>
        <Button variant="secondary" icon={copied ? Check : Copy} onClick={copy}>
          {copied ? 'Copied' : 'Copy details'}
        </Button>
        <p className="text-xs text-ink-500">They should change it after signing in, with the key button next to Sign out.</p>
      </div>
    </Modal>
  )
}
