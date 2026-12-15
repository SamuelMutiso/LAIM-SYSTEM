import { useCallback, useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { errorMessage, isServerProblem } from '../api/client'
import { bumpData, loadFailed, loadSettled, pushToast } from './store'

let nextLoadId = 0

export function useApi(fn, deps = []) {
  const dispatch = useDispatch()
  const version = useSelector((s) => s.ui.dataVersion)
  const loadId = useRef(null)
  if (loadId.current === null) loadId.current = ++nextLoadId
  const [state, setState] = useState({ data: null, loading: true, error: null })
  const fnRef = useRef(fn)
  fnRef.current = fn
  const depsKey = JSON.stringify(deps)
  const lastKey = useRef(depsKey)
  const load = useCallback(() => {
    let live = true
    const sameQuery = lastKey.current === depsKey
    lastKey.current = depsKey
    setState((s) => (sameQuery && s.data !== null ? { ...s, error: null } : { data: null, loading: true, error: null }))
    fnRef
      .current()
      .then((data) => {
        if (!live) return
        setState({ data, loading: false, error: null })
        dispatch(loadSettled(loadId.current))
      })
      .catch((e) => {
        if (!live) return
        if (isServerProblem(e)) {
          dispatch(loadFailed({ id: loadId.current, message: errorMessage(e) }))
          return
        }
        dispatch(loadSettled(loadId.current))
        setState({ data: null, loading: false, error: errorMessage(e) })
      })
    return () => {
      live = false
    }

  }, [version, depsKey, dispatch])
  useEffect(load, [load])
  useEffect(() => {
    const id = loadId.current
    return () => dispatch(loadSettled(id))
  }, [dispatch])
  return { ...state, reload: load }
}

export function useMutation(fn, { success } = {}) {
  const dispatch = useDispatch()
  const [busy, setBusy] = useState(false)
  const run = useCallback(
    async (...args) => {
      setBusy(true)
      try {
        const data = await fn(...args)
        dispatch(bumpData())
        if (success) dispatch(pushToast(typeof success === 'function' ? success(data) : success))
        return { data }
      } catch (e) {
        return { error: e }
      } finally {
        setBusy(false)
      }
    },
    [fn, success, dispatch],
  )
  return [run, busy]
}
