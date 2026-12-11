import { useState } from 'react'
import { Icon } from '../components/shared'
import { DOCTORS } from './model'
import { usePlanner, Chip } from './parts'

function NameCell({ rule }) {
  const { dispatch } = usePlanner()
  const [text, setText] = useState(rule.name)
  const commit = () => {
    const t = text.trim()
    if (t) dispatch({ type: 'updateReason', id: rule.id, value: { name: t } })
    else setText(rule.name)
  }
  return <input type="text" aria-label="Reason for visit" value={text} maxLength={40} onChange={(e) => setText(e.target.value)} onBlur={commit}
    onKeyDown={(e) => e.key === 'Enter' && e.target.blur()} />
}

export default function Admin() {
  const { state, dispatch } = usePlanner()
  const [name, setName] = useState('')
  const [docs, setDocs] = useState([])
  const [tried, setTried] = useState(false)
  const dup = state.reasons.some((r) => r.name.toLowerCase() === name.trim().toLowerCase())
  const error = !name.trim() ? 'Enter a reason for the visit.' : dup ? 'That reason is already in the list.' : !docs.length ? 'Choose at least one doctor.' : null
  const add = (e) => {
    e.preventDefault()
    if (error) return setTried(true)
    dispatch({ type: 'addReason', value: { name: name.trim(), doctors: DOCTORS.map((d) => d.id).filter((id) => docs.includes(id)) } })
    setName(''); setDocs([]); setTried(false)
  }
  const toggle = (rule, id) => {
    const next = rule.doctors.includes(id) ? rule.doctors.filter((x) => x !== id) : DOCTORS.map((d) => d.id).filter((x) => x === id || rule.doctors.includes(x))
    dispatch({ type: 'updateReason', id: rule.id, value: { doctors: next } })
  }
  return (
    <main className="pl-admin">
      <h2>Visit rules</h2>
      <p className="pl-lede">Patients say what they are coming in for. These rules decide which doctors they must see, and the board checks those doctors’ times. Changes apply straight away, including to visits already booked.</p>

      <table className="pl-rules">
        <thead>
          <tr>
            <th scope="col">Reason for visit</th>
            {DOCTORS.map((d) => <th scope="col" key={d.id} className="pl-rules-doc"><Chip id={d.id} /><span>{d.name}<small>{d.role}</small></span></th>)}
            <th scope="col" className="pl-rules-n">Booked visits</th>
            <th scope="col"><span className="sr-only">Remove</span></th>
          </tr>
        </thead>
        <tbody>
          {state.reasons.map((rule) => {
            const used = state.visits.filter((v) => v.reason === rule.id).length
            return (
              <tr key={rule.id}>
                <td><NameCell rule={rule} /></td>
                {DOCTORS.map((d) => {
                  const on = rule.doctors.includes(d.id)
                  const last = on && rule.doctors.length === 1
                  return (
                    <td key={d.id} className="pl-rules-doc">
                      <label title={last ? 'A reason needs at least one doctor' : undefined}>
                        <input type="checkbox" checked={on} disabled={last} onChange={() => toggle(rule, d.id)} aria-label={`${rule.name}: ${d.name}`} />
                        <span>{on ? 'Required' : 'Not needed'}</span>
                      </label>
                    </td>
                  )
                })}
                <td className="pl-rules-n num">{used}</td>
                <td>
                  <button type="button" className="iconbtn" disabled={used > 0 || state.reasons.length === 1}
                    title={used ? 'Reasons with booked visits cannot be removed' : undefined}
                    aria-label={`Remove ${rule.name}`} onClick={() => dispatch({ type: 'removeReason', id: rule.id })}><Icon name="trash" /></button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="pl-hint">Every reason keeps at least one doctor. A reason with booked visits cannot be removed until those visits are.</p>

      <form className="pl-addrule" onSubmit={add}>
        <h3>Add a reason</h3>
        <div className="pl-addrule-row">
          <label className="pl-field"><span className="pl-label">Reason for visit</span>
            <input type="text" value={name} maxLength={40} placeholder="e.g. Back pain" onChange={(e) => setName(e.target.value)} />
          </label>
          <fieldset className="pl-field">
            <legend className="pl-label">Doctors the patient must see</legend>
            <div className="pl-addrule-docs">
              {DOCTORS.map((d) => (
                <label key={d.id} className={docs.includes(d.id) ? 'on' : ''}>
                  <input type="checkbox" checked={docs.includes(d.id)} onChange={() => setDocs((x) => (x.includes(d.id) ? x.filter((y) => y !== d.id) : [...x, d.id]))} />
                  <Chip id={d.id} />{d.name}
                </label>
              ))}
            </div>
          </fieldset>
          <button type="submit" className="btn btn-primary">Add reason</button>
        </div>
        {tried && error && <p className="pl-error" role="alert">{error}</p>}
      </form>
    </main>
  )
}
