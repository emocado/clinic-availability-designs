import { useEffect, useRef, useState } from 'react'
import './roster.css'
import { useStore } from '../lib/store'
import {
  CLINIC, STAFF, MONTHS, DOW, DOW_LONG, addDays, iso, today, todayIso, startOfWeek, fromIso, fmtDay,
  resolve, hoursText, mins, fmtTime,
} from '../lib/schedule'
import { Icon, ModeSwitch, StatusTag, OverrideForm, WeeklyEditor, Avatar } from '../components/shared'

const OPEN = mins(CLINIC.open), SPAN = mins(CLINIC.close) - OPEN
const pct = (t) => Math.max(0, Math.min(100, ((mins(t) - OPEN) / SPAN) * 100))

function Bar({ r }) {
  return (
    <span className="rs-track" aria-hidden="true">
      {r.status !== 'off' && <span className="rs-fill" style={{ left: `${pct(r.start)}%`, right: `${100 - pct(r.end)}%` }} />}
    </span>
  )
}

export default function Roster() {
  const { state } = useStore()
  const staffMode = state.mode === 'staff'
  const [start, setStart] = useState(() => startOfWeek(today()))
  const [open, setOpen] = useState(null) // { id, iso }
  const [weeklyOpen, setWeeklyOpen] = useState(false)
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))
  const end = days[6]
  const rows = staffMode ? [...STAFF].sort((a, b) => (b.id === state.me) - (a.id === state.me)) : STAFF
  const tIso = todayIso()
  const pop = useRef(null)

  useEffect(() => {
    if (!open) return
    const key = (e) => e.key === 'Escape' && setOpen(null)
    const click = (e) => pop.current && !pop.current.contains(e.target) && !e.target.closest('.rs-cell') && setOpen(null)
    document.addEventListener('keydown', key); document.addEventListener('mousedown', click)
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('mousedown', click) }
  }, [open])

  const title = start.getMonth() === end.getMonth()
    ? `${start.getDate()} – ${end.getDate()} ${MONTHS[end.getMonth()]} ${end.getFullYear()}`
    : `${start.getDate()} ${MONTHS[start.getMonth()].slice(0, 3)} – ${end.getDate()} ${MONTHS[end.getMonth()].slice(0, 3)} ${end.getFullYear()}`

  return (
    <div className="design roster">
      <header className="rs-top">
        <h1>{CLINIC.name}</h1>
        <span className="rs-sub">Team roster</span>
        <ModeSwitch />
      </header>

      <div className="rs-wrap">
        <div className="rs-bar">
          <div className="rs-nav">
            <button className="iconbtn" type="button" aria-label="Previous week" onClick={() => { setStart(addDays(start, -7)); setOpen(null) }}><Icon name="left" /></button>
            <button className="iconbtn" type="button" aria-label="Next week" onClick={() => { setStart(addDays(start, 7)); setOpen(null) }}><Icon name="right" /></button>
            <h2 className="num">{title}</h2>
            <button className="btn" type="button" onClick={() => setStart(startOfWeek(today()))}>This week</button>
          </div>
          <ul className="rs-legend" aria-label="Legend">
            <li><i className="k-in" />Usual hours</li>
            <li><i className="k-limited" />Changed or appointments only</li>
            <li><i className="k-off" />Not in</li>
            <li className="rs-scale">Bars run {fmtTime(CLINIC.open)} to {fmtTime(CLINIC.close)}</li>
          </ul>
        </div>

        {staffMode && (
          <section className="rs-weekly">
            <button type="button" className="rs-weekly-toggle" aria-expanded={weeklyOpen} onClick={() => setWeeklyOpen(!weeklyOpen)}>
              <Icon name={weeklyOpen ? 'close' : 'edit'} />
              {weeklyOpen ? 'Close weekly hours' : 'Edit your weekly hours'}
            </button>
            <span>To change one day, select it on your row below.</span>
            {weeklyOpen && <div className="rs-weekly-body"><WeeklyEditor staffId={state.me} /></div>}
          </section>
        )}

        <table className="rs-table">
          <thead>
            <tr>
              <th scope="col" className="rs-namecol">{staffMode ? 'Team' : 'Clinician'}</th>
              {days.map((d) => (
                <th scope="col" key={iso(d)} className={iso(d) === tIso ? 'is-today' : ''}>
                  <span>{DOW[d.getDay()]}</span><b className="num">{d.getDate()}</b>
                  {iso(d) === tIso && <em>Today</em>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((s, ri) => {
              const mine = staffMode && s.id === state.me
              return (
                <tr key={s.id} className={mine ? 'is-mine' : ''}>
                  <th scope="row" className="rs-namecol">
                    <Avatar id={s.id} size={34} />
                    <span><b>{s.name}{mine && <em>You</em>}</b><small>{s.role}</small></span>
                  </th>
                  {days.map((d, di) => {
                    const k = iso(d)
                    const r = resolve(state, s.id, d)
                    const isOpen = open && open.id === s.id && open.iso === k
                    return (
                      <td key={k} className={`${k === tIso ? 'is-today' : ''}${k < tIso ? ' is-past' : ''}`}>
                        <button type="button" aria-expanded={!!isOpen}
                          className={`rs-cell is-${r.status}${r.kind === 'appt' ? ' is-appt' : ''}`}
                          aria-label={`${s.name}, ${fmtDay(d, { long: true })}: ${hoursText(r)}${r.kind === 'appt' ? ', appointments only' : ''}`}
                          onClick={() => setOpen(isOpen ? null : { id: s.id, iso: k })}>
                          <Bar r={r} />
                          <span className="rs-hours num">{r.status === 'off' ? (r.overridden ? 'Away' : 'Off') : `${fmtTime(r.start)}–${fmtTime(r.end)}`}</span>
                          {r.overridden && r.status !== 'off' && <span className="rs-flag">{r.kind === 'appt' ? 'Appts only' : 'Changed'}</span>}
                          {r.note && <span className="rs-hasnote" title="Has a note"><Icon name="note" size={13} /></span>}
                        </button>
                        {isOpen && (
                          <div ref={pop} className={`rs-pop${di > 4 ? ' to-left' : ''}${ri > rows.length - 3 && ri > 1 ? ' to-top' : ''}`} role="dialog" aria-label={`${s.name}, ${fmtDay(d)}`}>
                            {mine ? (
                              <OverrideForm staffId={s.id} iso={k} onDone={() => setOpen(null)} />
                            ) : (
                              <>
                                <div className="rs-pop-head">
                                  <div><b>{s.name}</b><span>{fmtDay(fromIso(k), { long: true })}</span></div>
                                  <button type="button" className="iconbtn" aria-label="Close" onClick={() => setOpen(null)}><Icon name="close" /></button>
                                </div>
                                <p className="rs-pop-hours num">{hoursText(r)}</p>
                                <StatusTag r={r} />
                                {r.note && <p className="rs-pop-note">{r.note}</p>}
                                {r.overridden && r.base && <p className="rs-pop-base">Usually {fmtTime(r.base[0])} – {fmtTime(r.base[1])} on {DOW_LONG[d.getDay()]}s.</p>}
                                <p className="rs-pop-base">{s.room}</p>
                              </>
                            )}
                          </div>
                        )}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className="rs-namecol">In clinic</th>
              {days.map((d) => {
                const n = STAFF.filter((s) => resolve(state, s.id, d).status !== 'off').length
                return <td key={iso(d)} className={`num${iso(d) === tIso ? ' is-today' : ''}`}>{n} of {STAFF.length}</td>
              })}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}
