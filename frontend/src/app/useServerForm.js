import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { errorField, errorMessage } from '../api/client'
import { useMutation } from './hooks'

export function useServerForm(defaults, mutate, successMsg, onDone) {
  const form = useForm({ defaultValues: defaults })
  const [serverError, setServerError] = useState(null)
  const [save, busy] = useMutation(mutate, { success: successMsg })
  const submit = form.handleSubmit(async (body) => {
    setServerError(null)
    const { error } = await save(body)
    if (error) {
      const f = errorField(error)
      if (f) form.setError(f, { message: errorMessage(error) }, { shouldFocus: true })
      else setServerError(errorMessage(error))
      return
    }
    form.reset(defaults)
    onDone()
  })
  const err = (k) => form.formState.errors[k]?.message
  return { ...form, submit, busy, serverError, err }
}
