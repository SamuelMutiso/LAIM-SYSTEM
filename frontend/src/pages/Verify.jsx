import { useParams } from 'react-router-dom'
import { BadgeCheck, XCircle } from 'lucide-react'
import { PublicForms } from '../api/services'
import { useApi } from '../app/hooks'
import { LogoMark } from '../components/Brand'
import { Card, Loading } from '../components/ui'
import { fmtDate } from '../lib/utils'

export default function Verify() {
  const { code } = useParams()
  const { data, error, loading } = useApi(() => PublicForms.verify(code), [code])
  return (
    <div className="min-h-screen bg-linen px-4 py-8">
      <div className="mx-auto max-w-lg">
        <div className="mb-6 flex items-center gap-3">
          <LogoMark className="h-12 w-14 shrink-0" />
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.14em] text-altar-700">Lord’s Altar Ministries International</div>
            <h1 className="font-display text-2xl font-bold text-ink-900">Check a church record</h1>
          </div>
        </div>
        <Card className="p-6">
          {loading ? (
            <Loading rows={3} />
          ) : error ? (
            <div className="text-center">
              <XCircle className="mx-auto h-12 w-12 text-scripture-600" />
              <p className="mt-3 text-ink-700">{error}</p>
            </div>
          ) : (
            <div className="text-center">
              <BadgeCheck className="mx-auto h-12 w-12 text-emerald-600" />
              <h2 className="mt-3 font-display text-xl font-bold text-ink-900">This is a genuine record</h2>
              <dl className="mt-4 space-y-2 text-left text-sm">
                {[
                  ['Record', data.title],
                  ['Name', data.name],
                  ['Branch', data.branch],
                  ['Date', data.ceremony_date && fmtDate(data.ceremony_date)],
                  ['Approved by', data.signed_by],
                  ['Signed on', fmtDate(data.signed_on)],
                  ['Check code', data.code],
                ]
                  .filter(([, v]) => v)
                  .map(([k, v]) => (
                    <div key={k} className="grid grid-cols-[7rem_1fr] gap-3 border-b border-ink-100 pb-2">
                      <dt className="text-ink-500">{k}</dt>
                      <dd className="font-semibold text-ink-900">{v}</dd>
                    </div>
                  ))}
              </dl>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
