import { addDays, fmtDay, fromIso, iso, today } from '../lib/schedule'
import { Icon } from '../components/shared'
import { doctor, mins, range, entriesOn, dayInfo, doctorsFor } from './model'
import { usePlanner, Chip, TimeField } from './parts'

const line = (c) => {
  if (c.status === 'ok') return 'Available at this time'
  if (c.status === 'pending') return 'No times entered for this day yet'
  const t = c.why.replace(/^is /, '')
  return t[0].toUpperCase() + t.slice(1)
}

function Times({ start, end, onChange, bad, label }) {
  return (
    <>
      <div className="pl-times">
        <TimeField label={`${label} start`} value={start} onChange={(t) => onChange({ start: t })} />
        <span>to</span>
        <TimeField label={`${label} end`} value={end} onChange={(t) => onChange({ end: t })} />
      </div>
      {bad
        ? <p className="pl-error" role="alert">The end time must be later than the start time.</p>
        : <p className="pl-hint">24-hour time, any minute, such as 08:17. You can also drag the bar on the timeline.</p>}
    </>
  )
}

export function PatientPanel() {
  const { state, dispatch, d, date, visit, setVisit, reason, need, vBad, vCheck, vFree, flash, setFlash } = usePlanner()
  const canAdd = vCheck && vCheck.status !== 'clash' && visit.name.trim()
  const add = (e) => {
    e.preventDefault()
    if (!canAdd) return
    dispatch({ type: 'addVisit', value: { name: visit.name.trim(), date, start: visit.start, end: visit.end, reason: reason.id } })
    setVisit({ name: '' }); setFlash(`Added ${visit.name.trim()}`)
  }
  const n = need.length
  return (
    <form onSubmit={add} className="pl-form">
      <h2>Plan a visit</h2>
      <label className="pl-field">
        <span className="pl-label">What are you coming in for?</span>
        <select value={reason?.id} onChange={(e) => setVisit({ reason: +e.target.value })}>
          {state.reasons.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </label>

      <div className="pl-field">
        <span className="pl-label">{n ? `For this you need to see ${n === 1 ? 'one doctor' : n === 2 ? 'two doctors' : 'all three doctors'}` : 'No doctors are set for this reason'}</span>
        {need.map((id) => {
          const c = vCheck?.per.find((x) => x.doctor === id)
          return (
            <div key={id} className="pl-need">
              <Chip id={id} />
              <span><b>{doctor(id).name}</b>
                <small className={c ? `is-${c.status}` : ''}>{c ? line(c) : doctor(id).role}</small>
              </span>
            </div>
          )
        })}
      </div>

      <div className="pl-field">
        <span className="pl-label">Time on {fmtDay(d)}</span>
        <Times label="Visit" start={visit.start} end={visit.end} onChange={setVisit} bad={vBad} />
      </div>

      <div className={`pl-result is-${!vCheck ? 'idle' : vCheck.status}`} role="status">
        {!vCheck ? <p>{vBad ? 'Fix the time above to check availability.' : 'This reason has no doctors yet. Ask the clinic admin to set them.'}</p>
          : vCheck.status === 'clash' ? (
            <>
              <b><Icon name="close" />{visit.start} – {visit.end} does not work</b>
              <ul>{vCheck.per.filter((x) => x.status === 'clash').map((x) => <li key={x.doctor}>{doctor(x.doctor).name} {x.why}.</li>)}</ul>
              {vFree
                ? <button type="button" className="btn" onClick={() => setVisit(vFree)}>Use {vFree.start} – {vFree.end} instead</button>
                : <p>No other time this long works on this day. Try another day.</p>}
            </>
          ) : vCheck.status === 'pending' ? (
            <>
              <b><Icon name="clock" />Cannot be confirmed yet</b>
              <ul>{vCheck.per.filter((x) => x.status === 'pending').map((x) => <li key={x.doctor}>{doctor(x.doctor).name} {x.why}.</li>)}</ul>
              <p>You can still add the visit. It stays marked as waiting until the doctor enters times.</p>
            </>
          ) : (
            <b><Icon name="check" />{n === 1 ? `${doctor(need[0]).name} is` : n === 2 ? 'Both doctors are' : 'All three doctors are'} available {visit.start} – {visit.end}</b>
          )}
      </div>

      <label className="pl-field">
        <span className="pl-label">Your name</span>
        <input type="text" value={visit.name} maxLength={40} onChange={(e) => setVisit({ name: e.target.value })} />
      </label>
      <div className="pl-actions">
        <button type="submit" className="btn btn-primary" disabled={!canAdd}>Add visit to the board</button>
        {flash && <span className="pl-saved" role="status"><Icon name="check" size={14} />{flash}</span>}
      </div>
    </form>
  )
}

export function DoctorPanel() {
  const { state, dispatch, me, d, date, setDate, slot, setSlot, win, sBad, flash, setFlash } = usePlanner()
  const block = slot.type === 'unavailable'
  const mine = entriesOn(state, me, date)
  const hits = !block || sBad ? [] : state.visits.filter((v) => v.date === date && doctorsFor(state, v).includes(me) && mins(v.start) < mins(win.end) && mins(v.end) > mins(win.start))
  const todo = Array.from({ length: 14 }, (_, i) => iso(addDays(today(), i))).filter((k) => dayInfo(state, me, k).pending)
  const add = (e) => {
    e.preventDefault()
    if (sBad) return
    dispatch({ type: 'addEntry', value: { doctor: me, date, type: slot.type, ...win, note: slot.note.trim() } })
    setSlot({ note: '' }); setFlash('Added')
  }
  return (
    <>
      <form onSubmit={add} className="pl-form">
        <h2>Add your times</h2>
        <p className="pl-lede">Enter when you are available, when you are not, or both. A day with nothing entered shows patients “Input needed”.</p>
        <div className="pl-field">
          <span className="pl-label">On {fmtDay(d)} I am</span>
          <div className="seg pl-typeseg" role="group" aria-label="Kind of time">
            {[['available', 'Available'], ['unavailable', 'Not available']].map(([v, label]) => (
              <button key={v} type="button" aria-pressed={slot.type === v} onClick={() => setSlot({ type: v })}>{label}</button>
            ))}
          </div>
        </div>
        <div className="pl-field">
          <label className="pl-allday"><input type="checkbox" checked={slot.allDay} onChange={(e) => setSlot({ allDay: e.target.checked })} />All day</label>
          {!slot.allDay && <Times label="Time" start={slot.start} end={slot.end} onChange={setSlot} bad={sBad} />}
        </div>
        <label className="pl-field">
          <span className="pl-label">Note patients will see <em>optional</em></span>
          <input type="text" value={slot.note} maxLength={60} placeholder={block ? 'e.g. Ward rounds' : 'e.g. Walk-ins welcome'} onChange={(e) => setSlot({ note: e.target.value })} />
        </label>
        {!flash && hits.length > 0 && (
          <div className="pl-result is-pending" role="status">
            <b>{hits.length} booked visit{hits.length > 1 ? 's' : ''} would clash</b>
            <ul>{hits.map((v) => <li key={v.id}>{v.name}, {v.start} – {v.end}</li>)}</ul>
          </div>
        )}
        <div className="pl-actions">
          <button type="submit" className="btn btn-primary" disabled={sBad}>{block ? 'Add time not available' : 'Add available time'}</button>
          {flash && <span className="pl-saved" role="status"><Icon name="check" size={14} />{flash}</span>}
        </div>
      </form>

      <h3>Your times on this day</h3>
      {mine.length ? (
        <ul className="pl-list">
          {mine.map((r) => (
            <li key={r.id}>
              <span><b><i className={`pl-kind is-${r.type}`} />{r.type === 'available' ? 'Available' : 'Not available'} <span className="num">{range(r.start, r.end)}</span></b>{r.note && <small>{r.note}</small>}</span>
              <button type="button" className="iconbtn" aria-label={`Remove ${r.type} ${range(r.start, r.end)}`} onClick={() => dispatch({ type: 'removeEntry', id: r.id })}><Icon name="trash" /></button>
            </li>
          ))}
        </ul>
      ) : <p className="pl-todo-note">Nothing entered yet. Patients see “Input needed” for you on this day.</p>}

      {todo.length > 0 && (
        <>
          <h3>Days still needing your input</h3>
          <div className="pl-todo-days">
            {todo.map((k) => <button key={k} type="button" className="btn" aria-pressed={k === date} onClick={() => setDate(k)}>{fmtDay(fromIso(k))}</button>)}
          </div>
        </>
      )}
    </>
  )
}
