import { createContext, useContext, useEffect, useState, useMemo } from 'react'
import { subscribeSource } from '../api/client.js'

const ConnectionContext = createContext(null)

/** Tracks connectivity for the connection-pill (design.md §4.2).
 *  States: 'online' | 'syncing' | 'offline'. Offline is the EXPECTED mode on Snan
 *  days — it is calm grey, never red. We derive it from navigator.onLine plus the
 *  API client's live/mock signal (mock fallback while online == backend syncing). */
export function ConnectionProvider({ children }) {
  const [navOnline, setNavOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine)
  const [source, setSource] = useState('unknown')

  useEffect(() => {
    const on = () => setNavOnline(true)
    const off = () => setNavOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  useEffect(() => subscribeSource(setSource), [])

  const status = useMemo(() => {
    if (!navOnline) return 'offline'
    if (source === 'mock') return 'syncing' // device online but backend unreachable → queued/syncing
    return 'online'
  }, [navOnline, source])

  const value = useMemo(() => ({ status, source }), [status, source])
  return <ConnectionContext.Provider value={value}>{children}</ConnectionContext.Provider>
}

export function useConnection() {
  const ctx = useContext(ConnectionContext)
  if (!ctx) throw new Error('useConnection must be used within ConnectionProvider')
  return ctx
}
