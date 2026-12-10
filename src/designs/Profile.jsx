import { useState } from 'react'
import './profile.css'
import { useStore } from '../lib/store'
import {
  CLINIC, STAFF, MONTHS, DOW, MON_FIRST, monthGrid, addDays, iso, today, todayIso, fromIso, fmtDay,
  resolve, hoursText, staffById, nextIn,
} from '../lib/schedule'
import { Icon, ModeSwitch, StatusTag, OverrideForm, WeeklyEditor, ExceptionList, Avatar } from '../components/shared'

function MiniMonth({ who, sel, onSelect }) {
  const { state } = useStore()
  const s0 = fromIso(sel)
  const [ym, setYm] = useState([s0.getFullYear(), s0.getMonth()])
  const move = (n) => setYm(([y, m]) => { const d = new Date(y, m + n, 1); return [d.getFullYear(), d.getMonth()] })
  return (
    <div className="pf-month">
      <div className="pf-month-head">
        <h3>{MONTHS[ym[1]]} {ym[0]}</h3>
        <button className="iconbtn" type="button" aria-label="Previous month" onClick={() => move(-1)}><Icon name="left" /></button>
        <button className="iconbtn" type="button" aria-label="Next month" onClick={() => move(1)}><Icon name="right" /></button>
      </div>
      <div className="pf-month-grid">
        {MON_FIRST.map((d) => <span key={d} className="pf-dow">{DOW[d].slice(0, 2)}</span>)}
        {monthGrid(ym[0], ym[1]).flat().map((d) => {
          const k = iso(d)
          const r = resolve(state, who, d)
          if (d.getMonth() !== ym[1]) return <span key={k} />
          return (
            <button key={k} type="button" aria-pressed={k === sel}
              aria-label={`${fmtDay(d, { long: true })}: ${hoursText(r)}`}
              className={`is-${r.status}${k === todayIso() ? ' is-today' : ''}${k < todayIso() ? ' is-past' : ''}`}
              onClick={() => onSelect(k)}>
              <b className="num">{d.getDate()}</b><i />
            </button>
          )
        })}
      </div>
      <ul className="pf-key">
        <li><i className="is-in" />In</li>
        <li><i className="is-limited" />Limited</li>
        <li><i className="is-off" />Not in</li>
      </ul>
    </div>
  )
}

export default function Profile() {
  const { state } = useStore()
  const staffMode = state.mode === 'staff'
  const [picked, setPicked] = useState(STAFF[0].id)
  const who = staffMode ? state.me : picked
  const person = staffById(who)
  const [sel, setSel] = useState(todayIso())
  const [tab, setTab] = useState('dates')
  const from = fromIso(sel) < today() ? today() : fromIso(sel)
  const agenda = Array.from({ length: 14 }, (_, i) => addDays(from, i))
  const selR = resolve(state, who, sel)
  const n = nextIn(state, who)

  return (
    <div className="design profile">
      <header className="pf-top">
        <h1>{CLINIC.name}</h1>
        <ModeSwitch />
      </header>

      <div className="pf-body">
        {!staffMode && (
          <nav className="pf-people" aria-label="Clinicians">
            <h2>Who would you like to see?</h2>
            {STAFF.map((s) => {
              const r = resolve(state, s.id, today())
              return (
                <button key={s.id} type="button" aria-pressed={s.id === who} onClick={() => setPicked(s.id)}>
                  <Avatar id={s.id} size={44} />
                  <span><b>{s.name}</b><small>{s.role}</small></span>
                  <span className={`pf-dot is-${r.status}`} title={r.status === 'off' ? 'Not in today' : 'In today'} />
                </button>
              )
            })}
          </nav>
        )}

        <main className="pf-main">
          <section className="pf-hero">
            <Avatar id={who} size={72} />
            <div>
              <h2>{staffMode ? 'Your availability' : person.name}</h2>
              <p>{staffMode ? `${person.name} · ` : ''}{person.role} · {person.room}</p>
            </div>
            <p className="pf-next">
              {n ? (
                <>
                  <span>{iso(n.date) === todayIso() ? 'In today' : 'Next in clinic'}</span>
                  <b className="num">{iso(n.date) === todayIso() ? hoursText(n.r) : fmtDay(n.date)}</b>
                </>
              ) : <span>No upcoming dates</span>}
            </p>
          </section>

          {staffMode && (
            <div className="pf-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={tab === 'dates'} onClick={() => setTab('dates')}>Date exceptions</button>
              <button type="button" role="tab" aria-selected={tab === 'weekly'} onClick={() => setTab('weekly')}>Weekly hours</button>
            </div>
          )}

          {staffMode && tab === 'weekly' ? (
            <section className="pf-panel pf-weekly">
              <h3>Weekly hours</h3>
              <p className="pf-lede">The days and times you are normally in. Patients see these unless you add an exception for a date.</p>
              <WeeklyEditor staffId={who} />
            </section>
          ) : (
            <div className="pf-cols">
              <section className="pf-panel">
                <MiniMonth key={who} who={who} sel={sel} onSelect={setSel} />
                {staffMode ? (
                  <div className="pf-edit">
                    <h3>Your exceptions</h3>
                    <p className="pf-lede">Select one to change it.</p>
                    <ExceptionList staffId={who} onEdit={setSel} limit={12} />
                  </div>
                ) : (
                  <div className="pf-day">
                    <h3>{fmtDay(fromIso(sel), { long: true })}</h3>
                    <p className="pf-day-hours num">{hoursText(selR)}</p>
                    <StatusTag r={selR} />
                    {selR.note && <p className="pf-day-note">{selR.note}</p>}
                  </div>
                )}
              </section>

              <section className={`pf-panel ${staffMode ? 'pf-form' : 'pf-agenda'}`}>
                {staffMode ? (
                  <OverrideForm staffId={who} iso={sel} showCancel={false} />
                ) : (
                  <>
                    <h3>Next 14 days</h3>
                    <ol>
                      {agenda.map((d) => {
                        const k = iso(d)
                        const r = resolve(state, who, d)
                        return (
                          <li key={k}>
                            <button type="button" aria-pressed={k === sel} className={`is-${r.status}`} onClick={() => setSel(k)}>
                              <span className="pf-ag-date"><small>{k === todayIso() ? 'Today' : DOW[d.getDay()]}</small><b className="num">{d.getDate()}</b></span>
                              <span className="pf-ag-main">
                                <b className="num">{hoursText(r)}</b>
                                {r.note && <small>{r.note}</small>}
                              </span>
                              <StatusTag r={r} />
                            </button>
                          </li>
                        )
                      })}
                    </ol>
                  </>
                )}
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
