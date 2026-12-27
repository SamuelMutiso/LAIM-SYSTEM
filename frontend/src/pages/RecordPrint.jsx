import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Award, FileText, Printer } from 'lucide-react'
import { Ceremonies as Api } from '../api/services'
import { useApi } from '../app/hooks'
import { LogoMark } from '../components/Brand'
import Stamp from '../components/Stamp'
import { Button, Loading } from '../components/ui'
import { shown, specFor } from '../lib/ceremonies'
import { cx, fmtDate } from '../lib/utils'

const CERT = {
  dedication: {
    title: 'Certificate of Dedication',
    line: (r, a) => (
      <>
        <Name>{r.name}</Name>
        {(a.father_name || a.mother_name) && <p>child of {[a.father_name, a.mother_name].filter(Boolean).join(' and ')},</p>}
        <p>was dedicated to the Lord{when(a)}.</p>
      </>
    ),
    verse: ['Therefore also I have lent him to the LORD; as long as he liveth he shall be lent to the LORD.', '1 Samuel 1:28'],
  },
  baptism: {
    title: 'Certificate of Baptism',
    line: (r, a) => (
      <>
        <Name>{r.name}</Name>
        <p>was baptised in water in the name of the Father, and of the Son, and of the Holy Ghost{when(a)}.</p>
      </>
    ),
    verse: ['Go ye therefore, and teach all nations, baptizing them in the name of the Father, and of the Son, and of the Holy Ghost.', 'Matthew 28:19'],
  },
  marriage: {
    title: 'Certificate of Holy Matrimony',
    line: (r, a) => (
      <>
        <Name>{a.groom_name || r.name}</Name>
        <p>and</p>
        <Name>{a.bride_name}</Name>
        <p>were joined together in holy matrimony{when(a)}.</p>
      </>
    ),
    verse: ['What therefore God hath joined together, let not man put asunder.', 'Mark 10:9'],
    note: 'This church certificate does not replace the marriage certificate issued by the Registrar of Marriages.',
  },
  new_member: {
    title: 'Certificate of Membership',
    line: (r, a) => (
      <>
        <Name>{r.name}</Name>
        <p>
          was received as a member of Lord’s Altar Ministries International, {r.branch}
          {a.ceremony_date ? `, on ${long(a.ceremony_date)}` : ''}.
        </p>
      </>
    ),
    verse: ['Now therefore ye are no more strangers and foreigners, but fellowcitizens with the saints, and of the household of God.', 'Ephesians 2:19'],
  },
}

function long(d) {
  return d ? new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : ''
}

function when(a) {
  return [a.ceremony_date && ` on ${long(a.ceremony_date)}`, a.place && ` at ${a.place}`, a.minister && `, by ${a.minister}`].filter(Boolean).join('')
}

function Name({ children }) {
  return <div className="my-1 font-serif text-[30px] font-bold italic leading-tight text-altar-900">{children}</div>
}

function wide(f) {
  return ['textarea', 'multi', 'check'].includes(f.type) || f.label.length > 34
}

function Box({ title, fields, answers, tone = 'altar' }) {
  const rows = fields.map((f) => [f, shown(f, answers[f.key])]).filter(([, v]) => v)
  if (!rows.length) return null
  return (
    <section className="mt-4 break-inside-avoid rounded-md border border-ink-300">
      <h2 className={cx('rounded-t-md px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-white', tone === 'flame' ? 'bg-flame-700' : 'bg-altar-800')}>{title}</h2>
      <div className="grid grid-cols-2 gap-x-6 gap-y-2 px-3 py-3">
        {rows.map(([f, v]) =>
          f.type === 'check' ? (
            <div key={f.key} className="col-span-2 flex items-start gap-2 text-[12px] text-ink-700">
              <span className="mt-0.5 grid h-3.5 w-3.5 shrink-0 place-items-center border border-ink-700 text-[10px] leading-none">✓</span>
              {f.label}
            </div>
          ) : (
            <div key={f.key} className={wide(f) ? 'col-span-2' : ''}>
              <div className="text-[9.5px] font-semibold uppercase tracking-wide text-ink-500">{f.label}</div>
              <div className="min-h-[20px] whitespace-pre-line border-b border-dotted border-ink-400 pb-0.5 text-[13px] font-medium text-ink-900">{v}</div>
            </div>
          ),
        )}
      </div>
    </section>
  )
}

function Seal({ r, className }) {
  const official = r.status === 'official'
  return (
    <div className={cx('flex items-end gap-4', className)}>
      <div className="w-56">
        <div className="flex h-16 items-end justify-center">{official && r.signature && <img src={r.signature} alt="Bishop’s signature" className="max-h-16 max-w-full" />}</div>
        <div className="border-t border-ink-700 pt-1 text-[11px] text-ink-600">
          <div className="font-semibold text-ink-900">{official && r.signed_by ? r.signed_by : 'Bishop'}</div>
          Bishop{official && r.signed_at ? ` · ${fmtDate(r.signed_at)}` : ''}
        </div>
      </div>
      {official ? (
        <Stamp className="h-32 w-32 opacity-90" />
      ) : (
        <div className="grid h-28 w-28 place-items-center rounded-full border-2 border-dashed border-ink-300 text-center text-[10px] text-ink-400">Church stamp</div>
      )}
    </div>
  )
}

function Watermark({ r }) {
  if (r.status === 'official') return null
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center overflow-hidden">
      <div className="-rotate-[28deg] whitespace-nowrap text-[42px] font-black uppercase tracking-widest text-scripture-600/15">Not yet approved by the Bishop</div>
    </div>
  )
}

function Check({ r }) {
  if (!r.sign_code) return null
  return (
    <span>
      Check code <b className="num">{r.sign_code}</b> · confirm at {window.location.host}/verify/{r.sign_code}
    </span>
  )
}

function FormCopy({ r, spec }) {
  return (
    <article className="relative mx-auto max-w-[210mm] bg-white p-[12mm] shadow-lift print:max-w-none print:p-0 print:shadow-none">
      <Watermark r={r} />
      <div className="flex items-center gap-4 border-b-2 border-altar-800 pb-3">
        <LogoMark className="h-16 w-16 shrink-0" />
        <div className="flex-1">
          <div className="text-[12px] font-bold uppercase tracking-[0.16em] text-altar-800">Lord’s Altar Ministries International</div>
          <h1 className="font-display text-[24px] font-bold leading-tight text-ink-900">{spec.title}</h1>
          <div className="text-[11px] text-ink-500">
            {r.branch} · received {fmtDate(r.created_at)}
            {r.source === 'online' ? ' · filled online' : ''}
          </div>
        </div>
        <div
          className={cx(
            'rounded-md border-2 px-2 py-1 text-center text-[10px] font-bold uppercase leading-tight',
            r.status === 'official' ? 'border-emerald-700 text-emerald-700' : 'border-scripture-600 text-scripture-600',
          )}
        >
          {r.status === 'official' ? (
            'Official record'
          ) : (
            <>
              Not yet
              <br />
              approved
            </>
          )}
        </div>
      </div>
      {spec.groups.map((g) => (
        <Box key={g.title} title={g.title} fields={g.fields} answers={r.answers} />
      ))}
      <Box title="For church office use" fields={spec.office} answers={r.answers} tone="flame" />
      <section className="mt-6 flex flex-wrap items-end justify-between gap-6 break-inside-avoid">
        <div className="w-56">
          <div className="flex h-16 items-end text-[13px] font-medium text-ink-900">{r.answers.approved_by}</div>
          <div className="border-t border-ink-700 pt-1 text-[11px] text-ink-600">Checked by (branch secretary / pastor)</div>
        </div>
        {spec.needs_bishop && <Seal r={r} />}
      </section>
      <footer className="mt-6 flex flex-wrap justify-between gap-2 border-t border-ink-200 pt-2 text-[9.5px] text-ink-500">
        <span>“The fire shall ever be burning upon the altar; it shall never go out.” — Leviticus 6:13</span>
        <Check r={r} />
      </footer>
    </article>
  )
}

function Certificate({ r, cert }) {
  const a = r.answers
  return (
    <div className="mx-auto w-[297mm] max-w-none overflow-hidden bg-white shadow-lift print:shadow-none">
      <article className="relative flex h-[210mm] flex-col p-[9mm]">
        <Watermark r={r} />
        <div className="flex flex-1 flex-col rounded-sm border-[3px] border-altar-800 p-[2.5mm]">
          <div className="flex flex-1 flex-col items-center border border-flame-500 px-[16mm] py-[8mm] text-center">
            <LogoMark className="h-20 w-24" />
            <div className="mt-2 text-[13px] font-bold uppercase tracking-[0.28em] text-altar-800">Lord’s Altar Ministries International</div>
            <div className="text-[11px] uppercase tracking-[0.2em] text-ink-500">{r.branch}</div>
            <h1 className="mt-4 font-serif text-[34px] font-bold uppercase tracking-[0.08em] text-flame-700">{cert.title}</h1>
            <p className="mt-3 font-serif text-[15px] italic text-ink-600">This is to certify that</p>
            <div className="mt-1 max-w-[220mm] font-serif text-[16px] leading-relaxed text-ink-800">{cert.line(r, a)}</div>
            <p className="mt-4 max-w-[190mm] font-serif text-[13px] italic text-ink-600">
              “{cert.verse[0]}” <span className="not-italic">— {cert.verse[1]} (KJV)</span>
            </p>
            <div className="mt-auto flex w-full items-end justify-between pt-4">
              <div className="w-60 text-left">
                <div className="flex h-14 items-end text-[14px] font-medium text-ink-900">{a.minister}</div>
                <div className="border-t border-ink-700 pt-1 text-[11px] text-ink-600">Officiating minister</div>
              </div>
              <Seal r={r} />
            </div>
            <div className="mt-3 flex w-full justify-between text-[9.5px] text-ink-500">
              <span>{a.certificate_no ? `Certificate no. ${a.certificate_no}` : ''}</span>
              <span>{cert.note}</span>
              <Check r={r} />
            </div>
          </div>
        </div>
      </article>
    </div>
  )
}

export default function RecordPrint() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { data: r } = useApi(() => Api.one(id), [id])
  const { data: specs } = useApi(() => Api.specs(), [])
  if (!r || !specs) return <Loading rows={6} />
  const spec = specFor(specs[r.kind], r.already_done)
  const cert = CERT[r.kind]
  const asCert = !!cert && params.get('as') === 'certificate'
  return (
    <div className="min-h-screen overflow-x-auto bg-ink-100 py-6 print:min-h-0 print:overflow-visible print:bg-white print:py-0" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
      <style>{asCert ? '@page { size: A4 landscape; margin: 0 }' : '@page { size: A4 portrait; margin: 12mm }'}</style>
      <div className="mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center gap-2 px-4 print:hidden">
        <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(-1)}>
          Back
        </Button>
        {cert && (
          <div className="flex rounded-xl border border-ink-200 bg-white p-1">
            {[
              ['', 'A4 form', FileText],
              ['certificate', 'Certificate', Award],
            ].map(([k, label, I]) => (
              <button
                key={label}
                onClick={() => setParams(k ? { as: k } : {}, { replace: true })}
                className={cx('inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold', (k === 'certificate') === asCert ? 'bg-altar-600 text-white' : 'text-ink-600')}
              >
                <I className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>
        )}
        <Button icon={Printer} className="ml-auto" onClick={() => window.print()}>
          Print / Save as PDF
        </Button>
        {r.status !== 'official' && (
          <p className="w-full text-sm text-scripture-700">This record is not official yet{spec.needs_bishop ? ' — the Bishop has not approved and signed it' : ''}. It prints with a “not yet approved” mark.</p>
        )}
      </div>
      {asCert ? <Certificate r={r} cert={cert} /> : <FormCopy r={r} spec={spec} />}
    </div>
  )
}
