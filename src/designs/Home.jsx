import './home.css'
import { DESIGNS } from '../App'

export default function Home() {
  return (
    <div className="home">
      <header>
        <h1>Earlier designs: the four first options</h1>
        <p>
          The combined design grew out of options 2 and 3. Each one here is a working app for a sample clinic, built desktop first. Switch between
          <b> Patient view</b> and <b>Staff view</b> at the top right of any design. Changes you make as staff
          carry across all four, so you can add a restriction in one and see how the others show it.
        </p>
      </header>
      <ol>
        {DESIGNS.map((d, i) => (
          <li key={d.id}>
            <a href={`#${d.id}`}>
              <span className="home-n">{i + 1}</span>
              <span className="home-t"><b>{d.name}</b><em>{d.lead}</em></span>
              <span className="home-d">{d.text}</span>
              <span className="home-go">Open design</span>
            </a>
          </li>
        ))}
      </ol>
      <footer>
        Sample data only. The clinic and the people named here are made up. Edits are saved in this browser;
        “Reset sample data” in the top bar restores the starting schedule.
      </footer>
    </div>
  )
}
