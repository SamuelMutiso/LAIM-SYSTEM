import axios from 'axios'

const TOKEN_KEY = 'laim.tokens'
const store = {
  get() {
    try {
      return JSON.parse(sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || 'null')
    } catch {
      return null
    }
  },
  set(v, keep) {
    try {
      const stay = keep ?? localStorage.getItem(TOKEN_KEY) !== null
      sessionStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(TOKEN_KEY)
      if (v) (stay ? localStorage : sessionStorage).setItem(TOKEN_KEY, JSON.stringify(v))
    } catch {
      return null
    }
    return v
  },
}
let memoryTokens = store.get()

export const tokens = {
  get: () => memoryTokens,
  set: (v, keep) => {
    memoryTokens = v
    store.set(v, keep)
  },
}

export const API_BASE = `${(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')}/api`

const TIMEOUT = 100000

const api = axios.create({ baseURL: API_BASE, timeout: TIMEOUT })

export const wakeServer = () => axios.get(`${API_BASE}/health`, { timeout: TIMEOUT }).catch(() => null)

api.interceptors.request.use((config) => {
  const t = tokens.get()
  if (t?.access_token) config.headers.Authorization = `Bearer ${t.access_token}`
  return config
})

let refreshing = null
const NO_REFRESH = ['/auth/login', '/auth/refresh', '/auth/logout']
let onSignedOut = () => {}
export const setSignedOutHandler = (fn) => (onSignedOut = fn)

api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const original = error.config
    const status = error.response?.status
    const t = tokens.get()
    if (status === 401 && t?.refresh_token && !original._retry && !NO_REFRESH.some((u) => original.url.includes(u))) {
      original._retry = true
      try {
        refreshing ||= axios
          .post(`${API_BASE}/auth/refresh`, null, { timeout: TIMEOUT, headers: { Authorization: `Bearer ${t.refresh_token}` } })
          .then((r) => tokens.set({ ...t, access_token: r.data.access_token }))
          .finally(() => (refreshing = null))
        await refreshing
      } catch (refreshError) {
        if (isServerProblem(refreshError)) return Promise.reject(refreshError)
        tokens.set(null)
        onSignedOut()
        return Promise.reject(error)
      }
      return api(original)
    } else if (status === 401 && !original.url.includes('/auth/login')) {
      tokens.set(null)
      onSignedOut()
    }
    return Promise.reject(error)
  },
)

export function isServerProblem(e) {
  const status = e?.response?.status
  return !status || status === 429 || status >= 500
}

export function errorMessage(e) {
  if (e?.response) return e.response.data?.message || 'Something went wrong on the server. Please try again.'
  if (e?.code === 'ECONNABORTED') return 'The server is taking too long to answer. Please try again.'
  if (e?.isAxiosError) return 'Can’t reach the server. Check your internet and try again.'
  return e?.message || 'Something went wrong'
}
export const errorField = (e) => e?.response?.data?.field

export default api
