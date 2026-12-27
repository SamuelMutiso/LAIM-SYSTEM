import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { Download, ExternalLink, FileText, FolderOpen, Link2, PenLine, Printer } from 'lucide-react'
import { Button, Card, PageHeader } from '../components/ui'
import { asset } from '../lib/utils'
import { FORM_KINDS } from '../lib/ceremonies'

const DONE_KINDS = ['dedication', 'baptism', 'marriage']

const FORMS = [
  { slug: 'home-church-report', title: 'Home Church Report', desc: 'Thursday cell report — attendance, preaching, visitors and offering.', online: '/home-church', pages: 1 },
  { slug: 'new-member-registration', title: 'New Member Registration', desc: 'Personal details, contacts, family, home church and spiritual background.', pages: 1 },
  { slug: 'member-details-sheet', title: 'Member Details Sheet', desc: 'One line per person — name, phone, date of birth, marital status, area and home church. For collecting details at the church door.', pages: 1 },
  { slug: 'new-believer-decision', title: 'New Believer / Salvation Decision', desc: 'For someone who has just given their life to Christ — follow-up details.', pages: 1 },
  { slug: 'water-baptism-application', title: 'Water Baptism Application', desc: 'Candidate details, salvation testimony and pastor’s approval.', pages: 1 },
  { slug: 'child-dedication-request', title: 'Child Dedication Request', desc: 'Child and parents’ details for dedication on a Sunday service.', pages: 1 },
  { slug: 'marriage-application', title: 'Marriage / Wedding Application', desc: 'Couple details, counselling sessions and wedding date request.', pages: 1 },
  { slug: 'membership-transfer-letter', title: 'Membership Transfer Letter', desc: 'Letter of transfer to or from another branch or church.', pages: 1 },
  { slug: 'visitor-card', title: 'Visitor Card', desc: 'Quick card for first-time visitors — two per page, cut in half.', pages: 1 },
]

export default function Forms() {
  const user = useSelector((s) => s.auth.user)
  return (
    <div>
      <PageHeader eyebrow="Church" title="Forms" subtitle="Print a form, or send a link so people fill it on their phone and it comes straight to Records." />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {FORMS.map((f) => (
          <Card key={f.slug} className="group flex flex-col overflow-hidden">
            <a href={asset(`forms/${f.slug}.pdf`)} target="_blank" rel="noreferrer" className="relative block aspect-[1/1.18] overflow-hidden border-b border-ink-100 bg-linen">
              <img
                src={asset(`forms/thumbs/${f.slug}.png`)}
                alt={`${f.title} preview`}
                loading="lazy"
                className="absolute inset-x-6 top-6 w-[calc(100%-3rem)] rounded-md bg-white shadow-lift transition duration-300 group-hover:-translate-y-1 group-hover:rotate-[-0.5deg]"
              />
            </a>
            <div className="flex flex-1 flex-col p-5">
              <div className="flex items-start gap-2">
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-scripture-600" />
                <h3 className="font-display font-semibold leading-snug">{f.title}</h3>
              </div>
              <p className="mt-1.5 flex-1 text-sm text-ink-500">{f.desc}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <a href={asset(`forms/${f.slug}.pdf`)} download className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-altar-600 px-3 text-xs font-semibold text-white hover:bg-altar-700">
                  <Download className="h-3.5 w-3.5" /> PDF
                </a>
                <a
                  href={asset(`forms/${f.slug}.pdf`)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-ink-200 px-3 text-xs font-semibold text-ink-700 hover:bg-ink-100/50"
                >
                  <Printer className="h-3.5 w-3.5" /> Open & print
                </a>
                {FORM_KINDS[f.slug] && user.role === 'secretary' && !DONE_KINDS.includes(FORM_KINDS[f.slug]) && (
                  <Link to={`/records?kind=${FORM_KINDS[f.slug]}&link=1`}>
                    <Button size="sm" variant="gold" icon={Link2}>
                      Send link
                    </Button>
                  </Link>
                )}
                {FORM_KINDS[f.slug] && ['bishop', 'pastor', 'secretary'].includes(user.role) && (
                  <Link to={`/records?kind=${FORM_KINDS[f.slug]}`}>
                    <Button size="sm" variant="secondary" icon={FolderOpen}>
                      Records
                    </Button>
                  </Link>
                )}
                {f.online && user.role !== 'dept_leader' && (
                  <Link to={f.online}>
                    <Button size="sm" variant="gold" icon={ExternalLink}>
                      {user.role === 'cell_leader' ? 'Fill online' : 'Online reports'}
                    </Button>
                  </Link>
                )}
              </div>
              {DONE_KINDS.includes(FORM_KINDS[f.slug]) && user.role === 'secretary' && (
                <div className="mt-4 space-y-2 border-t border-ink-100 pt-4">
                  {[
                    ['Request', 'For one that is coming up', `link=1`, null],
                    ['Already done', 'Record one that has happened, for a certificate', `link=1&done=1`, 'add=done'],
                  ].map(([title, hint, link, add]) => (
                    <div key={title} className="rounded-xl bg-linen p-3">
                      <div className="text-sm font-semibold text-ink-900">{title}</div>
                      <div className="text-xs text-ink-500">{hint}</div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Link to={`/records?kind=${FORM_KINDS[f.slug]}&${link}`}>
                          <Button size="sm" variant="gold" icon={Link2}>
                            Send link
                          </Button>
                        </Link>
                        {add && (
                          <Link to={`/records?kind=${FORM_KINDS[f.slug]}&${add}`}>
                            <Button size="sm" variant="secondary" icon={PenLine}>
                              Fill it now
                            </Button>
                          </Link>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
