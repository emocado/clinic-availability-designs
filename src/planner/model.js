// Combined design: three doctors are available around the clock unless they add a restriction.
// Patients book a visit window and choose which doctors they need; a visit fits only when
// none of the chosen doctors has a restriction overlapping it.
import { iso, addDays, today } from '../lib/schedule'

export const DOCTORS = [
  { id: 'tan', name: 'Dr. Amelia Tan', role: 'General practitioner', initials: 'AT' },
  { id: 'rao', name: 'Dr. Vikram Rao', role: 'Cardiologist', initials: 'VR' },
  { id: 'lim', name: 'Dr. Sophie Lim', role: 'Paediatrician', initials: 'SL' },
]
export const doctor = (id) => DOCTORS.find((d) => d.id === id)

export const DAY = 24 * 60
export const mins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
export const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
// 00:00 to 24:00 in half-hour steps
export const TIMES = Array.from({ length: 49 }, (_, i) => hhmm(i * 30))
export const range = (s, e) => (s === '00:00' && e === '24:00' ? 'All day' : `${s} – ${e}`)

export const restrictionsOn = (state, docId, date) =>
  state.restrictions.filter((r) => r.doctor === docId && r.date === date).sort((a, b) => mins(a.start) - mins(b.start))

// Every restriction of a chosen doctor that overlaps the window.
export function clashes(state, { date, start, end, doctors }) {
  const s = mins(start), e = mins(end)
  return state.restrictions.filter((r) => r.date === date && doctors.includes(r.doctor) && mins(r.start) < e && mins(r.end) > s)
}

// Closest start time (half-hour steps) at which all chosen doctors are free for the same length.
export function nearestFree(state, { date, start, end, doctors }) {
  const len = mins(end) - mins(start), want = mins(start)
  let best = null
  for (let s = 0; s + len <= DAY; s += 30) {
    if (clashes(state, { date, start: hhmm(s), end: hhmm(s + len), doctors }).length) continue
    if (best === null || Math.abs(s - want) < Math.abs(best - want)) best = s
  }
  return best === null ? null : { start: hhmm(best), end: hhmm(best + len) }
}

const NAMES = ['Priya Nair', 'Tom Whitfield', 'Mei Ling Chua', 'Arjun Patel', 'Hannah Becker', 'Faizal Rahman', 'Lucy Okafor',
  'Wei Jie Goh', 'Elena Rossi', 'Samuel Adeyemi', 'Nur Aisyah', 'Jacob Lindqvist', 'Kavita Menon', 'Oliver Grant', 'Siti Hajar',
  'Daniel Kim', 'Rosa Alvarez', 'Hui Min Teo', 'Marcus Bell', 'Anika Sharma', 'Ben Carter', 'Yuki Tanaka', 'Farah Idris', 'Leo Brandt']
const COMBOS = [['tan'], ['rao'], ['lim'], ['tan', 'rao'], ['tan', 'lim'], ['rao', 'lim'], ['tan', 'rao', 'lim']]

export function seed() {
  const at = (n) => iso(addDays(today(), n))
  let id = 1
  const R = (doctor, n, start, end, note = '') => ({ id: id++, doctor, date: at(n), start, end, note })
  const restrictions = [
    R('tan', 0, '14:00', '16:00', 'Ward rounds at the hospital.'),
    R('tan', 0, '00:00', '06:00', 'Off shift.'),
    R('rao', 0, '09:00', '10:30', 'Staff meeting.'),
    R('rao', 0, '20:00', '24:00', ''),
    R('lim', 0, '12:00', '13:00', 'Lunch.'),
    R('lim', 0, '17:30', '19:00', 'School health talk.'),
    R('tan', 1, '08:00', '12:00', 'Teaching at the medical school.'),
    R('rao', 1, '00:00', '24:00', 'On leave.'),
    R('lim', 1, '15:00', '16:30', ''),
    R('tan', 2, '13:00', '14:00', 'Lunch.'),
    R('lim', 3, '00:00', '24:00', 'At a conference.'),
    R('rao', 4, '10:00', '15:00', 'Surgery list.'),
  ]
  const visits = []
  const V = (n, i, startMin, len) => visits.push({
    id: id++, name: NAMES[i % NAMES.length], date: at(n), start: hhmm(startMin), end: hhmm(startMin + len), doctors: COMBOS[(i * 3 + n) % COMBOS.length],
  })
  const lens = [30, 60, 60, 90, 30, 60]
  for (let i = 0; i < 16; i++) V(0, i, 420 + i * 50 - ((i * 50) % 30), lens[i % 6])
  for (let i = 0; i < 9; i++) V(1, i + 16, 480 + i * 80 - ((i * 80) % 30), lens[(i + 2) % 6])
  for (let i = 0; i < 5; i++) V(2, i + 5, 540 + i * 120, lens[(i + 1) % 6])
  for (let i = 0; i < 4; i++) V(4, i + 11, 600 + i * 90, 60)
  return { restrictions, visits, nextId: id }
}

export function reducer(state, a) {
  switch (a.type) {
    case 'addRestriction': return { ...state, restrictions: [...state.restrictions, { ...a.value, id: state.nextId }], nextId: state.nextId + 1 }
    case 'removeRestriction': return { ...state, restrictions: state.restrictions.filter((r) => r.id !== a.id) }
    case 'addVisit': return { ...state, visits: [...state.visits, { ...a.value, id: state.nextId }], nextId: state.nextId + 1 }
    case 'removeVisit': return { ...state, visits: state.visits.filter((v) => v.id !== a.id) }
    case 'reset': return seed()
    default: return state
  }
}
