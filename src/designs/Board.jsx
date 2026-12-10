import { useEffect, useState } from 'react'
import './board.css'
import { useStore } from '../lib/store'
import {
  CLINIC, STAFF, DOW, DOW_LONG, addDays, iso, today, todayIso, fromIso, fmtDay,
  resolve, hoursText, mins, fmtTime, nextIn, statusLabel,
} from '../lib/schedule'
import { Icon, ModeSwitch, OverrideForm, WeeklyEditor, Avatar } from '../components/shared'

const OPEN = mins(CLINIC.open), CLOSE = mins(CLINIC.close), SPAN = CLOSE - OPEN
const HOURS = Array.from({ length: SPAN / 60 + 1 }, (_, i) => OPEN / 60 + i)
const pct = (m) => Math.max(0, Math.min(100, ((m - OPEN) / SPAN) * 100))
const hourLabel = (h) => fmtTime(`${String(h).padStart(2, '0')}:00`)

export default function Board() {
  const { state } = useStore()
  const staffMode = state.mode === 'staff'
  const [first, setFirst] = useState(today)
  const [sel, setSel] = useState(todayIso())
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(t) }, [])
  const strip = Array.from({ length: 14 }, (_, i) => addDays(first, i))
  const d = fromIso(sel)
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const showNow = sel === todayIso() && nowMin >= OPEN && nowMin <= CLOSE
  const day = STAFF.map((s) => ({ s, r: resolve(state, s.id, d) }))
  const inCount = day.filter((x) => x.r.status !== 'off').length
  const notes = day.filter((x) => x.r.overridden)
  const shift = (n) => { const f = addDays(first, n); setFirst(f); setSel(iso(f)) }

  return (
    <div className="design board">
      <header className="bd-top">
        <h1>{CLINIC.name}</h1>
        <ModeSwitch />
      </header>

      <div className="bd-strip">
        <button className="iconbtn" type="button" aria-label="Earlier dates" onClick={() => shift(-7)}><Icon name="left" /></button>
        <div className="bd-days" role="tablist" aria-label="Choose a day">
          {strip.map((x) => {
            const k = iso(x)
            const n = STAFF.filter((s) => resolve(state, s.id, x).status !== 'off').length
            return (
              <button key={k} type="button" role="tab" aria-selected={k === sel} className={k === todayIso() ? 'is-today' : ''} onClick={() => setSel(k)}>
                <span>{k === todayIso() ? 'Today' : DOW[x.getDay()]}</span>
                <b className="num">{x.getDate()}</b>
                <small className="num">{n ? `${n} in` : 'Closed'}</small>
              </button>
            )
          })}
        </div>
        <button className="iconbtn" type="button" aria-label="Later dates" onClick={() => shift(7)}><Icon name="right" /></button>
        <button className="btn" type="button" onClick={() => { setFirst(today()); setSel(todayIso()) }}>Jump to today</button>
      </div>

      <div className="bd-body">
        <main className="bd-main">
          <div className="bd-head">
            <h2>{fmtDay(d, { long: true })}</h2>
            <p>{inCount ? `${inCount} of ${STAFF.length} clinicians in` : 'Nobody is in on this day'}</p>
          </div>

          <div className="bd-chart" style={{ '--cols': STAFF.length }}>
            <div className="bd-corner" />
            {day.map(({ s, r }) => {
              const mine = staffMode && s.id === state.me
              return (
                <div key={s.id} className={`bd-col-head${r.status === 'off' ? ' is-off' : ''}${mine ? ' is-mine' : ''}`}>
                  <Avatar id={s.id} size={38} />
                  <b>{s.name}{mine && <em>You</em>}</b>
                  <small>{s.role}</small>
                </div>
              )
            })}

            <div className="bd-axis" aria-hidden="true">
              {HOURS.map((h) => <span key={h} style={{ top: `${pct(h * 60)}%` }} className="num">{hourLabel(h)}</span>)}
            </div>
            {day.map(({ s, r }, i) => {
              const n = r.status === 'off' ? nextIn(state, s.id, d) : null
              return (
                <div key={s.id} className="bd-col" style={{ gridColumn: i + 2 }}>
                  {HOURS.map((h) => <i key={h} style={{ top: `${pct(h * 60)}%` }} />)}
                  {r.status === 'off' ? (
                    <div className="bd-away">
                      <b>{statusLabel(r)}</b>
                      {n && <span>Next in {fmtDay(n.date)}</span>}
                    </div>
                  ) : (
                    <div className={`bd-block is-${r.status}${r.kind === 'appt' ? ' is-appt' : ''}`}
                      style={{ top: `${pct(mins(r.start))}%`, bottom: `${100 - pct(mins(r.end))}%` }}>
                      <b className="num">{hoursText(r)}</b>
                      <span>{r.status === 'in' ? s.room : statusLabel(r)}</span>
                      {r.status !== 'in' && <span className="bd-room">{s.room}</span>}
                    </div>
                  )}
                </div>
              )
            })}
            {showNow && <div className="bd-now" style={{ '--y': `${pct(nowMin)}%` }}><span className="num">Now</span></div>}
          </div>
        </main>

        <aside className="bd-side">
          {staffMode ? (
            <>
              <OverrideForm staffId={state.me} iso={sel} showCancel={false} />
              <details className="bd-weekly">
                <summary>Your weekly hours</summary>
                <WeeklyEditor staffId={state.me} />
              </details>
            </>
          ) : (
            <>
              <h2>Changes on this day</h2>
              {notes.length ? (
                <ul className="bd-notes">
                  {notes.map(({ s, r }) => (
                    <li key={s.id} className={`is-${r.status}`}>
                      <b>{s.name}</b>
                      <span className="bd-notes-what num">{r.status === 'off' ? 'Not in clinic' : `${statusLabel(r)}, ${hoursText(r)}`}</span>
                      {r.note && <p>{r.note}</p>}
                    </li>
                  ))}
                </ul>
              ) : <p className="empty">Everyone is on their usual hours.</p>}
              <h2 className="bd-gap">Usual hours on {DOW_LONG[d.getDay()]}s</h2>
              <ul className="bd-usual">
                {STAFF.map((s) => {
                  const b = state.weekly[s.id][d.getDay()]
                  return <li key={s.id}><span>{s.name}</span><span className="num">{b ? `${fmtTime(b[0])} – ${fmtTime(b[1])}` : 'Day off'}</span></li>
                })}
              </ul>
            </>
          )}
        </aside>
      </div>
    </div>
  )
}
