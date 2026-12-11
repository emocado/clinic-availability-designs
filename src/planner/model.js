// Combined design.
// Doctors enter times on a date as either "available" or "unavailable".
//   - nothing entered           -> the day is "input needed" (neither available nor not)
//   - only unavailable entries  -> free all day except those times
//   - any available entries     -> free only inside them, minus unavailable times
// Patients pick a reason for the visit; an admin-editable rule says which doctors that reason needs.
import { iso, addDays, today } from '../lib/schedule'

export const DOCTORS = [
  { id: 'tan', name: 'Dr. Amelia Tan', role: 'General practitioner', initials: 'AT' },
  { id: 'rao', name: 'Dr. Vikram Rao', role: 'Cardiologist', initials: 'VR' },
  { id: 'lim', name: 'Dr. Sophie Lim', role: 'Paediatrician', initials: 'SL' },
]
export const doctor = (id) => DOCTORS.find((d) => d.id === id)
export const shortName = (id) => `Dr. ${doctor(id).name.split(' ').pop()}`

export const DAY = 24 * 60
export const mins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
export const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
export const range = (s, e) => (s === '00:00' && e === '24:00' ? 'all day' : `${s} – ${e}`)
const rangeM = ([s, e]) => range(hhmm(s), hhmm(e))

// Accepts 8:17, 08.17, 817, 0817, 8, 24:00. Returns "HH:MM" or null.
export function parseTime(text) {
  const t = text.trim()
  let h, m
  const sep = t.match(/^(\d{1,2})\s*[:.h]\s*(\d{1,2})$/)
  if (sep) { h = +sep[1]; m = +sep[2] }
  else if (/^\d{1,2}$/.test(t)) { h = +t; m = 0 }
  else if (/^\d{3}$/.test(t)) { h = +t[0]; m = +t.slice(1) }
  else if (/^\d{4}$/.test(t)) { h = +t.slice(0, 2); m = +t.slice(2) }
  else return null
  if (m > 59 || h > 24 || (h === 24 && m > 0)) return null
  return hhmm(h * 60 + m)
}

export const entriesOn = (state, docId, date) =>
  state.entries.filter((r) => r.doctor === docId && r.date === date).sort((a, b) => mins(a.start) - mins(b.start))

function merge(list) {
  const out = []
  for (const [s, e] of [...list].sort((a, b) => a[0] - b[0])) {
    if (out.length && s <= out[out.length - 1][1]) out[out.length - 1][1] = Math.max(out[out.length - 1][1], e)
    else out.push([s, e])
  }
  return out
}
function subtract(base, cuts) {
  let out = base
  for (const [cs, ce] of cuts) {
    out = out.flatMap(([s, e]) => (ce <= s || cs >= e ? [[s, e]] : [[s, Math.min(e, cs)], [Math.max(s, ce), e]].filter(([a, b]) => b > a)))
  }
  return out
}

export function dayInfo(state, docId, date) {
  const entries = entriesOn(state, docId, date)
  if (!entries.length) return { pending: true, entries, free: [], blocks: [] }
  const span = (r) => [mins(r.start), mins(r.end)]
  const avail = entries.filter((r) => r.type === 'available')
  const blocks = entries.filter((r) => r.type === 'unavailable')
  const free = subtract(avail.length ? merge(avail.map(span)) : [[0, DAY]], blocks.map(span))
  return { pending: false, entries, free, blocks, hasAvail: avail.length > 0 }
}

export function freeSummary(info) {
  if (info.pending) return 'Input needed'
  if (!info.free.length) return 'Not available'
  if (info.free.length === 1) return info.free[0][0] === 0 && info.free[0][1] === DAY ? 'All day' : rangeM(info.free[0])
  return `${rangeM(info.free[0])} +${info.free.length - 1}`
}

// status: 'ok' | 'clash' | 'pending'
export function checkDoctor(state, docId, date, start, end) {
  const info = dayInfo(state, docId, date)
  if (info.pending) return { doctor: docId, status: 'pending', why: 'has not entered times for this day yet' }
  const s = mins(start), e = mins(end)
  if (info.free.some(([a, b]) => a <= s && b >= e)) return { doctor: docId, status: 'ok', why: 'is available at this time' }
  const hit = info.blocks.filter((r) => mins(r.start) < e && mins(r.end) > s)
  let why
  if (hit.length) why = `is not available ${hit.map((r) => range(r.start, r.end)).join(', ')}${hit[0].note ? ` (${hit[0].note.replace(/\.$/, '')})` : ''}`
  else if (info.free.length) why = `is only available ${info.free.map(rangeM).join(', ')}`
  else why = 'is not available on this day'
  return { doctor: docId, status: 'clash', why }
}

export function checkVisit(state, { date, start, end }, doctors) {
  const per = doctors.map((id) => checkDoctor(state, id, date, start, end))
  const status = per.some((p) => p.status === 'clash') ? 'clash' : per.some((p) => p.status === 'pending') ? 'pending' : 'ok'
  return { per, status }
}

export const reasonOf = (state, id) => state.reasons.find((r) => r.id === id)
export const doctorsFor = (state, visit) => reasonOf(state, visit.reason)?.doctors || []

// Closest start (5-minute steps) at which no needed doctor clashes, for the same length.
export function nearestFree(state, { date, start, end }, doctors) {
  const len = mins(end) - mins(start), want = mins(start)
  if (doctors.every((id) => dayInfo(state, id, date).pending)) return null
  let best = null
  for (let s = 0; s + len <= DAY; s += 5) {
    if (checkVisit(state, { date, start: hhmm(s), end: hhmm(s + len) }, doctors).status === 'clash') continue
    if (best === null || Math.abs(s - want) < Math.abs(best - want)) best = s
  }
  return best === null ? null : { start: hhmm(best), end: hhmm(best + len) }
}

const NAMES = ['Priya Nair', 'Tom Whitfield', 'Mei Ling Chua', 'Arjun Patel', 'Hannah Becker', 'Faizal Rahman', 'Lucy Okafor',
  'Wei Jie Goh', 'Elena Rossi', 'Samuel Adeyemi', 'Nur Aisyah', 'Jacob Lindqvist', 'Kavita Menon', 'Oliver Grant', 'Siti Hajar',
  'Daniel Kim', 'Rosa Alvarez', 'Hui Min Teo', 'Marcus Bell', 'Anika Sharma', 'Ben Carter', 'Yuki Tanaka', 'Farah Idris', 'Leo Brandt']

export function seed() {
  const at = (n) => iso(addDays(today(), n))
  let id = 1
  const reasons = [
    { id: id++, name: 'Eye problem', doctors: ['tan', 'rao'] },
    { id: id++, name: 'Stomach problem', doctors: ['tan', 'rao', 'lim'] },
    { id: id++, name: 'General check-up', doctors: ['tan'] },
    { id: id++, name: 'Heart check', doctors: ['rao'] },
    { id: id++, name: 'Child health visit', doctors: ['lim'] },
    { id: id++, name: 'Skin rash', doctors: ['tan', 'lim'] },
  ]
  const E = (doctor, n, type, start, end, note = '') => ({ id: id++, doctor, date: at(n), type, start, end, note })
  const A = 'available', U = 'unavailable'
  const entries = [
    E('tan', 0, A, '06:00', '24:00'), E('tan', 0, U, '14:00', '16:00', 'Ward rounds at the hospital.'),
    E('rao', 0, U, '09:00', '10:30', 'Staff meeting.'), E('rao', 0, U, '20:00', '24:00'),
    E('lim', 0, A, '08:00', '19:00'), E('lim', 0, U, '12:00', '13:00', 'Lunch.'),
    E('tan', 1, A, '12:00', '20:00'),
    E('lim', 1, U, '15:00', '16:30'),
    E('tan', 2, U, '13:00', '14:00', 'Lunch.'), E('rao', 2, A, '09:00', '17:00'),
    E('rao', 3, U, '10:00', '15:00', 'Surgery list.'), E('lim', 3, U, '00:00', '24:00', 'At a conference.'),
    E('tan', 4, A, '08:17', '17:45'), E('lim', 4, A, '07:00', '15:00'),
    E('tan', 5, U, '00:00', '24:00', 'On leave.'),
  ]
  const visits = []
  const V = (n, i, startMin, len) => visits.push({
    id: id++, name: NAMES[i % NAMES.length], date: at(n), start: hhmm(startMin), end: hhmm(startMin + len), reason: reasons[(i * 5 + n) % reasons.length].id,
  })
  const lens = [30, 60, 45, 90, 30, 60]
  for (let i = 0; i < 16; i++) V(0, i, 420 + i * 50 - ((i * 50) % 30), lens[i % 6])
  for (let i = 0; i < 9; i++) V(1, i + 16, 480 + i * 80 - ((i * 80) % 30), lens[(i + 2) % 6])
  for (let i = 0; i < 5; i++) V(2, i + 5, 540 + i * 120, lens[(i + 1) % 6])
  for (let i = 0; i < 4; i++) V(4, i + 11, 600 + i * 90, 60)
  return { reasons, entries, visits, nextId: id }
}

export function reducer(state, a) {
  const add = (key) => ({ ...state, [key]: [...state[key], { ...a.value, id: state.nextId }], nextId: state.nextId + 1 })
  const remove = (key) => ({ ...state, [key]: state[key].filter((x) => x.id !== a.id) })
  switch (a.type) {
    case 'addEntry': return add('entries')
    case 'removeEntry': return remove('entries')
    case 'addVisit': return add('visits')
    case 'removeVisit': return remove('visits')
    case 'addReason': return add('reasons')
    case 'removeReason': return remove('reasons')
    case 'updateReason': return { ...state, reasons: state.reasons.map((r) => (r.id === a.id ? { ...r, ...a.value } : r)) }
    case 'reset': return seed()
    default: return state
  }
}
