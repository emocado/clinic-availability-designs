import { useState } from 'react'
import './ledger.css'
import { useStore } from '../lib/store'
import {
  CLINIC, STAFF, MONTHS, DOW, MON_FIRST, monthGrid, iso, today, todayIso, fromIso, fmtDay,
  resolve, hoursText, staffById, nextIn, fmtTime,
} from '../lib/schedule'
import { Icon, ModeSwitch, StatusTag, OverrideForm, WeeklyEditor, ExceptionList, Avatar } from '../components/shared'

function todayLine(state, id) {
  const r = resolve(state, id, today())
  if (r.status !== 'off') return `In today, ${hoursText(r)}`
  const n = nextIn(state, id)
  return n ? `Next in ${fmtDay(n.date)}` : 'No dates set'
}

export default function Ledger() {
  const { state } = useStore()
  const staffMode = state.mode === 'staff'
  const [picked, setPicked] = useState(STAFF[0].id)
  const who = staffMode ? state.me : picked
  const person = staffById(who)
  const t = today()
  const [ym, setYm] = useState([t.getFullYear(), t.getMonth()])
  const [sel, setSel] = useState(todayIso())
  const weeks = monthGrid(ym[0], ym[1])
  const move = (n) => setYm(([y, m]) => { const d = new Date(y, m + n, 1); return [d.getFullYear(), d.getMonth()] })
  const selDate = fromIso(sel)
  const selR = resolve(state, who, sel)
  const others = STAFF.filter((s) => s.id !== who).map((s) => ({ s, r: resolve(state, s.id, sel) })).filter((x) => x.r.status !== 'off')

  return (
    <div className="design ledger">
      <header className="lg-top">
        <h1>{CLINIC.name}</h1>
        <p>{staffMode ? 'Your availability' : 'When our clinicians are in'}</p>
        <ModeSwitch />
      </header>

      <div className="lg-body">
        <aside className="lg-side">
          {staffMode ? (
            <>
              <h2>Weekly hours</h2>
              <p className="lg-hint">Your normal week. Patients see these hours unless a date says otherwise.</p>
              <WeeklyEditor staffId={who} />
              <h2 className="lg-gap">Exceptions coming up</h2>
              <ExceptionList staffId={who} onEdit={(d) => { setSel(d); const x = fromIso(d); setYm([x.getFullYear(), x.getMonth()]) }} />
            </>
          ) : (
            <>
              <h2>Clinicians</h2>
              <ul className="lg-people">
                {STAFF.map((s) => (
                  <li key={s.id}>
                    <button type="button" aria-pressed={s.id === who} onClick={() => setPicked(s.id)}>
                      <Avatar id={s.id} />
                      <span><b>{s.name}</b><small>{s.role}</small><small className="lg-today">{todayLine(state, s.id)}</small></span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>

        <main className="lg-main">
          <div className="lg-bar">
            <div>
              <h2>{MONTHS[ym[1]]} {ym[0]}</h2>
              <p>{person.name} · {person.role} · {person.room}</p>
            </div>
            <div className="lg-nav">
              <button className="btn" type="button" onClick={() => { setYm([t.getFullYear(), t.getMonth()]); setSel(todayIso()) }}>Today</button>
              <button className="iconbtn" type="button" aria-label="Previous month" onClick={() => move(-1)}><Icon name="left" /></button>
              <button className="iconbtn" type="button" aria-label="Next month" onClick={() => move(1)}><Icon name="right" /></button>
            </div>
          </div>

          <div className="lg-grid" role="grid" aria-label={`${MONTHS[ym[1]]} ${ym[0]}`}>
            <div className="lg-dow" role="row">{MON_FIRST.map((d) => <span key={d} role="columnheader">{DOW[d]}</span>)}</div>
            {weeks.map((row) => (
              <div className="lg-week" role="row" key={iso(row[0])}>
                {row.map((d) => {
                  const k = iso(d)
                  const r = resolve(state, who, d)
                  const out = d.getMonth() !== ym[1]
                  const past = k < todayIso()
                  return (
                    <button key={k} type="button" role="gridcell" aria-selected={k === sel}
                      className={`lg-cell is-${r.status}${r.kind === 'appt' ? ' is-appt' : ''}${out ? ' is-out' : ''}${past ? ' is-past' : ''}${k === todayIso() ? ' is-today' : ''}`}
                      onClick={() => setSel(k)}>
                      <span className="lg-date num">{d.getDate()}{k === todayIso() && <em>Today</em>}</span>
                      {r.status === 'off'
                        ? <span className="lg-hours">{r.overridden ? 'Away' : 'Off'}</span>
                        : <span className="lg-hours num">{fmtTime(r.start)}–{fmtTime(r.end)}</span>}
                      {r.overridden && <span className="lg-flag">{r.kind === 'appt' ? 'Appointments only' : r.kind === 'hours' ? 'Changed hours' : r.note ? 'See note' : 'Not in'}</span>}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>

          <ul className="lg-legend" aria-label="Legend">
            <li><i className="k-in" />In, usual hours</li>
            <li><i className="k-limited" />Changed hours or appointments only</li>
            <li><i className="k-off" />Not in</li>
          </ul>
        </main>

        <aside className="lg-detail" aria-live="polite">
          {staffMode ? (
            <OverrideForm staffId={who} iso={sel} showCancel={false} />
          ) : (
            <>
              <h2>{fmtDay(selDate, { long: true })}</h2>
              <p className="lg-who">{person.name}</p>
              <p className="lg-big num">{hoursText(selR)}</p>
              <StatusTag r={selR} />
              {selR.note && <p className="lg-note"><Icon name="note" />{selR.note}</p>}
              {selR.status === 'off' && (() => {
                const n = nextIn(state, who, selDate)
                return n && <button type="button" className="btn lg-next" onClick={() => { setSel(iso(n.date)); setYm([n.date.getFullYear(), n.date.getMonth()]) }}>See next day in: {fmtDay(n.date)}</button>
              })()}
              <h3>Also in that day</h3>
              {others.length ? (
                <ul className="lg-others">
                  {others.map(({ s, r }) => (
                    <li key={s.id}>
                      <button type="button" onClick={() => setPicked(s.id)}>
                        <b>{s.name}</b><span className="num">{hoursText(r)}{r.kind === 'appt' ? ' · appointments only' : ''}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className="empty">Nobody else is in that day.</p>}
            </>
          )}
        </aside>
      </div>
    </div>
  )
}
