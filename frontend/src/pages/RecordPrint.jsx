import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Printer } from 'lucide-react'
import { Ceremonies as Api } from '../api/services'
import { useApi } from '../app/hooks'
import { LogoMark } from '../components/Brand'
import { Button, Loading } from '../components/ui'
import { shown } from '../lib/ceremonies'
import { fmtDate } from '../lib/utils'

function Section({ title, fields, answers }) {
  const rows = fields.map((f) => [f, shown(f, answers[f.key])]).filter(([, v]) => v)
  if (!rows.length) return null
  return (
    <section className="mt-5 break-inside-avoid">
      <h2 className="border-b-2 border-altar-700 pb-1 text-xs font-bold uppercase tracking-[0.14em] text-altar-700">{title}</h2>
      <table className="mt-1 w-full text-sm">
        <tbody>
          {rows.map(([f, v]) => (
            <tr key={f.key} className="border-b border-ink-100 align-top">
              <td className="w-[38%] py-1.5 pr-3 text-ink-500">{f.type === 'check' && f.label.length > 40 ? 'Permission to keep details' : f.label}</td>
              <td className="whitespace-pre-line py-1.5 font-medium text-ink-900">{f.type === 'check' && f.label.length > 40 ? 'Agreed' : v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

export default function RecordPrint() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { data: r } = useApi(() => Api.one(id), [id])
  const { data: specs } = useApi(() => Api.specs(), [])
  if (!r || !specs) return <Loading rows={6} />
  const spec = specs[r.kind]
  return (
    <div className="min-h-screen bg-ink-100 py-6 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-[210mm] justify-end gap-2 px-4 print:hidden">
        <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(-1)}>
          Back
        </Button>
        <span className="mr-auto hidden self-center text-sm text-ink-600 sm:block">Print it, or choose “Save as PDF” to send it on WhatsApp or email.</span>
        <Button icon={Printer} onClick={() => window.print()}>
          Print / Save as PDF
        </Button>
      </div>
      <article className="mx-auto max-w-[210mm] bg-white p-[14mm] shadow-lift print:max-w-none print:p-0 print:shadow-none">
        <header className="flex items-center gap-4 border-b border-ink-200 pb-4">
          <LogoMark className="h-14 w-16 shrink-0" />
          <div className="flex-1">
            <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-altar-700">Lord’s Altar Ministries International</div>
            <h1 className="font-display text-2xl font-bold text-ink-900">{spec.title}</h1>
            <div className="text-xs text-ink-500">
              {r.branch} · received {fmtDate(r.created_at)}
              {r.source === 'online' ? ' · filled online' : ''}
            </div>
          </div>
        </header>
        {spec.groups.map((g) => (
          <Section key={g.title} title={g.title} fields={g.fields} answers={r.answers} />
        ))}
        <Section title="Church office" fields={spec.office} answers={r.answers} />
        <section className="mt-10 grid grid-cols-3 gap-6 break-inside-avoid text-xs text-ink-500">
          {['Pastor / Bishop — name', 'Signature', 'Date'].map((t) => (
            <div key={t}>
              <div className="h-10 border-b border-ink-400" />
              <div className="mt-1">{t}</div>
            </div>
          ))}
          <div className="col-span-3 mt-2 grid h-28 w-52 place-items-center rounded-lg border-2 border-dashed border-ink-300 text-ink-400">Church stamp</div>
        </section>
        <footer className="mt-8 border-t border-ink-100 pt-2 text-[10px] text-ink-400">“The fire shall ever be burning upon the altar; it shall never go out.” — Leviticus 6:13 · LAIM Office</footer>
      </article>
    </div>
  )
}
