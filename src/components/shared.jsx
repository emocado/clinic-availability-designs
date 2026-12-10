import { useEffect, useId, useState } from 'react'
import { useStore } from '../lib/store'
import {
  STAFF, DOW_LONG, MON_FIRST, TIME_OPTIONS, fmtTime, fromIso, fmtDay, mins,
  resolve, staffById, upcomingOverrides, statusLabel, hoursText,
} from '../lib/schedule'

const PATHS = {
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  clock: 'M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  note: 'M5 5h14v10H10l-5 4V5z',
  edit: 'M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-4 4-6 8-6s7 2 8 6',
}
export function Icon({ name, size = 16 }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

// Patient view / Staff view switch, plus "signed in as" when in staff view.
export function ModeSwitch() {
  const { state, dispatch } = useStore()
  return (
    <div className="modeswitch">
      <div className="seg" role="group" aria-label="Who is looking">
        {[['guest', 'Patient view'], ['staff', 'Staff view']].map(([v, label]) => (
          <button key={v} type="button" aria-pressed={state.mode === v}
            onClick={() => dispatch({ type: 'mode', value: v })}>{label}</button>
        ))}
      </div>
      {state.mode === 'staff' && (
        <label className="signedin">
          <span>Signed in as</span>
          <select value={state.me} onChange={(e) => dispatch({ type: 'me', value: e.target.value })}>
            {STAFF.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
      )}
    </div>
  )
}

export function StatusTag({ r }) {
  const cls = r.status === 'limited' && r.kind === 'appt' ? 'appt' : r.status
  return <span className={`tag tag-${cls}`}><i aria-hidden="true" />{statusLabel(r)}</span>
}

function TimeSelect({ value, onChange, label }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {TIME_OPTIONS.map((t) => <option key={t} value={t}>{fmtTime(t)}</option>)}
    </select>
  )
}

const KINDS = [
  ['usual', 'Usual hours', 'Follow my weekly hours.'],
  ['off', 'Not in clinic', 'Away for the whole day.'],
  ['hours', 'Different hours', 'In, but at other times.'],
  ['appt', 'Appointments only', 'In, but no walk-ins.'],
]

// The one editor every design reuses: set what happens on a single date.
export function OverrideForm({ staffId, iso, onDone, showCancel = true }) {
  const { state, dispatch } = useStore()
  const uid = useId()
  const key = `${staffId}|${iso}`
  const existing = state.overrides[key]
  const base = state.weekly[staffId][fromIso(iso).getDay()]
  const make = () => ({
    kind: existing?.kind || 'usual',
    start: existing?.start || base?.[0] || '09:00',
    end: existing?.end || base?.[1] || '17:00',
    note: existing?.note || '',
  })
  const [d, setD] = useState(make)
  const [saved, setSaved] = useState(false)
  useEffect(() => { setD(make()); setSaved(false) }, [key]) // eslint-disable-line
  const set = (p) => { setD((x) => ({ ...x, ...p })); setSaved(false) }
  const needsTime = d.kind === 'hours' || d.kind === 'appt'
  const bad = needsTime && mins(d.end) <= mins(d.start)

  const submit = (e) => {
    e.preventDefault()
    if (bad) return
    dispatch({
      type: 'override', id: staffId, iso,
      value: d.kind === 'usual' ? null
        : d.kind === 'off' ? { kind: 'off', note: d.note.trim() }
          : { kind: d.kind, start: d.start, end: d.end, note: d.note.trim() },
    })
    setSaved(true)
    onDone?.('saved')
  }

  return (
    <form className="oform" onSubmit={submit}>
      <fieldset>
        <legend>On {fmtDay(fromIso(iso), { long: true })}</legend>
        <p className="oform-base">
          Your usual hours: {base ? `${fmtTime(base[0])} – ${fmtTime(base[1])}` : 'day off'}
        </p>
        <div className="oform-kinds">
          {KINDS.map(([v, label, hint]) => (
            <label key={v} className={d.kind === v ? 'on' : ''}>
              <input type="radio" name={uid} checked={d.kind === v} onChange={() => set({ kind: v })} />
              <span><b>{label}</b><small>{hint}</small></span>
            </label>
          ))}
        </div>
      </fieldset>

      {needsTime && (
        <div className="oform-times">
          <span>From</span>
          <TimeSelect label="Start time" value={d.start} onChange={(v) => set({ start: v })} />
          <span>to</span>
          <TimeSelect label="End time" value={d.end} onChange={(v) => set({ end: v })} />
        </div>
      )}
      {bad && <p className="oform-error" role="alert">The end time must be later than the start time.</p>}

      {d.kind !== 'usual' && (
        <label className="oform-note">
          <span>Note for patients <em>optional</em></span>
          <textarea rows={2} maxLength={90} value={d.note} placeholder="e.g. Walk-ins welcome after 3pm"
            onChange={(e) => set({ note: e.target.value })} />
          <small>{90 - d.note.length} characters left. Shown on the public calendar.</small>
        </label>
      )}

      <div className="oform-actions">
        <button type="submit" className="btn btn-primary" disabled={bad}>
          {d.kind === 'usual' && existing ? 'Remove exception' : 'Save this day'}
        </button>
        {showCancel && <button type="button" className="btn" onClick={() => onDone?.('cancel')}>Cancel</button>}
        {saved && <span className="oform-saved" role="status"><Icon name="check" size={14} />Saved</span>}
      </div>
    </form>
  )
}

// Default weekly routine: one row per weekday.
export function WeeklyEditor({ staffId }) {
  const { state, dispatch } = useStore()
  const week = state.weekly[staffId]
  const set = (dow, value) => dispatch({ type: 'weekly', id: staffId, dow, value })
  return (
    <div className="weekly">
      {MON_FIRST.map((dow) => {
        const v = week[dow]
        return (
          <div key={dow} className={`weekly-row ${v ? '' : 'is-off'}`}>
            <label className="weekly-day">
              <input type="checkbox" checked={!!v} onChange={(e) => set(dow, e.target.checked ? ['09:00', '17:00'] : null)} />
              <span>{DOW_LONG[dow]}</span>
            </label>
            {v ? (
              <div className="weekly-times">
                <TimeSelect label={`${DOW_LONG[dow]} start`} value={v[0]}
                  onChange={(t) => set(dow, [t, mins(v[1]) > mins(t) ? v[1] : TIME_OPTIONS[Math.min(TIME_OPTIONS.indexOf(t) + 2, TIME_OPTIONS.length - 1)]])} />
                <span aria-hidden="true">–</span>
                <TimeSelect label={`${DOW_LONG[dow]} end`} value={v[1]}
                  onChange={(t) => mins(t) > mins(v[0]) && set(dow, [v[0], t])} />
              </div>
            ) : <span className="weekly-off">Not in</span>}
          </div>
        )
      })}
    </div>
  )
}

// Upcoming one-off changes for a staff member, with edit and remove.
export function ExceptionList({ staffId, onEdit, limit = 8 }) {
  const { state, dispatch } = useStore()
  const list = upcomingOverrides(state, staffId).slice(0, limit)
  if (!list.length) return <p className="empty">No exceptions coming up. Pick a date on the calendar to add one.</p>
  return (
    <ul className="exlist">
      {list.map(({ iso }) => {
        const r = resolve(state, staffId, iso)
        return (
          <li key={iso}>
            <button type="button" className="exlist-main" onClick={() => onEdit?.(iso)}>
              <b>{fmtDay(fromIso(iso))}</b>
              <span>{r.status === 'off' ? 'Not in clinic' : `${r.kind === 'appt' ? 'Appointments only, ' : ''}${hoursText(r)}`}</span>
            </button>
            <button type="button" className="iconbtn" aria-label={`Remove exception on ${fmtDay(fromIso(iso))}`}
              onClick={() => dispatch({ type: 'override', id: staffId, iso, value: null })}>
              <Icon name="trash" />
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export function Avatar({ id, size }) {
  const s = staffById(id)
  const i = STAFF.indexOf(s)
  return (
    <span className={`avatar av-${i}`} style={size ? { '--av': `${size}px` } : undefined} aria-hidden="true">
      {s.name.replace('Dr. ', '').split(' ').map((p) => p[0]).join('')}
    </span>
  )
}
