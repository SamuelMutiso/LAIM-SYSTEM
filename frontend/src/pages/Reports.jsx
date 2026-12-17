import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { format } from 'date-fns'
import { Eye, FileSpreadsheet } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { Reports as Api } from '../api/services'
import { pushToast, selectBranchParam } from '../app/store'
import { Button, Card, PageHeader } from '../components/ui'
import { PeriodPicker } from '../components/PeriodPicker'
import { periodRange, usePeriod } from '../lib/period'
import { branchById } from '../lib/constants'
import { REPORT_GROUPS } from '../lib/reports'
import { saveBlob, today } from '../lib/utils'

export default function Reports() {
  const dispatch = useDispatch()
  const user = useSelector((s) => s.auth.user)
  const branch_id = useSelector(selectBranchParam)
  const [query, setQuery] = useSearchParams()
  const { period, custom, setPeriod, setCustom } = usePeriod(query, setQuery)
  const [busy, setBusy] = useState(null)
  const range = periodRange(period, custom)
  const scope = user.role === 'bishop' ? (branch_id ? branchById(branch_id)?.name : 'All branches') : branchById(user.branch_id)?.name

  const download = async (kind, title) => {
    setBusy(kind)
    try {
      const blob = await Api.download(kind, { branch_id: branch_id || undefined, from: range.from || undefined, to: range.to || undefined })
      saveBlob(`LAIM-${kind}-${format(today(), 'yyyy-MM-dd')}.xlsx`, blob)
      dispatch(pushToast(`${title} downloaded`))
    } catch {
      dispatch(pushToast(`Couldn't download ${title.toLowerCase()}. Please try again.`, 'error'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div>
      <PageHeader eyebrow="Office" title="Reports" subtitle="Open any record here on your phone, tablet or computer, or download it as an Excel file." />

      <Card className="mb-6 p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="text-xs font-bold uppercase tracking-[0.14em] text-ink-400">Dates for giving and activity reports</div>
            <div className="mt-2">
              <PeriodPicker value={period} onChange={setPeriod} custom={custom} onCustom={setCustom} />
            </div>
          </div>
          <div className="text-sm text-ink-500 lg:text-right">
            <div>
              <span className="font-semibold text-ink-900">{scope}</span> · {range.label}
            </div>
            {user.role === 'bishop' && <div className="text-xs">Change the branch at the top of the page.</div>}
          </div>
        </div>
      </Card>

      <Card className="relative mb-8 overflow-hidden p-6">
        <div className="absolute inset-0 bg-gradient-to-br from-altar-900 to-altar-700" />
        <div className="absolute inset-0 bg-flame-glow opacity-50" />
        <div className="relative flex flex-col gap-4 text-white sm:flex-row sm:items-center">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/10 backdrop-blur">
            <FileSpreadsheet className="h-7 w-7 text-flame-300" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-display text-xl font-bold">Everything in one Excel file</div>
            <div className="text-sm text-altar-100">All {REPORT_GROUPS.reduce((n, g) => n + g.items.length, 0)} reports below, each on its own sheet — {scope} · {range.label}.</div>
          </div>
          <Button variant="gold" icon={FileSpreadsheet} loading={busy === 'everything'} disabled={!!busy} onClick={() => download('everything', 'Full report')}>
            Download all
          </Button>
        </div>
      </Card>

      <div className="space-y-8">
        {REPORT_GROUPS.map((g) => (
          <section key={g.title}>
            <h2 className="mb-3 px-1 text-xs font-bold uppercase tracking-[0.16em] text-ink-400">{g.title}</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {g.items.map((r) => (
                <Card key={r.kind} className="flex flex-col p-5">
                  <Link to={`/reports/${r.kind}${query.size ? `?${query}` : ''}`} className="group flex items-start gap-3">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-altar-50 text-altar-700">
                      <r.icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display font-semibold leading-snug text-ink-900 group-hover:text-altar-700">{r.title}</h3>
                      <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-ink-400">{r.dated ? range.label : 'Current list'}</div>
                    </div>
                  </Link>
                  <p className="mt-3 flex-1 text-sm text-ink-500">{r.desc}</p>
                  <div className="mt-4 flex gap-2">
                    <Link to={`/reports/${r.kind}${query.size ? `?${query}` : ''}`} aria-label={`Open ${r.title}`} className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-xl bg-altar-600 px-3 text-xs font-semibold text-white shadow-sm shadow-altar-900/20 transition hover:bg-altar-700">
                      <Eye className="h-4 w-4" /> Open
                    </Link>
                    <Button size="sm" variant="secondary" icon={FileSpreadsheet} loading={busy === r.kind} disabled={!!busy && busy !== r.kind} onClick={() => download(r.kind, r.title)}>
                      Excel
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
