import { DOW, iso, todayIso } from '../lib/schedule'
import { Icon } from '../components/shared'
import { DOCTORS, hhmm, mins, range, dayInfo, freeSummary, doctorsFor, reasonOf, shortName } from './model'
import { usePlanner, Chip, DraftWindow, pos, posM } from './parts'

const TONE = { ok: 'fit', pending: 'wait', clash: 'clash' }

function statusText(check) {
  const who = (s) => check.per.filter((p) => p.status === s).map((p) => shortName(p.doctor)).join(' and ')
  if (check.status === 'clash') return `Clash with ${who('clash')}`
  if (check.status === 'pending') return `Waiting on ${who('pending')}`
  return ''
}

// One doctor's day: free time, blocked time, or "input needed" when nothing was entered.
function DocTrack({ doc, date, mini, onPick, children }) {
  const { state } = usePlanner()
  const info = dayInfo(state, doc.id, date)
  return (
    <div className={`pl-track pl-doctrack${info.pending ? ' is-todo' : ''}${mini ? ' is-mini' : ''}`} onClick={onPick}>
      {info.pending ? (!mini && <span className="pl-todo">Input needed from {shortName(doc.id)}</span>) : (
        <>
          {info.free.map((f) => (
            <div key={f[0]} className="pl-freeblock" style={posM(f)}>
              {!mini && f[1] - f[0] >= 150 && <span className="num">{range(hhmm(f[0]), hhmm(f[1]))}</span>}
            </div>
          ))}
          {info.blocks.map((r) => (
            <div key={r.id} className="pl-res" style={pos(r.start, r.end)} title={`Not available ${range(r.start, r.end)}${r.note ? ' · ' + r.note : ''}`}>
              {!mini && <span className="num">{range(r.start, r.end)}</span>}
            </div>
          ))}
        </>
      )}
      {children}
    </div>
  )
}

function PatientName({ v, check }) {
  const { state, dispatch } = usePlanner()
  return (
    <div className="pl-name">
      <span>
        <b>{v.name}</b>
        <small><span className="pl-reason">{reasonOf(state, v.reason)?.name}</span>
          {check.per.map((p) => <Chip key={p.doctor} id={p.doctor} state={p.status === 'ok' ? null : p.status} />)}</small>
      </span>
      <button type="button" className="iconbtn" aria-label={`Remove visit for ${v.name}`} onClick={() => dispatch({ type: 'removeVisit', id: v.id })}><Icon name="trash" size={15} /></button>
    </div>
  )
}

function Divider({ list }) {
  const n = (s) => list.filter((x) => x.check.status === s).length
  const bits = [n('clash') && `${n('clash')} with a clash`, n('pending') && `${n('pending')} waiting on a doctor`].filter(Boolean)
  return (
    <div className="pl-divider">
      <b>Patients</b>
      <span>{list.length ? `${list.length} visit${list.length > 1 ? 's' : ''}` : 'No visits'}{bits.length ? `, ${bits.join(', ')}` : ''}</span>
    </div>
  )
}

export function DayGrid() {
  const p = usePlanner()
  const { state, mode, me, date, visit, setVisit, need, vBad, vCheck, win, sBad, slot, setSlot, pick, flash } = p
  const list = state.visits.filter((v) => v.date === date).sort((a, b) => mins(a.start) - mins(b.start) || a.id - b.id).map((v) => ({ v, check: p.statusOf(v) }))
  const tone = vCheck ? TONE[vCheck.status] : 'clash'
  return (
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
            const mine = mode === 'doctor' && doc.id === me
            return (
              <div key={doc.id} className={`pl-row pl-doc${mode === 'patient' && !need.includes(doc.id) ? ' is-dim' : ''}${mine ? ' is-me' : ''}`}>
                <div className="pl-name">
                  <Chip id={doc.id} />
                  <span><b>{doc.name}{mine && <em>You</em>}</b><small>{doc.role}</small></span>
                </div>
                <DocTrack doc={doc} date={date} onPick={pick}>
                  {mine && !sBad && !flash && (
                    <DraftWindow start={win.start} end={win.end} tone={slot.type === 'available' ? 'avail' : 'block'}
                      onChange={(c) => setSlot({ ...c, allDay: false })} />
                  )}
                </DocTrack>
              </div>
            )
          })}
          {mode === 'patient' && (
            <div className="pl-row pl-yours">
              <div className="pl-name"><span><b>Your visit</b><small>Drag the bar or its edges</small></span></div>
              <div className="pl-track" onClick={pick}>
                {!vBad && <DraftWindow start={visit.start} end={visit.end} tone={tone} onChange={setVisit} />}
              </div>
            </div>
          )}
          {mode === 'patient' && !vBad && (
            <div className="pl-bandwrap" aria-hidden="true"><div className={`pl-band is-${tone}`} style={pos(visit.start, visit.end)} /></div>
          )}
        </div>
        <Divider list={list} />
      </div>

      {list.map(({ v, check }) => (
        <div key={v.id} className="pl-row pl-patient">
          <PatientName v={v} check={check} />
          <div className="pl-track">
            <div className={`pl-visit is-${TONE[check.status]}${mins(v.start) > 15 * 60 ? ' label-left' : ''}`} style={pos(v.start, v.end)}>
              <span><span className="num">{v.start} – {v.end}</span>{check.status !== 'ok' && <em>{statusText(check)}</em>}</span>
            </div>
          </div>
        </div>
      ))}
      {!list.length && <p className="pl-none">Nobody has booked a visit on this day yet.</p>}
    </div>
  )
}

export function WeekGrid() {
  const p = usePlanner()
  const { state, mode, me, date, setDate, week, visit, need, vBad, vCheck, win, sBad, slot, flash } = p
  const keys = week.map(iso)
  const list = state.visits.filter((v) => keys.includes(v.date)).sort((a, b) => a.date.localeCompare(b.date) || mins(a.start) - mins(b.start)).map((v) => ({ v, check: p.statusOf(v) }))
  const col = (k) => `pl-wcell${k === date ? ' is-sel' : ''}${k < todayIso() ? ' is-past' : ''}`
  return (
    <div className="pl-scroll is-week" tabIndex={0} aria-label="Doctors and patient visits for the week">
      <div className="pl-sticky">
        <div className="pl-wrow pl-axis">
          <div className="pl-name">Doctors</div>
          {week.map((x) => {
            const k = iso(x)
            return (
              <button key={k} type="button" className={`${col(k)} pl-wday`} aria-pressed={k === date} onClick={() => setDate(k)}>
                {k === todayIso() ? 'Today' : DOW[x.getDay()]} <b>{x.getDate()}</b>
              </button>
            )
          })}
        </div>
        {DOCTORS.map((doc) => {
          const mine = mode === 'doctor' && doc.id === me
          return (
            <div key={doc.id} className={`pl-wrow pl-doc${mode === 'patient' && !need.includes(doc.id) ? ' is-dim' : ''}${mine ? ' is-me' : ''}`}>
              <div className="pl-name">
                <Chip id={doc.id} />
                <span><b>{doc.name}{mine && <em>You</em>}</b><small>{doc.role}</small></span>
              </div>
              {week.map((x) => {
                const k = iso(x)
                const info = dayInfo(state, doc.id, k)
                return (
                  <button key={k} type="button" className={col(k)} onClick={() => setDate(k)}
                    aria-label={`${doc.name}, ${DOW[x.getDay()]} ${x.getDate()}: ${freeSummary(info)}`}>
                    <DocTrack doc={doc} date={k} mini>
                      {k === date && mode === 'patient' && !vBad && need.includes(doc.id) && <div className={`pl-minidraft is-${vCheck ? TONE[vCheck.status] : 'clash'}`} style={pos(visit.start, visit.end)} />}
                      {k === date && mine && !sBad && !flash && <div className={`pl-minidraft is-${slot.type === 'available' ? 'avail' : 'block'}`} style={pos(win.start, win.end)} />}
                    </DocTrack>
                    <small className={info.pending ? 'is-todo' : ''}>{freeSummary(info).replace(' – ', '–')}</small>
                  </button>
                )
              })}
            </div>
          )
        })}
        {mode === 'patient' && (
          <div className="pl-wrow pl-yours">
            <div className="pl-name"><span><b>Your visit</b><small>Select a day to move it</small></span></div>
            {keys.map((k) => (
              <button key={k} type="button" className={col(k)} onClick={() => setDate(k)} aria-label={`Move your visit to ${k}`}>
                {k === date && !vBad && <span className={`pl-wchip is-${vCheck ? TONE[vCheck.status] : 'clash'} num`}>{visit.start}–{visit.end}</span>}
              </button>
            ))}
          </div>
        )}
        <Divider list={list} />
      </div>

      {list.map(({ v, check }) => (
        <div key={v.id} className="pl-wrow pl-patient">
          <PatientName v={v} check={check} />
          {keys.map((k) => (
            <div key={k} className={col(k)}>
              {v.date === k && <span className={`pl-wchip is-${TONE[check.status]} num`} title={statusText(check) || 'All doctors available'}>{v.start}–{v.end}</span>}
            </div>
          ))}
        </div>
      ))}
      {!list.length && <p className="pl-none">Nobody has booked a visit in this week yet.</p>}
    </div>
  )
}
