import { useStore, useHash } from './lib/store'
import Home from './designs/Home'
import Planner from './planner/Planner'
import Ledger from './designs/Ledger'
import Roster from './designs/Roster'
import Board from './designs/Board'
import Profile from './designs/Profile'

export const DESIGNS = [
  { id: 'ledger', name: 'Ledger', C: Ledger, lead: 'One person, one month',
    text: 'A full month grid for one clinician with the hours written in every cell. Staff edit a day in a panel beside the calendar.' },
  { id: 'roster', name: 'Roster', C: Roster, lead: 'Whole team, one week',
    text: 'A week timetable with a row per person and a bar for the hours they are in. Staff edit from a popover on their own row.' },
  { id: 'board', name: 'Day board', C: Board, lead: 'Whole team, one day',
    text: 'A dark day view for a lobby screen: a column per person on a shared time axis, with the day’s restrictions listed alongside.' },
  { id: 'profile', name: 'Profile', C: Profile, lead: 'One person, next two weeks',
    text: 'Pick a clinician, read their next 14 days as a list. Staff set weekly hours and date exceptions as two separate tasks.' },
]

export default function App() {
  const hash = useHash()
  const { dispatch } = useStore()
  const current = DESIGNS.find((d) => d.id === hash)
  return (
    <>
      <nav className="review" aria-label="Design review">
        <a className="review-home" href="#planner" aria-current={!current && hash !== 'home' ? 'page' : undefined}>Combined design</a>
        <a href="#home" aria-current={hash === 'home' ? 'page' : undefined}>Earlier designs</a>
        {DESIGNS.map((d, i) => (
          <a key={d.id} href={`#${d.id}`} aria-current={current?.id === d.id ? 'page' : undefined}>{i + 1}. {d.name}</a>
        ))}
        <button type="button" onClick={() => { dispatch({ type: 'reset' }); window.dispatchEvent(new Event('reset-sample')) }}>Reset sample data</button>
      </nav>
      {current ? <current.C /> : hash === 'home' ? <Home /> : <Planner />}
    </>
  )
}
