import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { CheckCircle2 } from 'lucide-react'
import { PublicForms } from '../api/services'
import { errorField, errorMessage } from '../api/client'
import { useApi } from '../app/hooks'
import { LogoMark } from '../components/Brand'
import CeremonyFields from '../components/CeremonyFields'
import { Button, Card, ErrorNote, Loading } from '../components/ui'
import { defaultsFor } from '../lib/ceremonies'

export default function PublicForm() {
  const { token } = useParams()
  const { data, error, loading } = useApi(() => PublicForms.open(token), [token])
  const [sent, setSent] = useState(false)
  return (
    <div className="min-h-screen bg-linen px-4 py-8">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center gap-3">
          <LogoMark className="h-12 w-14 shrink-0" />
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.14em] text-altar-700">Lord’s Altar Ministries International</div>
            <h1 className="font-display text-2xl font-bold text-ink-900">{data ? data.spec.title : 'Church form'}</h1>
            {data && <div className="text-sm text-ink-500">{data.branch}</div>}
          </div>
        </div>
        {loading ? (
          <Card>
            <Loading rows={4} />
          </Card>
        ) : sent ? (
          <Card className="p-8 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h2 className="mt-3 font-display text-xl font-bold text-ink-900">Thank you</h2>
            <p className="mt-1 text-ink-600">The church office has received your form. They will contact you if anything is missing.</p>
            {!data?.single_use && (
              <Button variant="secondary" className="mt-5" onClick={() => setSent(false)}>
                Fill another form
              </Button>
            )}
          </Card>
        ) : error || !data ? (
          <Card className="p-6 text-ink-700">{error || 'This form could not be opened.'}</Card>
        ) : (
          <Filled data={data} token={token} onSent={() => setSent(true)} />
        )}
        <p className="mt-6 text-center text-xs text-ink-400">Your details are kept private by the church office.</p>
      </div>
    </div>
  )
}

function Filled({ data, token, onSent }) {
  const { spec } = data
  const { register, handleSubmit, setError, reset, formState } = useForm({ defaultValues: defaultsFor(spec) })
  const [serverError, setServerError] = useState(null)
  const [busy, setBusy] = useState(false)
  const err = (k) => formState.errors[k]?.message
  const submit = handleSubmit(async (body) => {
    setServerError(null)
    setBusy(true)
    try {
      await PublicForms.send(token, body)
      reset(defaultsFor(spec))
      window.scrollTo(0, 0)
      onSent()
    } catch (e) {
      const f = errorField(e)
      if (f) setError(f, { message: errorMessage(e) }, { shouldFocus: true })
      else setServerError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  })
  return (
    <Card className="p-5 sm:p-7">
      {(spec.note || data.single_use) && (
        <div className="mb-6 space-y-1 rounded-2xl bg-altar-50 p-4 text-sm text-altar-900">
          {spec.note && <p>{spec.note}</p>}
          {data.single_use && <p>This link works once. Check your answers before you send.</p>}
        </div>
      )}
      <form onSubmit={submit} className="space-y-6">
        <CeremonyFields spec={spec} register={register} err={err} />
        <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" {...register('website')} />
        <ErrorNote>{serverError}</ErrorNote>
        <Button type="submit" className="w-full" loading={busy}>
          Send the form
        </Button>
      </form>
    </Card>
  )
}
