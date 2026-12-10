import { createContext, useContext, useEffect, useReducer, useState } from 'react'
import { seed } from './schedule'

const KEY = 'clinic-availability-designs:v1'
const Ctx = createContext(null)

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY))
    if (s && s.weekly && s.overrides) return s
  } catch { /* storage unavailable */ }
  return seed()
}

function reducer(state, a) {
  switch (a.type) {
    case 'weekly': {
      const days = state.weekly[a.id].slice()
      days[a.dow] = a.value
      return { ...state, weekly: { ...state.weekly, [a.id]: days } }
    }
    case 'override': {
      const overrides = { ...state.overrides }
      const k = `${a.id}|${a.iso}`
      if (a.value) overrides[k] = a.value
      else delete overrides[k]
      return { ...state, overrides }
    }
    case 'mode': return { ...state, mode: a.value }
    case 'me': return { ...state, me: a.value }
    case 'reset': return { ...seed(), mode: state.mode, me: state.me }
    default: return state
  }
}

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, null, load)
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* ignore */ }
  }, [state])
  return <Ctx.Provider value={{ state, dispatch }}>{children}</Ctx.Provider>
}

export const useStore = () => useContext(Ctx)

export function useHash() {
  const read = () => window.location.hash.replace('#', '')
  const [hash, setHash] = useState(read)
  useEffect(() => {
    const on = () => { setHash(read()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return hash
}
