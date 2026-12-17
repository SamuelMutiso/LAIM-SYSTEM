import { useEffect, useState } from 'react'

let offer = null
const listeners = new Set()
const tell = () => listeners.forEach((f) => f())

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  offer = e
  tell()
})
window.addEventListener('appinstalled', () => {
  offer = null
  tell()
})

export const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true

const agent = window.navigator.userAgent
export const isApple = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && window.navigator.maxTouchPoints > 1)
export const isAndroid = /Android/.test(agent)

export function useInstall() {
  const [, redraw] = useState(0)
  useEffect(() => {
    const f = () => redraw((n) => n + 1)
    listeners.add(f)
    return () => listeners.delete(f)
  }, [])
  return {
    available: !isInstalled() && (!!offer || isApple || isAndroid),
    ready: !!offer,
    install: async () => {
      const current = offer
      offer = null
      await current.prompt()
      tell()
    },
  }
}
