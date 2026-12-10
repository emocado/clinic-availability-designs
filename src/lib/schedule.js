// Shared scheduling model used by every design.
// weekly[staffId] = 7 entries, Sunday first: null (not in) or [start, end] as "HH:MM".
// overrides["staffId|YYYY-MM-DD"] = { kind: 'off' | 'hours' | 'appt', start, end, note }

export const CLINIC = { name: 'Harbour Lane Clinic', open: '08:00', close: '19:00' }

export const STAFF = [
  { id: 'tan', name: 'Dr. Amelia Tan', role: 'General practitioner', room: 'Room 1' },
  { id: 'rao', name: 'Dr. Vikram Rao', role: 'General practitioner', room: 'Room 2' },
  { id: 'lim', name: 'Dr. Sophie Lim', role: 'Paediatrician', room: 'Room 3' },
  { id: 'osei', name: 'Daniel Osei', role: 'Physiotherapist', room: 'Physio suite' },
  { id: 'koh', name: 'Grace Koh', role: 'Nurse practitioner', room: 'Treatment room' },
  { id: 'ng', name: 'Dr. Marcus Ng', role: 'Dentist', room: 'Dental room' },
]

export const staffById = (id) => STAFF.find((s) => s.id === id) || STAFF[0]
export const initials = (s) =>
  s.name.replace('Dr. ', '').split(' ').map((p) => p[0]).join('')

const W = (...days) => days
const DEFAULT_WEEKLY = {
  //         Sun   Mon                 Tue                 Wed                 Thu                 Fri                 Sat
  tan: W(null, ['09:00', '17:00'], ['09:00', '17:00'], ['09:00', '13:00'], ['09:00', '17:00'], ['09:00', '17:00'], null),
  rao: W(null, ['08:00', '14:00'], ['12:00', '19:00'], ['08:00', '14:00'], ['12:00', '19:00'], ['08:00', '14:00'], ['09:00', '13:00']),
  lim: W(null, ['10:00', '18:00'], null, ['10:00', '18:00'], ['10:00', '18:00'], ['10:00', '16:00'], ['09:00', '13:00']),
  osei: W(null, ['08:00', '16:00'], ['08:00', '16:00'], ['11:00', '19:00'], ['08:00', '16:00'], null, ['09:00', '14:00']),
  koh: W(['09:00', '13:00'], ['08:00', '17:00'], ['08:00', '17:00'], null, ['08:00', '17:00'], ['08:00', '17:00'], null),
  ng: W(null, null, ['09:00', '18:00'], ['09:00', '18:00'], ['09:00', '18:00'], ['09:00', '15:00'], ['09:00', '13:00']),
}

// ---- dates -----------------------------------------------------------------
export const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const fromIso = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const today = () => {
  const n = new Date()
  return new Date(n.getFullYear(), n.getMonth(), n.getDate())
}
export const todayIso = () => iso(today())
export const startOfWeek = (d) => addDays(d, -((d.getDay() + 6) % 7)) // Monday
export const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const DOW_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const MON_FIRST = [1, 2, 3, 4, 5, 6, 0]
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const fmtDay = (d, o = {}) =>
  `${o.long ? DOW_LONG[d.getDay()] : DOW[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, o.long ? 20 : 3)}`

// 6 rows of 7 ISO dates, Monday first, covering the month.
export function monthGrid(year, month) {
  const first = startOfWeek(new Date(year, month, 1))
  const weeks = []
  for (let w = 0; w < 6; w++) {
    const row = []
    for (let i = 0; i < 7; i++) row.push(addDays(first, w * 7 + i))
    if (w > 3 && row[0].getMonth() !== month) break
    weeks.push(row)
  }
  return weeks
}

// ---- times -----------------------------------------------------------------
export const mins = (t) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}
export const fmtTime = (t) => {
  const [h, m] = t.split(':').map(Number)
  const h12 = ((h + 11) % 12) + 1
  return `${h12}${m ? ':' + String(m).padStart(2, '0') : ''}${h < 12 ? 'am' : 'pm'}`
}
export const fmtRange = (s, e) => `${fmtTime(s)} – ${fmtTime(e)}`
export const TIME_OPTIONS = (() => {
  const out = []
  for (let m = 7 * 60; m <= 21 * 60; m += 30)
    out.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`)
  return out
})()

// ---- resolution ------------------------------------------------------------
// status: 'in' (usual hours) | 'limited' (changed hours or appointments only) | 'off'
export function resolve(state, staffId, date) {
  const d = typeof date === 'string' ? fromIso(date) : date
  const base = state.weekly[staffId][d.getDay()]
  const ov = state.overrides[`${staffId}|${iso(d)}`]
  if (!ov) {
    return base
      ? { status: 'in', start: base[0], end: base[1], base }
      : { status: 'off', base }
  }
  if (ov.kind === 'off') return { status: 'off', kind: 'off', note: ov.note, base, overridden: true }
  return { status: 'limited', kind: ov.kind, start: ov.start, end: ov.end, note: ov.note, base, overridden: true }
}

export const STATUS_LABEL = { in: 'In clinic', limited: 'Limited', off: 'Not in' }
export function statusLabel(r) {
  if (r.status === 'in') return 'In clinic'
  if (r.status === 'off') return r.overridden ? 'Away' : 'Day off'
  return r.kind === 'appt' ? 'Appointments only' : 'Changed hours'
}
export function hoursText(r) {
  if (r.status === 'off') return 'Not in clinic'
  return fmtRange(r.start, r.end)
}

// First date from `from` (inclusive) on which the person is in; null if none within 60 days.
export function nextIn(state, staffId, from = today()) {
  for (let i = 0; i < 60; i++) {
    const d = addDays(from, i)
    const r = resolve(state, staffId, d)
    if (r.status !== 'off') return { date: d, r }
  }
  return null
}

export function upcomingOverrides(state, staffId) {
  const t = todayIso()
  return Object.entries(state.overrides)
    .filter(([k]) => k.startsWith(staffId + '|') && k.split('|')[1] >= t)
    .map(([k, ov]) => ({ iso: k.split('|')[1], ov }))
    .sort((a, b) => a.iso.localeCompare(b.iso))
}

// ---- seed ------------------------------------------------------------------
export function seed() {
  const t = today()
  const at = (n) => iso(addDays(t, n))
  const o = {}
  const put = (id, n, ov) => (o[`${id}|${at(n)}`] = ov)
  put('koh', 0, { kind: 'hours', start: '08:00', end: '12:00', note: 'Leaving at noon for a training session.' })
  put('rao', 1, { kind: 'hours', start: '13:00', end: '18:00', note: 'Hospital rounds in the morning.' })
  put('tan', 2, { kind: 'off', note: 'At a medical conference. Dr. Rao is covering.' })
  put('lim', 1, { kind: 'appt', start: '10:00', end: '16:00', note: 'Vaccination clinic. Booked patients only, no walk-ins.' })
  put('ng', 4, { kind: 'off', note: 'Equipment servicing in the dental room.' })
  for (const n of [5, 6, 7, 8]) put('osei', n, { kind: 'off', note: 'On annual leave.' })
  put('tan', 6, { kind: 'appt', start: '09:00', end: '17:00', note: 'Health screening day. Appointments only.' })
  put('koh', 9, { kind: 'hours', start: '12:00', end: '17:00', note: '' })
  put('rao', 12, { kind: 'off', note: '' })
  put('lim', 15, { kind: 'hours', start: '10:00', end: '13:00', note: 'School visits in the afternoon.' })
  return { weekly: structuredClone(DEFAULT_WEEKLY), overrides: o, mode: 'guest', me: 'tan' }
}
