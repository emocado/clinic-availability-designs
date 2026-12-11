import { useEffect, useMemo, useReducer, useState } from 'react'
import './planner.css'
import { CLINIC, DOW, addDays, iso, today, todayIso, fromIso, fmtDay, startOfWeek, MONTHS } from '../lib/schedule'
import { Icon } from '../components/shared'
import { DOCTORS, DAY, mins, hhmm, checkVisit, doctorsFor, nearestFree, reasonOf, dayInfo, seed, reducer } from './model'
import { PlannerCtx, justDragged } from './parts'
import { DayGrid, WeekGrid } from './Grid'
import { PatientPanel, DoctorPanel } from './Panels'
import Admin from './Admin'

const KEY = 'clinic-availability-designs:planner:v2'
const load = () => {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.entries && s.visits && s.reasons) return s } catch { /* no storage */ }
  return seed()
}

export default function Planner() {
  const [state, dispatch] = useReducer(reducer, null, load)
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* ignore */ } }, [state])
  useEffect(() => {
    const on = () => dispatch({ type: 'reset' })
    window.addEventListener('reset-sample', on)
    return () => window.removeEventListener('reset-sample', on)
  }, [])

  const [mode, setMode] = useState('patient')
  const [view, setView] = useState('day')
  const [me, setMe] = useState('tan')
  const [first, setFirst] = useState(today)
  const [date, setDateRaw] = useState(todayIso())
  const [visit, setVisitRaw] = useState({ start: '15:00', end: '16:00', reason: null, name: '' })
  const [slot, setSlotRaw] = useState({ type: 'unavailable', start: '14:00', end: '16:00', note: '', allDay: false })
  const [flash, setFlash] = useState(null) // last thing added, for the confirmation line

  const setDate = (k) => { setDateRaw(k); setFlash(null) }
  const setVisit = (p) => { setVisitRaw((x) => ({ ...x, ...p })); setFlash(null) }
  const setSlot = (p) => { setSlotRaw((x) => ({ ...x, ...p })); setFlash(null) }

  const reason = reasonOf(state, visit.reason) || state.reasons[0]
  const need = reason ? reason.doctors : []
  const vBad = mins(visit.end) <= mins(visit.start)
  const vCheck = useMemo(() => (vBad || !need.length ? null : checkVisit(state, { date, ...visit }, need)), [state, date, visit, need, vBad])
  const vFree = vCheck?.status === 'clash' ? nearestFree(state, { date, ...visit }, need) : null
  const win = slot.allDay ? { start: '00:00', end: '24:00' } : { start: slot.start, end: slot.end }
  const sBad = mins(win.end) <= mins(win.start)

  // Click the timeline to move the current window there, keeping its length.
  const pick = (e) => {
    if (justDragged()) return
    const box = e.currentTarget.getBoundingClientRect()
    const at = Math.floor((((e.clientX - box.left) / box.width) * DAY) / 15) * 15
    const cur = mode === 'doctor' ? win : visit
    const len = Math.max(5, mins(cur.end) - mins(cur.start))
    const s = Math.max(0, Math.min(DAY - len, at))
    if (mode === 'doctor') setSlot({ start: hhmm(s), end: hhmm(s + len), allDay: false })
    else setVisit({ start: hhmm(s), end: hhmm(s + len) })
  }

  const d = fromIso(date)
  const strip = Array.from({ length: 14 }, (_, i) => addDays(first, i))
  const shift = (n) => { const f = addDays(first, n); setFirst(f); setDate(iso(f)) }
  const week = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(d), i))

  const ctx = {
    state, dispatch, mode, view, me, date, setDate, d, week, visit, setVisit, slot, setSlot, win, sBad,
    reason, need, vBad, vCheck, vFree, pick, flash, setFlash,
    statusOf: (v) => checkVisit(state, v, doctorsFor(state, v)),
  }

  return (
    <PlannerCtx.Provider value={ctx}>
      <div className="design planner">
        <header className="pl-top">
          <h1>{CLINIC.name}</h1>
          <span className="pl-sub">{mode === 'admin' ? 'Clinic settings' : 'Doctor availability and visits'}</span>
          <div className="modeswitch">
            <div className="seg" role="group" aria-label="Who is looking">
              {[['patient', 'Patient'], ['doctor', 'Doctor'], ['admin', 'Admin']].map(([v, label]) => (
                <button key={v} type="button" aria-pressed={mode === v} onClick={() => { setMode(v); setFlash(null) }}>{label}</button>
              ))}
            </div>
            {mode === 'doctor' && (
              <label className="signedin"><span>Signed in as</span>
                <select value={me} onChange={(e) => { setMe(e.target.value); setFlash(null) }}>
                  {DOCTORS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              </label>
            )}
          </div>
        </header>

        {mode === 'admin' ? <Admin /> : (
          <>
            <div className="pl-strip">
              <button className="iconbtn" type="button" aria-label="Earlier dates" onClick={() => shift(-7)}><Icon name="left" /></button>
              <div className="pl-days" role="tablist" aria-label="Choose a day">
                {strip.map((x) => {
                  const k = iso(x)
                  const n = state.visits.filter((v) => v.date === k).length
                  const todo = mode === 'doctor' && dayInfo(state, me, k).pending
                  return (
                    <button key={k} type="button" role="tab" aria-selected={k === date} className={todo ? 'is-todo' : ''} onClick={() => setDate(k)}>
                      <span>{k === todayIso() ? 'Today' : DOW[x.getDay()]}</span>
                      <b>{x.getDate()}</b>
                      <small>{todo ? 'Input needed' : n ? `${n} visit${n > 1 ? 's' : ''}` : 'No visits'}</small>
                    </button>
                  )
                })}
              </div>
              <button className="iconbtn" type="button" aria-label="Later dates" onClick={() => shift(7)}><Icon name="right" /></button>
              <button className="btn" type="button" onClick={() => { setFirst(today()); setDate(todayIso()) }}>Jump to today</button>
            </div>

            <div className="pl-body">
              <main className="pl-main">
                <div className="pl-head">
                  <h2>{view === 'day' ? fmtDay(d, { long: true }) : `Week of ${week[0].getDate()}${week[0].getMonth() !== week[6].getMonth() ? ' ' + MONTHS[week[0].getMonth()].slice(0, 3) : ''} – ${week[6].getDate()} ${MONTHS[week[6].getMonth()]}`}</h2>
                  <div className="seg pl-viewseg" role="group" aria-label="Calendar view">
                    {[['day', 'Day'], ['week', 'Week']].map(([v, label]) => (
                      <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{label}</button>
                    ))}
                  </div>
                  <ul className="pl-legend" aria-label="Legend">
                    <li><i className="k-free" />Available</li>
                    <li><i className="k-res" />Not available</li>
                    <li><i className="k-todo" />Input needed</li>
                    <li><i className="k-fit" />Visit fits</li>
                    <li><i className="k-wait" />Waiting on doctor</li>
                    <li><i className="k-clash" />Clash</li>
                  </ul>
                </div>
                {view === 'day' ? <DayGrid /> : <WeekGrid />}
              </main>
              <aside className="pl-side">{mode === 'patient' ? <PatientPanel /> : <DoctorPanel />}</aside>
            </div>
          </>
        )}
      </div>
    </PlannerCtx.Provider>
  )
}
