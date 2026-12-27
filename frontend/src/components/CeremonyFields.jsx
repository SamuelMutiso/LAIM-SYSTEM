import { Field, Input, Select, Textarea } from './ui'
import { cx } from '../lib/utils'

function One({ f, register, err }) {
  const rules = f.required && f.type !== 'check' ? { required: `Please fill in: ${f.label}` } : undefined
  if (f.type === 'check')
    return (
      <label className="flex items-start gap-3 rounded-2xl border border-ink-200 p-4 text-sm text-ink-700 sm:col-span-2">
        <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-altar-600" {...register(f.key, f.required ? { required: 'Please tick this box to continue.' } : undefined)} />
        <span>
          {f.label}
          {err(f.key) && <span className="mt-1 block text-xs font-medium text-scripture-600">{err(f.key)}</span>}
        </span>
      </label>
    )
  if (f.type === 'multi')
    return (
      <div className="sm:col-span-2">
        <span className="label">{f.label}</span>
        <div className="flex flex-wrap gap-2">
          {f.options.map((o) => (
            <label key={o.value} className="flex items-center gap-2 rounded-xl border border-ink-200 px-3 py-2 text-sm text-ink-700 has-[:checked]:border-altar-400 has-[:checked]:bg-altar-50">
              <input type="checkbox" value={o.value} className="h-4 w-4 accent-altar-600" {...register(f.key)} />
              {o.label}
            </label>
          ))}
        </div>
      </div>
    )
  if (f.type === 'select')
    return (
      <Field label={f.label} error={err(f.key)}>
        <Select {...register(f.key, rules)} error={err(f.key)}>
          {f.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
    )
  if (f.type === 'textarea')
    return (
      <Field label={f.label} error={err(f.key)} className="sm:col-span-2">
        <Textarea rows={3} {...register(f.key, rules)} />
      </Field>
    )
  const type = { date: 'date', phone: 'tel', email: 'email', number: 'number' }[f.type] || 'text'
  return (
    <Field label={f.label} error={err(f.key)}>
      <Input
        type={type}
        inputMode={f.type === 'phone' ? 'tel' : f.type === 'number' ? 'numeric' : undefined}
        placeholder={f.placeholder || (f.type === 'phone' ? '07…' : undefined)}
        autoComplete="off"
        {...register(f.key, rules)}
        error={err(f.key)}
      />
    </Field>
  )
}

export default function CeremonyFields({ spec, register, err, office = false }) {
  const groups = office && spec.office?.length ? [...spec.groups, { title: 'For the church office', fields: spec.office }] : spec.groups
  return (
    <div className="space-y-7">
      {groups.map((g) => (
        <fieldset key={g.title}>
          <legend className={cx('mb-3 text-xs font-bold uppercase tracking-[0.14em]', g.fields === spec.office ? 'text-flame-700' : 'text-altar-700')}>{g.title}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {g.fields.map((f) => (
              <One key={f.key} f={f} register={register} err={err} />
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  )
}
