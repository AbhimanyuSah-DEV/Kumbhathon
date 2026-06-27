import { createContext, useContext, useState, useMemo, useCallback } from 'react'

// ⚠️ CLIENT-SIDE GATE ONLY — NOT REAL SECURITY.
// There is no auth backend yet (shared/api-contract.md has no /auth endpoint).
// This stores a boolean in sessionStorage purely so the admin UI can be demoed
// behind a sign-in screen. It protects nothing: anyone can read the data via the
// API directly, and clearing sessionStorage bypasses it.
//
// TODO (BACKEND WORK — Stream B): real authentication & authorization.
//   - Add POST /auth/login (operator/command credentials) → httpOnly, sameSite=strict,
//     secure cookie holding a short-lived signed token (per AuraKit rules: never
//     localStorage for tokens). Role-based scopes (operator | command | volunteer).
//   - Server must enforce: protected routes 401 without auth, 403 on cross-role access.
//   - Until then this gate is cosmetic and MUST NOT be relied on for safety.
const AdminAuthContext = createContext(null)
const KEY = 'reunify.admin.session' // session-scoped, cleared on tab close

export function AdminAuthProvider({ children }) {
  const [authed, setAuthed] = useState(() => {
    try { return sessionStorage.getItem(KEY) === '1' } catch { return false }
  })

  const signIn = useCallback(() => {
    // No credential check against a backend — see the warning above.
    try { sessionStorage.setItem(KEY, '1') } catch { /* ignore */ }
    setAuthed(true)
  }, [])

  const signOut = useCallback(() => {
    try { sessionStorage.removeItem(KEY) } catch { /* ignore */ }
    setAuthed(false)
  }, [])

  const value = useMemo(() => ({ authed, signIn, signOut }), [authed, signIn, signOut])
  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext)
  if (!ctx) throw new Error('useAdminAuth must be used within AdminAuthProvider')
  return ctx
}
