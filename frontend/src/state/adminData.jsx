import { createContext, useContext, useCallback } from 'react'
import { useApi } from '../api/useApi.js'
import { api } from '../api/client.js'
import { RECORDS } from '../fixtures/data.js'
import { vulnerabilityScore } from '../components/EscalationFlag.jsx'

// Shared admin data so the command sub-routes don't each refetch. Pulls the live API
// (with mock fallback) for stats, leads, assignments, volunteers, notifications,
// found. Records for the data-table use the fixtures sample (the contract has no
// "list all cases" endpoint; /found + the dashboard counters drive the real views).
const AdminDataContext = createContext(null)

export function AdminDataProvider({ children }) {
  const stats = useApi(useCallback(() => api.dashboardStats(), []), [])
  const leads = useApi(useCallback(() => api.leads(), []), [])
  const assignments = useApi(useCallback(() => api.assignments(), []), [])
  const volunteers = useApi(useCallback(() => api.volunteers(), []), [])
  const notifications = useApi(useCallback(() => api.notifications(), []), [])
  const found = useApi(useCallback(() => api.found(), []), [])

  const records = RECORDS
  const matchQueue = records.filter((r) => ['matched', 'potential_match'].includes(r.status))
  const escalationQueue = [...records]
    .map((r) => ({ ...r, _v: vulnerabilityScore(r) }))
    .filter((r) => r._v >= 2)
    .sort((a, b) => b._v - a._v)
  const communityFeed = records
    .filter((r) => ['reported', 'potential_match', 'volunteer_dispatched'].includes(r.status))

  const value = {
    stats: stats.data,
    leads: leads.data?.items || [],
    setLeads: leads.setData,
    assignments: assignments.data?.items || [],
    setAssignments: assignments.setData,
    volunteers: volunteers.data?.items || [],
    notifications: notifications.data?.items || [],
    found: found.data?.items || [],
    records,
    matchQueue,
    escalationQueue,
    communityFeed,
  }
  return <AdminDataContext.Provider value={value}>{children}</AdminDataContext.Provider>
}

export function useAdminData() {
  const ctx = useContext(AdminDataContext)
  if (!ctx) throw new Error('useAdminData must be used within AdminDataProvider')
  return ctx
}
