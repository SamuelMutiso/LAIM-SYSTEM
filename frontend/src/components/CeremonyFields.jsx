import { Field, Input, Select, Textarea } from './ui'
import { MEMBER_OPTIONS } from '../lib/ceremonies'

function Group({ title, children }) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-1 text-xs font-bold uppercase tracking-[0.14em] text-altar-700">{title}</legend>
      {children}
    </fieldset>
  )
}

export default function CeremonyFields({ kind, register, err, office = false }) {
  const t = (name, label, props = {}) => (
    <Field label={label} error={err(name)} hint={props.hint}>
      <Input {...register(name, props.rules)} error={err(name)} type={props.type || 'text'} inputMode={props.inputMode} placeholder={props.placeholder} autoComplete="off" />
    </Field>
  )
  const member = (name, label) => (
    <Field label={label}>
      <Select {...register(name)}>
        {MEMBER_OPTIONS.map((o) => (
          <option key={o} value={o}>
            {o ? (o === 'Not a member' ? o : `Member at ${o}`) : 'Choose…'}
          </option>
        ))}
      </Select>
    </Field>
  )
  const gender = (a, b) => (
    <Field label="Gender">
      <Select {...register('gender')}>
        <option value="">Choose…</option>
        <option value="M">{a}</option>
        <option value="F">{b}</option>
      </Select>
    </Field>
  )
  return (
    <div className="space-y-7">
      {kind === 'dedication' ? (
        <>
          <Group title="The child">
            {t('name', 'Child’s full name', { rules: { required: 'Enter the child’s full name' } })}
            <div className="grid gap-4 sm:grid-cols-2">
              {t('birth_date', 'Date of birth', { type: 'date' })}
              {gender('Boy', 'Girl')}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {t('place_of_birth', 'Place of birth')}
              {t('name_meaning', 'Meaning of the name (optional)')}
            </div>
          </Group>
          <Group title="Parents or guardian">
            <div className="grid gap-4 sm:grid-cols-2">
              {t('father_name', 'Father’s full name')}
              {t('father_phone', 'Father’s phone', { type: 'tel', inputMode: 'tel', placeholder: '07…' })}
            </div>
            {member('father_member', 'Is the father a member?')}
            <div className="grid gap-4 sm:grid-cols-2">
              {t('mother_name', 'Mother’s full name')}
              {t('mother_phone', 'Mother’s phone', { type: 'tel', inputMode: 'tel', placeholder: '07…' })}
            </div>
            {member('mother_member', 'Is the mother a member?')}
            <div className="grid gap-4 sm:grid-cols-3">
              {t('guardian_name', 'Guardian (if not the parents)')}
              {t('guardian_relationship', 'Relationship')}
              {t('guardian_phone', 'Guardian’s phone', { type: 'tel', inputMode: 'tel' })}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {t('residence', 'Where the family stays')}
              {t('home_church', 'Home church')}
            </div>
          </Group>
          <Group title="Dedication">{t('preferred_service', 'Preferred Sunday service', { placeholder: 'e.g. Sunday 10 January, main service' })}</Group>
        </>
      ) : (
        <>
          <Group title="Candidate">
            {t('name', 'Full name', { rules: { required: 'Enter the full name' } })}
            <div className="grid gap-4 sm:grid-cols-3">
              {t('birth_date', 'Date of birth', { type: 'date' })}
              {t('phone', 'Phone', { type: 'tel', inputMode: 'tel', placeholder: '07…', rules: { required: 'Enter a phone number' } })}
              {gender('Male', 'Female')}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {t('home_church', 'Home church')}
              {t('home_church_leader', 'Home church leader')}
            </div>
          </Group>
          <Group title="Testimony">
            <div className="grid gap-4 sm:grid-cols-2">
              {t('born_again_on', 'When I got born again', { placeholder: 'e.g. March 2023' })}
              {t('born_again_where', 'Where')}
            </div>
            <Field label="In a few words, how you came to Christ">
              <Textarea rows={4} {...register('testimony')} />
            </Field>
            <Field label="Discipleship class">
              <Select {...register('discipleship')}>
                <option value="">Choose…</option>
                <option>Completed</option>
                <option>Attending</option>
                <option>Not yet</option>
              </Select>
            </Field>
          </Group>
        </>
      )}
      {office && (
        <Group title="For the church office">
          <div className="grid gap-4 sm:grid-cols-2">
            {t('ceremony_date', kind === 'dedication' ? 'Dedicated on' : 'Baptised on', { type: 'date', hint: 'Leave empty until it has happened' })}
            {t('place', 'Place')}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {t('minister', 'Officiating minister')}
            {t('approved_by', 'Approved by')}
            {t('certificate_no', 'Certificate no.')}
          </div>
          <Field label="Notes">
            <Textarea rows={2} {...register('notes')} />
          </Field>
        </Group>
      )}
    </div>
  )
}
