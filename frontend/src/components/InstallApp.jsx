import { useState } from 'react'
import { Download } from 'lucide-react'
import { Button, Modal } from './ui'
import { isApple, useInstall } from '../lib/install'
import { cx } from '../lib/utils'

const STEPS = isApple
  ? ['Tap the Share button, the square with an arrow pointing up. If you don’t see it, tap the three dots first.', 'Scroll down and tap Add to Home Screen.', 'Tap Add.']
  : ['Tap the three dots at the top right of the browser.', 'Tap Add to Home screen or Install app.', 'Tap Install or Add.']

export default function InstallApp({ className }) {
  const { available, ready, install } = useInstall()
  const [help, setHelp] = useState(false)
  if (!available) return null
  return (
    <>
      <button type="button" onClick={() => (ready ? install() : setHelp(true))} className={cx('inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition', className)}>
        <Download className="h-4 w-4" /> Install the app
      </button>
      <Modal open={help} onClose={() => setHelp(false)} title="Put LAIM Office on your phone" subtitle="It opens from its own icon, like any other app." width="max-w-md" footer={<Button onClick={() => setHelp(false)}>Got it</Button>}>
        <ol className="space-y-4">
          {STEPS.map((s, i) => (
            <li key={s} className="flex gap-3 text-sm text-ink-700">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-altar-600 text-xs font-bold text-white">{i + 1}</span>
              <span className="pt-1">{s}</span>
            </li>
          ))}
        </ol>
      </Modal>
    </>
  )
}
