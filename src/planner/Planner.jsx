import { useEffect, useReducer, useState } from 'react'
import './planner.css'
import { CLINIC, DOW, addDays, iso, today, todayIso, fromIso, fmtDay } from '../lib/schedule'
import { Icon } from '../components/shared'
import { DOCTORS, doctor, DAY, TIMES, mins, hhmm, range, restrictionsOn, clashes, nearestFree, seed, reducer } from './model'

const KEY = 'clinic-availability-designs:planner:v1'
const load = () => {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.restrictions && s.visits) return s } catch { /* no storage */ }
  return seed()
}
const pos = (start, end) => ({ left: `${(mins(start) / DAY) * 100}%`, width: `${((mins(end) - mins(start)) / DAY) * 100}%` })
const short = (d) => `Dr. ${d.name.split(' ').pop()}`

function TimeSelect({ label, value, onChange, from = 0, to = 48 }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="num">
      {TIMES.slice(from, to + 1).map((t) => <option key={t}>{t}</option>)}
    </select>
  )
}

function Chip({ id, bad }) {
  const d = doctor(id)
  return <span className={`pl-chip c-${id}${bad ? ' is-bad' : ''}`} title={d.name}>{d.initials}</span>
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
  const [me, setMe] = useState('tan')
  const [first, setFirst] = useState(today)
  const [date, setDate] = useState(todayIso())
  const d = fromIso(date)
  const strip = Array.from({ length: 14 }, (_, i) => addDays(first, i))
  const shift = (n) => { const f = addDays(first, n); setFirst(f); setDate(iso(f)) }

  // patient draft
  const [visit, setVisit] = useState({ start: '15:00', end: '16:00', doctors: ['tan', 'rao', 'lim'], name: '' })
  const [added, setAdded] = useState(null)
  const vBad = mins(visit.end) <= mins(visit.start)
  const vReady = !vBad && visit.doctors.length > 0
  const vClash = vReady ? clashes(state, { date, ...visit }) : []
  const vFree = vReady && vClash.length ? nearestFree(state, { date, ...visit }) : null
  const setV = (p) => { setVisit((x) => ({ ...x, ...p })); setAdded(null) }
  const toggleDoc = (id) => setV({ doctors: visit.doctors.includes(id) ? visit.doctors.filter((x) => x !== id) : DOCTORS.map((x) => x.id).filter((x) => x === id || visit.doctors.includes(x)) })

  // doctor draft
  const [res, setRes] = useState({ start: '14:00', end: '16:00', note: '', allDay: false })
  const [resAdded, setResAdded] = useState(false)
  const rWin = res.allDay ? { start: '00:00', end: '24:00' } : { start: res.start, end: res.end }
  const rBad = mins(rWin.end) <= mins(rWin.start)
  const setR = (p) => { setRes((x) => ({ ...x, ...p })); setResAdded(false) }

  const visits = state.visits.filter((v) => v.date === date).sort((a, b) => mins(a.start) - mins(b.start) || a.id - b.id)
  const withClash = visits.map((v) => ({ v, c: clashes(state, v) }))
  const clashCount = withClash.filter((x) => x.c.length).length
  const rHits = rBad ? [] : visits.filter((v) => v.doctors.includes(me) && mins(v.start) < mins(rWin.end) && mins(v.end) > mins(rWin.start))
  const mine = restrictionsOn(state, me, date)
  const later = state.restrictions.filter((r) => r.doctor === me && r.date > date).sort((a, b) => a.date.localeCompare(b.date) || mins(a.start) - mins(b.start)).slice(0, 6)

  // Click the timeline to move the draft window there, keeping its length.
  const pick = (e) => {
    const box = e.currentTarget.getBoundingClientRect()
    const at = Math.floor(((e.clientX - box.left) / box.width) * 48) * 30
    const cur = mode === 'patient' ? visit : res
    const len = Math.max(30, mins(cur.end) - mins(cur.start))
    const s = Math.max(0, Math.min(DAY - len, at))
    if (mode === 'patient') setV({ start: hhmm(s), end: hhmm(s + len) })
    else setR({ start: hhmm(s), end: hhmm(s + len), allDay: false })
  }

  const addVisit = (e) => {
    e.preventDefault()
    if (!vReady || vClash.length || !visit.name.trim()) return
    dispatch({ type: 'addVisit', value: { name: visit.name.trim(), date, start: visit.start, end: visit.end, doctors: visit.doctors } })
    setAdded(visit.name.trim()); setVisit((x) => ({ ...x, name: '' }))
  }
  const addRestriction = (e) => {
    e.preventDefault()
    if (rBad) return
    dispatch({ type: 'addRestriction', value: { doctor: me, date, ...rWin, note: res.note.trim() } })
    setResAdded(true); setRes((x) => ({ ...x, note: '' }))
  }

  return (
    <div className="design planner">
      <header className="pl-top">
        <h1>{CLINIC.name}</h1>
        <span className="pl-sub">Doctor availability and visits</span>
        <div className="modeswitch">
          <div className="seg" role="group" aria-label="Who is looking">
            {[['patient', 'Patient view'], ['doctor', 'Doctor view']].map(([v, label]) => (
              <button key={v} type="button" aria-pressed={mode === v} onClick={() => setMode(v)}>{label}</button>
            ))}
          </div>
          {mode === 'doctor' && (
            <label className="signedin"><span>Signed in as</span>
              <select value={me} onChange={(e) => { setMe(e.target.value); setResAdded(false) }}>
                {DOCTORS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </label>
          )}
        </div>
      </header>

      <div className="pl-strip">
        <button className="iconbtn" type="button" aria-label="Earlier dates" onClick={() => shift(-7)}><Icon name="left" /></button>
        <div className="pl-days" role="tablist" aria-label="Choose a day">
          {strip.map((x) => {
            const k = iso(x)
            const n = state.visits.filter((v) => v.date === k).length
            return (
              <button key={k} type="button" role="tab" aria-selected={k === date} onClick={() => { setDate(k); setAdded(null); setResAdded(false) }}>
                <span>{k === todayIso() ? 'Today' : DOW[x.getDay()]}</span>
                <b className="num">{x.getDate()}</b>
                <small className="num">{n ? `${n} visit${n > 1 ? 's' : ''}` : 'No visits'}</small>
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
            <h2>{fmtDay(d, { long: true })}</h2>
            <ul className="pl-legend" aria-label="Legend">
              <li><i className="k-free" />Doctor available</li>
              <li><i className="k-res" />Doctor not available</li>
              <li><i className="k-fit" />Visit fits</li>
              <li><i className="k-clash" />Visit clashes</li>
            </ul>
          </div>

          <div className="pl-scroll" tabIndex={0} aria-label="Doctors and patient visits">
            <div className="pl-sticky">
              <div className="pl-row pl-axis">
                <div className="pl-name">Doctors</div>
                <div className="pl-track" aria-hidden="true">
                  {Array.from({ length: 12 }, (_, i) => <span key={i} style={{ left: `${(i * 2 / 24) * 100}%` }} className="num">{hhmm(i * 120)}</span>)}
                </div>
              </div>

              <div className="pl-docs">
                {DOCTORS.map((doc) => {
                  const list = restrictionsOn(state, doc.id, date)
                  const dim = mode === 'patient' && !visit.doctors.includes(doc.id)
                  return (
                    <div key={doc.id} className={`pl-row pl-doc${dim ? ' is-dim' : ''}${mode === 'doctor' && doc.id === me ? ' is-me' : ''}`}>
                      <div className="pl-name">
                        <Chip id={doc.id} />
                        <span><b>{doc.name}{mode === 'doctor' && doc.id === me && <em>You</em>}</b><small>{doc.role}</small></span>
                      </div>
                      <div className="pl-track pl-free" onClick={pick} title="Click to move your time here">
                        {list.map((r) => (
                          <div key={r.id} className="pl-res" style={pos(r.start, r.end)} title={`Not available ${range(r.start, r.end)}${r.note ? ' · ' + r.note : ''}`}>
                            <span className="num">{range(r.start, r.end)}</span>
                          </div>
                        ))}
                        {mode === 'doctor' && doc.id === me && !rBad && !resAdded && <div className="pl-res is-draft" style={pos(rWin.start, rWin.end)}><span>New</span></div>}
                      </div>
                    </div>
                  )
                })}
                {mode === 'patient' && (
                  <div className="pl-row pl-yours">
                    <div className="pl-name"><span><b>Your visit</b><small>{vReady ? `${visit.doctors.length} doctor${visit.doctors.length > 1 ? 's' : ''} needed` : 'Not set yet'}</small></span></div>
                    <div className="pl-track" onClick={pick}>
                      {!vBad && <div className={`pl-visit ${vReady && !vClash.length ? 'is-fit' : 'is-clash'}`} style={pos(visit.start, visit.end)}><span className="num">{visit.start}</span></div>}
                    </div>
                  </div>
                )}
                {mode === 'patient' && !vBad && (
                  <div className="pl-bandwrap" aria-hidden="true">
                    <div className={`pl-band ${vReady && !vClash.length ? 'is-fit' : 'is-clash'}`} style={pos(visit.start, visit.end)} />
                  </div>
                )}
              </div>

              <div className="pl-divider">
                <b>Patients</b>
                <span>{visits.length ? `${visits.length} visit${visits.length > 1 ? 's' : ''} on this day` : 'No visits on this day'}{clashCount ? `, ${clashCount} with a clash` : ''}</span>
              </div>
            </div>

            {withClash.map(({ v, c }) => {
              const badDocs = [...new Set(c.map((r) => r.doctor))]
              return (
                <div key={v.id} className={`pl-row pl-patient${c.length ? ' is-clash' : ''}`}>
                  <div className="pl-name">
                    <span>
                      <b>{v.name}</b>
                      <small>{v.doctors.map((id) => <Chip key={id} id={id} bad={badDocs.includes(id)} />)}
                        {c.length ? <em className="pl-warn">Clash with {badDocs.map((id) => short(doctor(id))).join(' and ')}</em> : null}
                      </small>
                    </span>
                    <button type="button" className="iconbtn" aria-label={`Remove visit for ${v.name}`} onClick={() => dispatch({ type: 'removeVisit', id: v.id })}><Icon name="trash" size={15} /></button>
                  </div>
                  <div className="pl-track">
                    <div className={`pl-visit ${c.length ? 'is-clash' : 'is-fit'}`} style={pos(v.start, v.end)}><span className="num">{v.start} – {v.end}</span></div>
                  </div>
                </div>
              )
            })}
            {!visits.length && <p className="pl-none">Nobody has booked a visit on this day yet.</p>}
          </div>
        </main>

        <aside className="pl-side">
          {mode === 'patient' ? (
            <form onSubmit={addVisit} className="pl-form">
              <h2>Plan a visit</h2>
              <p className="pl-lede">Set your time and the doctors you need. The board shows straight away whether they are all available.</p>

              <div className="pl-field">
                <span className="pl-label">Time on {fmtDay(d)}</span>
                <div className="pl-times">
                  <TimeSelect label="Visit start" value={visit.start} to={47} onChange={(t) => setV({ start: t, end: mins(visit.end) > mins(t) ? visit.end : hhmm(Math.min(DAY, mins(t) + 60)) })} />
                  <span>to</span>
                  <TimeSelect label="Visit end" value={visit.end} from={1} onChange={(t) => setV({ end: t })} />
                </div>
                {vBad && <p className="pl-error" role="alert">The end time must be later than the start time.</p>}
              </div>

              <fieldset className="pl-field">
                <legend className="pl-label">Doctors you need</legend>
                {DOCTORS.map((doc) => {
                  const on = visit.doctors.includes(doc.id)
                  const c = !vBad ? clashes(state, { date, start: visit.start, end: visit.end, doctors: [doc.id] }) : []
                  return (
                    <label key={doc.id} className={`pl-pick${on ? ' on' : ''}`}>
                      <input type="checkbox" checked={on} onChange={() => toggleDoc(doc.id)} />
                      <Chip id={doc.id} />
                      <span><b>{doc.name}</b>
                        <small className={c.length ? 'is-no' : 'is-yes'}>{vBad ? doc.role : c.length ? `Not available ${c.map((r) => range(r.start, r.end)).join(', ')}` : 'Available at this time'}</small>
                      </span>
                    </label>
                  )
                })}
              </fieldset>

              <div className={`pl-result ${!vReady ? 'is-idle' : vClash.length ? 'is-no' : 'is-yes'}`} role="status">
                {!vReady ? (
                  <p>{vBad ? 'Fix the time above to check availability.' : 'Choose at least one doctor to check availability.'}</p>
                ) : vClash.length ? (
                  <>
                    <b><Icon name="close" />{visit.start} – {visit.end} does not work</b>
                    <ul>{vClash.map((r) => <li key={r.id}>{doctor(r.doctor).name} is not available {range(r.start, r.end).toLowerCase()}{r.note ? ` (${r.note.replace(/\.$/, '')})` : ''}.</li>)}</ul>
                    {vFree
                      ? <button type="button" className="btn" onClick={() => setV(vFree)}>Use {vFree.start} – {vFree.end} instead</button>
                      : <p>There is no other time this long on this day when {visit.doctors.length > 1 ? 'they are all' : 'this doctor is'} free. Try another day or fewer doctors.</p>}
                  </>
                ) : (
                  <b><Icon name="check" />{visit.doctors.length === 1 ? `${doctor(visit.doctors[0]).name} is` : visit.doctors.length === 2 ? 'Both doctors are' : 'All 3 doctors are'} available {visit.start} – {visit.end}</b>
                )}
              </div>

              <label className="pl-field">
                <span className="pl-label">Your name</span>
                <input type="text" value={visit.name} maxLength={40} onChange={(e) => setV({ name: e.target.value })} />
              </label>
              <div className="pl-actions">
                <button type="submit" className="btn btn-primary" disabled={!vReady || vClash.length > 0 || !visit.name.trim()}>Add visit to the board</button>
                {added && <span className="pl-saved" role="status"><Icon name="check" size={14} />Added {added}</span>}
              </div>
            </form>
          ) : (
            <>
              <form onSubmit={addRestriction} className="pl-form">
                <h2>Add a time you are not available</h2>
                <p className="pl-lede">You are shown as available all day unless you block a time here.</p>
                <div className="pl-field">
                  <span className="pl-label">Not available on {fmtDay(d)}</span>
                  <label className="pl-allday"><input type="checkbox" checked={res.allDay} onChange={(e) => setR({ allDay: e.target.checked })} />All day</label>
                  {!res.allDay && (
                    <div className="pl-times">
                      <TimeSelect label="Restriction start" value={res.start} to={47} onChange={(t) => setR({ start: t, end: mins(res.end) > mins(t) ? res.end : hhmm(Math.min(DAY, mins(t) + 60)) })} />
                      <span>to</span>
                      <TimeSelect label="Restriction end" value={res.end} from={1} onChange={(t) => setR({ end: t })} />
                    </div>
                  )}
                  {rBad && <p className="pl-error" role="alert">The end time must be later than the start time.</p>}
                </div>
                <label className="pl-field">
                  <span className="pl-label">Reason patients will see <em>optional</em></span>
                  <input type="text" value={res.note} maxLength={60} placeholder="e.g. Ward rounds" onChange={(e) => setR({ note: e.target.value })} />
                </label>
                {!resAdded && rHits.length > 0 && (
                  <div className="pl-result is-warn" role="status">
                    <b>{rHits.length} booked visit{rHits.length > 1 ? 's' : ''} would clash</b>
                    <ul>{rHits.map((v) => <li key={v.id}>{v.name}, {v.start} – {v.end}</li>)}</ul>
                  </div>
                )}
                <div className="pl-actions">
                  <button type="submit" className="btn btn-primary" disabled={rBad}>Add restriction</button>
                  {resAdded && <span className="pl-saved" role="status"><Icon name="check" size={14} />Added</span>}
                </div>
              </form>

              <h3>Your restrictions on this day</h3>
              {mine.length ? (
                <ul className="pl-list">
                  {mine.map((r) => (
                    <li key={r.id}><span><b className="num">{range(r.start, r.end)}</b>{r.note && <small>{r.note}</small>}</span>
                      <button type="button" className="iconbtn" aria-label={`Remove restriction ${range(r.start, r.end)}`} onClick={() => dispatch({ type: 'removeRestriction', id: r.id })}><Icon name="trash" /></button></li>
                  ))}
                </ul>
              ) : <p className="empty">None. You are available all day.</p>}
              {later.length > 0 && (
                <>
                  <h3>Coming up</h3>
                  <ul className="pl-list">
                    {later.map((r) => (
                      <li key={r.id}><button type="button" className="pl-jump" onClick={() => setDate(r.date)}><b>{fmtDay(fromIso(r.date))}</b><small><span className="num">{range(r.start, r.end)}</span>{r.note ? ` · ${r.note}` : ''}</small></button>
                        <button type="button" className="iconbtn" aria-label={`Remove restriction on ${fmtDay(fromIso(r.date))}`} onClick={() => dispatch({ type: 'removeRestriction', id: r.id })}><Icon name="trash" /></button></li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  )
}
