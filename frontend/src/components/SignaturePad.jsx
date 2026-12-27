import { useCallback, useEffect, useRef, useState } from 'react'
import { Eraser, PenLine, RotateCcw } from 'lucide-react'
import { Ceremonies as Api } from '../api/services'
import { errorMessage } from '../api/client'
import { useApi, useMutation } from '../app/hooks'
import { Button, ErrorNote, Loading, Modal } from './ui'
import { cx } from '../lib/utils'

function Pad({ onChange, rubber, start }) {
  const canvas = useRef(null)
  const drawing = useRef(false)
  const last = useRef(null)

  useEffect(() => {
    const c = canvas.current
    const ratio = window.devicePixelRatio || 1
    const box = c.getBoundingClientRect()
    c.width = box.width * ratio
    c.height = box.height * ratio
    const ctx = c.getContext('2d')
    ctx.scale(ratio, ratio)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#14213d'
    if (!start) return
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, (box.width - 24) / img.width, (box.height - 24) / img.height)
      const w = img.width * scale
      const h = img.height * scale
      ctx.drawImage(img, (box.width - w) / 2, (box.height - h) / 2, w, h)
      onChange(c)
    }
    img.src = start
  }, [start, onChange])

  const point = (e) => {
    const box = canvas.current.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top, p: e.pressure || 0.5 }
  }
  const down = (e) => {
    e.preventDefault()
    canvas.current.setPointerCapture(e.pointerId)
    drawing.current = true
    last.current = point(e)
  }
  const move = (e) => {
    if (!drawing.current) return
    e.preventDefault()
    const ctx = canvas.current.getContext('2d')
    const p = point(e)
    ctx.globalCompositeOperation = rubber ? 'destination-out' : 'source-over'
    ctx.lineWidth = rubber ? 18 : e.pointerType === 'pen' ? 1.4 + p.p * 2.6 : 2.6
    ctx.beginPath()
    ctx.moveTo(last.current.x, last.current.y)
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
    last.current = p
    onChange(canvas.current)
  }
  const up = () => {
    drawing.current = false
  }
  return (
    <canvas
      ref={canvas}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      className={cx('h-48 w-full touch-none rounded-2xl border-2 border-dashed bg-white', rubber ? 'cursor-cell border-flame-400' : 'border-ink-300')}
      style={{ touchAction: 'none' }}
    />
  )
}

function trimmed(c) {
  const ctx = c.getContext('2d')
  const { width, height } = c
  const px = ctx.getImageData(0, 0, width, height).data
  let top = height,
    left = width,
    right = 0,
    bottom = 0
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (px[(y * width + x) * 4 + 3]) {
        if (x < left) left = x
        if (x > right) right = x
        if (y < top) top = y
        if (y > bottom) bottom = y
      }
  if (right <= left) return null
  const pad = 8
  const w = right - left + pad * 2
  const h = bottom - top + pad * 2
  const scale = Math.min(1, 700 / w)
  const out = document.createElement('canvas')
  out.width = Math.round(w * scale)
  out.height = Math.round(h * scale)
  out.getContext('2d').drawImage(c, left - pad, top - pad, w, h, 0, 0, out.width, out.height)
  return out.toDataURL('image/png')
}

export default function SignatureModal({ onClose }) {
  const { data, loading } = useApi(() => Api.mySignature(), [])
  const [canvas, setCanvas] = useState(null)
  const [redo, setRedo] = useState(false)
  const [fixing, setFixing] = useState(false)
  const [rubber, setRubber] = useState(false)
  const [round, setRound] = useState(0)
  const [problem, setProblem] = useState(null)
  const [save, busy] = useMutation((img) => Api.saveSignature(img), { success: 'Signature saved. It will go on every record you approve.' })
  const current = data?.signature
  const drawing = !current || redo || fixing
  const changed = useCallback((c) => (setCanvas(c), setProblem(null)), [])
  const submit = async () => {
    setProblem(null)
    const img = canvas && trimmed(canvas)
    if (!img) return setProblem('Draw your signature in the box first.')
    const { error } = await save(img)
    if (error) return setProblem(errorMessage(error))
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="Your signature"
      subtitle="Draw it once with the S Pen or your finger. It is then placed on every record you approve."
      width="max-w-xl"
      footer={
        drawing ? (
          <>
            <Button variant="secondary" icon={RotateCcw} onClick={() => (setRound((n) => n + 1), setCanvas(null), setFixing(false), setRedo(true))}>
              Clear all
            </Button>
            <Button onClick={submit} loading={busy}>
              Save signature
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" icon={Eraser} onClick={() => (setFixing(true), setRubber(true))}>
              Fix with rubber
            </Button>
            <Button variant="secondary" icon={PenLine} onClick={() => setRedo(true)}>
              Draw again
            </Button>
            <Button onClick={onClose}>Done</Button>
          </>
        )
      }
    >
      {loading ? (
        <Loading rows={2} />
      ) : drawing ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-linen p-1">
            {[
              [false, 'Pen', PenLine],
              [true, 'Rubber', Eraser],
            ].map(([v, label, I]) => (
              <button
                key={label}
                type="button"
                onClick={() => setRubber(v)}
                className={cx('inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition', rubber === v ? 'bg-white text-altar-800 shadow-sm' : 'text-ink-600')}
              >
                <I className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>
          <Pad key={round} onChange={changed} rubber={rubber} start={fixing ? current : null} />
          <p className="text-xs text-ink-500">{rubber ? 'Rub over the part you want to remove, then save.' : 'Tip: turn the phone sideways for more room.'}</p>
          <ErrorNote>{problem}</ErrorNote>
        </div>
      ) : (
        <div className="grid place-items-center rounded-2xl border border-ink-100 bg-white p-6">
          <img src={current} alt="Your saved signature" className="max-h-32" />
          <p className="mt-3 text-sm text-ink-500">This signature is saved.</p>
        </div>
      )}
    </Modal>
  )
}
