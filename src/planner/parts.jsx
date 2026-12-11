import { createContext, useContext, useState } from 'react'
import { DAY, doctor, hhmm, mins, parseTime } from './model'

export const PlannerCtx = createContext(null)
export const usePlanner = () => useContext(PlannerCtx)

export const pos = (start, end) => ({ left: `${(mins(start) / DAY) * 100}%`, width: `${((mins(end) - mins(start)) / DAY) * 100}%` })
export const posM = ([s, e]) => ({ left: `${(s / DAY) * 100}%`, width: `${((e - s) / DAY) * 100}%` })

export function Chip({ id, state }) {
  const d = doctor(id)
  return <span className={`pl-chip c-${id}${state ? ` is-${state}` : ''}`} title={d.name}>{d.initials}</span>
}

// Typed 24-hour time, any minute. Commits when the text parses; snaps back on blur if it does not.
export function TimeField({ label, value, onChange }) {
  const [text, setText] = useState(value)
  const [focus, setFocus] = useState(false)
  const shown = focus ? text : value
  const parsed = parseTime(shown)
  return (
    <input type="text" inputMode="numeric" className="pl-time num" aria-label={label} value={shown} maxLength={5} placeholder="HH:MM"
      aria-invalid={focus && shown !== '' && !parsed ? true : undefined}
      onFocus={(e) => { setText(value); setFocus(true); e.target.select() }}
      onChange={(e) => { setText(e.target.value); const p = parseTime(e.target.value); if (p) onChange(p) }}
      onBlur={() => setFocus(false)}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur() } }} />
  )
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const STEP = 5 // minutes per drag step or arrow key
let dragEndedAt = 0
// The browser fires a click on the track after a drag ends over it; callers skip that click.
export const justDragged = () => Date.now() - dragEndedAt < 300

// A time window on the timeline that can be dragged to move, or resized from either edge.
export function DraftWindow({ start, end, onChange, tone, label }) {
  const s0 = mins(start), e0 = mins(end)
  const drag = (kind) => (ev) => {
    if (ev.button > 0) return
    ev.preventDefault(); ev.stopPropagation()
    const box = ev.currentTarget.closest('.pl-track').getBoundingClientRect()
    const x0 = ev.clientX
    const at = (x) => Math.round((((x - box.left) / box.width) * DAY) / STEP) * STEP
    const move = (m) => {
      if (kind === 'l') onChange({ start: hhmm(clamp(at(m.clientX), 0, e0 - STEP)) })
      else if (kind === 'r') onChange({ end: hhmm(clamp(at(m.clientX), s0 + STEP, DAY)) })
      else {
        const d = Math.round((((m.clientX - x0) / box.width) * DAY) / STEP) * STEP
        const s = clamp(s0 + d, 0, DAY - (e0 - s0))
        onChange({ start: hhmm(s), end: hhmm(s + e0 - s0) })
      }
    }
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up)
      document.body.classList.remove('pl-dragging'); dragEndedAt = Date.now()
    }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up)
    document.body.classList.add('pl-dragging')
  }
  const key = (kind) => (ev) => {
    const d = ev.key === 'ArrowLeft' ? -STEP : ev.key === 'ArrowRight' ? STEP : 0
    if (!d) return
    ev.preventDefault()
    if (kind === 'l') onChange({ start: hhmm(clamp(s0 + d, 0, e0 - STEP)) })
    else onChange({ end: hhmm(clamp(e0 + d, s0 + STEP, DAY)) })
  }
  const handle = (kind, name, value) => (
    <span className={`pl-handle ${kind}`} role="slider" tabIndex={0} aria-label={name} aria-valuetext={value}
      aria-valuemin={0} aria-valuemax={DAY} aria-valuenow={mins(value)} onPointerDown={drag(kind)} onKeyDown={key(kind)} />
  )
  return (
    <div className={`pl-draft is-${tone}${s0 > 16 * 60 ? ' label-left' : ''}`} style={pos(start, end)}
      onPointerDown={drag('m')} onClick={(e) => e.stopPropagation()} title="Drag to move. Drag an edge to make it longer or shorter.">
      {handle('l', 'Start time', start)}
      <span className="pl-draft-label num">{label || `${start} – ${end}`}</span>
      {handle('r', 'End time', end)}
    </div>
  )
}
