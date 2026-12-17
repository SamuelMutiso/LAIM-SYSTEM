import { useMemo, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { format } from 'date-fns'
import { ArrowLeft, ChevronDown, FileSpreadsheet, FileText } from 'lucide-react'
import { Reports as Api } from '../api/services'
import { useApi } from '../app/hooks'
import { pushToast, selectBranchParam } from '../app/store'
import { Button, Card, Empty, Loading, PageHeader, SearchBox } from '../components/ui'
import { PeriodPicker } from '../components/PeriodPicker'
import { periodRange, usePeriod } from '../lib/period'
import { REPORT_CARD, reportByKind } from '../lib/reports'
import { cx, fmtDate, num, saveBlob, today } from '../lib/utils'

const PAGE = 50
const ISO = /^\d{4}-\d{2}-\d{2}$/

const show = (v, money) => {
  if (v === null || v === undefined || v === '') return ''
  if (typeof v === 'number') return money ? num(v) : v.toLocaleString('en-KE')
  return ISO.test(v) ? fmtDate(v) : v
}

function RowCard({ headers, row, money, card }) {
  const [open, setOpen] = useState(false)
  const at = (h) => {
    const i = headers.indexOf(h)
    return show(row[i], money.includes(i))
  }
  const details = headers.map((h, i) => [h, show(row[i], money.includes(i))]).filter(([h, v]) => v !== '' && h !== card.main)
  return (
    <li>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
        <span className="min-w-0 flex-1">
          <span className="block break-words font-semibold text-ink-900">{at(card.main) || '—'}</span>
          <span className="block text-xs text-ink-500">{card.sub.map(at).filter(Boolean).join(' · ')}</span>
        </span>
        <span className="max-w-[45%] shrink-0 text-right text-sm font-semibold text-altar-800">{at(card.side)}</span>
        <ChevronDown className={cx('h-4 w-4 shrink-0 text-ink-400 transition', open && 'rotate-180')} />
      </button>
      {open && (
        <dl className="space-y-2 bg-ink-50 px-4 py-3 text-sm">
          {details.map(([h, v]) => (
            <div key={h} className="flex justify-between gap-4">
              <dt className="shrink-0 text-ink-500">{h}</dt>
              <dd className="min-w-0 break-words text-right font-medium text-ink-900">{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  )
}

export default function ReportPage() {
  const { kind } = useParams()
  const report = reportByKind(kind)
  const dispatch = useDispatch()
  const branch_id = useSelector(selectBranchParam)
  const [query, setQuery] = useSearchParams()
  const { period, custom, setPeriod, setCustom } = usePeriod(query, setQuery)
  const range = periodRange(period, custom)
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [busy, setBusy] = useState(false)
  const params = { branch_id: branch_id || undefined, from: (report?.dated && range.from) || undefined, to: (report?.dated && range.to) || undefined }
  const { data, loading, error } = useApi(() => (report ? Api.view(kind, params) : Promise.resolve(null)), [kind, params])

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    const all = data?.rows || []
    return q ? all.filter((r) => r.some((v, i) => show(v, data.money.includes(i)).toString().toLowerCase().includes(q))) : all
  }, [data, search])

  if (!report) return <Navigate to="/reports" replace />

  const download = async () => {
    setBusy(true)
    try {
      saveBlob(`LAIM-${kind}-${format(today(), 'yyyy-MM-dd')}.xlsx`, await Api.download(kind, params))
      dispatch(pushToast(`${report.title} downloaded`))
    } catch {
      dispatch(pushToast(`Couldn't download ${report.title.toLowerCase()}. Please try again.`, 'error'))
    } finally {
      setBusy(false)
    }
  }

  const card = REPORT_CARD[kind]
  const numeric = (i) => data.money.includes(i) || typeof data.rows[0]?.[i] === 'number'
  const totals = data?.total ? data.headers.map((h, i) => [h, data.total[i], data.money.includes(i)]).filter(([, v]) => typeof v === 'number') : []

  return (
    <div>
      <Link to={`/reports${query.size ? `?${query}` : ''}`} className="mb-3 inline-flex items-center gap-1.5 py-1 text-sm font-semibold text-altar-700 hover:text-altar-900">
        <ArrowLeft className="h-4 w-4" /> All reports
      </Link>
      <PageHeader
        eyebrow="Report"
        title={report.title}
        subtitle={`${data?.branch ? `${data.branch} · ` : ''}${report.dated ? range.label : 'Current list'}`}
        actions={
          <Button variant="secondary" icon={FileSpreadsheet} loading={busy} onClick={download}>
            Download Excel
          </Button>
        }
      />
      {report.dated && (
        <div className="mb-4">
          <PeriodPicker value={period} onChange={setPeriod} custom={custom} onCustom={setCustom} />
        </div>
      )}
      {totals.length > 0 && data.rows.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {totals.map(([h, v, m]) => (
            <Card key={h} className="px-4 py-3">
              <div className="text-xs text-ink-500">{h}</div>
              <div className="font-display text-lg font-bold text-ink-900">{show(v, m)}</div>
            </Card>
          ))}
        </div>
      )}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-ink-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <SearchBox
            value={search}
            onChange={(v) => {
              setSearch(v)
              setLimit(PAGE)
            }}
            placeholder="Search this report…"
            className="sm:w-80"
          />
          {data && (
            <span className="text-sm text-ink-500">
              {rows.length.toLocaleString('en-KE')} {rows.length === 1 ? 'entry' : 'entries'}
            </span>
          )}
        </div>
        {error ? (
          <Empty icon={FileText} title={error} />
        ) : loading || !data ? (
          <Loading rows={8} />
        ) : rows.length === 0 ? (
          <Empty icon={FileText} title={search ? 'Nothing matches your search' : 'No records for this period'} body={search ? 'Try a different word.' : 'Choose other dates or another branch.'} />
        ) : (
          <>
            <ul className="divide-y divide-ink-100 lg:hidden">
              {rows.slice(0, limit).map((r, i) => (
                <RowCard key={i} headers={data.headers} row={r} money={data.money} card={card} />
              ))}
            </ul>
            <div className="hidden overflow-x-auto scrollbar-thin lg:block">
              <table className="w-full">
                <thead className="bg-ink-50">
                  <tr>
                    {data.headers.map((h, i) => (
                      <th key={h} className={cx('th', numeric(i) && 'text-right')}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {rows.slice(0, limit).map((r, i) => (
                    <tr key={i} className="hover:bg-ink-50">
                      {r.map((v, n) => (
                        <td key={n} className={cx('td', numeric(n) && 'text-right tabular-nums', typeof v === 'string' && v.length > 40 ? 'min-w-[260px]' : 'whitespace-nowrap')}>
                          {show(v, data.money.includes(n))}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > limit && (
              <div className="border-t border-ink-100 p-4 text-center">
                <Button variant="secondary" onClick={() => setLimit((n) => n + PAGE)}>
                  Show more ({(rows.length - limit).toLocaleString('en-KE')} left)
                </Button>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  )
}
