import { fmtDate } from './utils'

export const specFor = (spec, done) => (done && spec.done_groups ? { ...spec, title: spec.done_title, groups: spec.done_groups } : spec)

export const allFields = (spec, office = false) => [...spec.groups.flatMap((g) => g.fields), ...(office ? spec.office || [] : [])]

export function defaultsFor(spec, office = false, answers = {}) {
  const out = {}
  for (const f of allFields(spec, office)) {
    const v = answers[f.key]
    out[f.key] = f.type === 'multi' ? (Array.isArray(v) ? v : []) : f.type === 'check' ? !!v : (v ?? '')
  }
  return { ...out, website: '' }
}

export function shown(field, value) {
  if (value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length)) return ''
  if (field.type === 'check') return value ? 'Yes' : ''
  if (field.type === 'multi') return value.join(', ')
  if (field.type === 'date') return fmtDate(value)
  if (field.type === 'select') return field.options.find((o) => o.value === value)?.label || value
  return String(value)
}

export function summaryOf(spec, answers) {
  const all = allFields(spec, true)
  return spec.summary
    .map((k) => {
      const f = all.find((x) => x.key === k)
      return f ? shown(f, answers[k]) : ''
    })
    .filter(Boolean)
    .join(' · ')
}

export const FORM_KINDS = {
  'child-dedication-request': 'dedication',
  'water-baptism-application': 'baptism',
  'marriage-application': 'marriage',
  'new-member-registration': 'new_member',
  'new-believer-decision': 'new_believer',
  'membership-transfer-letter': 'transfer',
  'visitor-card': 'visitor',
}
