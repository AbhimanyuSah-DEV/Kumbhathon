import { Routes, Route, Navigate, useLocation } from 'react-router-dom'

// Root + shells
import RoleChooser from './routes/RoleChooser.jsx'
import ReporterLayout from './layouts/ReporterLayout.jsx'
import AdminLayout from './layouts/AdminLayout.jsx'
import AdminLogin from './routes/AdminLogin.jsx'

// Reporter (public/citizen) surfaces — reused existing routes
import ReporterHome from './routes/ReporterHome.jsx'
import ReportLost from './routes/ReportLost.jsx'
import ReportFound from './routes/ReportFound.jsx'
import FoundPublic from './routes/FoundPublic.jsx'
import NearestCentre from './routes/NearestCentre.jsx'
import CaseStatus from './routes/CaseStatus.jsx'
import MapView from './routes/MapView.jsx'

// Admin (command) sections — reuse the existing dashboard pieces
import AdminOverview from './routes/admin/AdminOverview.jsx'
import LiveReports from './routes/admin/LiveReports.jsx'
import MatchQueue from './routes/admin/MatchQueue.jsx'
import LeadsQueue from './routes/admin/LeadsQueue.jsx'
import Escalation from './routes/admin/Escalation.jsx'
import Dispatch from './routes/admin/Dispatch.jsx'
import BoardControl from './routes/admin/BoardControl.jsx'
import Operator from './routes/Operator.jsx'
import Volunteer from './routes/Volunteer.jsx'

// Standalone full-screen surface
import BoardKiosk from './routes/BoardKiosk.jsx'

// Board/Kiosk is chrome-less (read from 10 m) — render it outside the shells.
const BARE_ROUTES = ['/board-kiosk']

export default function App() {
  const { pathname } = useLocation()
  if (BARE_ROUTES.some((r) => pathname.startsWith(r))) {
    return (
      <Routes>
        <Route path="/board-kiosk" element={<BoardKiosk />} />
      </Routes>
    )
  }

  return (
    <Routes>
      {/* Root role chooser */}
      <Route path="/" element={<RoleChooser />} />

      {/* Reporter dashboard (public/citizen-facing) */}
      <Route path="/report" element={<ReporterLayout />}>
        <Route index element={<ReporterHome />} />
        <Route path="lost" element={<ReportLost />} />
        <Route path="found" element={<ReportFound />} />
        <Route path="browse" element={<FoundPublic />} />
        <Route path="nearest" element={<NearestCentre />} />
        <Route path="status" element={<CaseStatus />} />
        <Route path="map-full" element={<MapView />} />
      </Route>

      {/* Admin sign-in (outside the gate) */}
      <Route path="/admin/login" element={<AdminLogin />} />

      {/* Admin / Command dashboard (gated inside AdminLayout) */}
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<AdminOverview />} />
        <Route path="live-reports" element={<LiveReports />} />
        <Route path="match-queue" element={<MatchQueue />} />
        <Route path="leads" element={<LeadsQueue />} />
        <Route path="escalation" element={<Escalation />} />
        <Route path="dispatch" element={<Dispatch />} />
        <Route path="operator" element={<Operator />} />
        <Route path="map" element={<MapView />} />
        <Route path="board" element={<BoardControl />} />
        <Route path="volunteer" element={<Volunteer />} />
      </Route>

      {/* Legacy paths → new homes (keep old links working) */}
      <Route path="/operator" element={<Navigate to="/admin/operator" replace />} />
      <Route path="/dashboard" element={<Navigate to="/admin" replace />} />
      <Route path="/found-public" element={<Navigate to="/report/browse" replace />} />
      <Route path="/map" element={<Navigate to="/report/map-full" replace />} />
      <Route path="/community" element={<Navigate to="/report" replace />} />
      <Route path="/community/report-lost" element={<Navigate to="/report/lost" replace />} />
      <Route path="/community/report-found" element={<Navigate to="/report/found" replace />} />
      <Route path="/volunteer" element={<Navigate to="/admin/volunteer" replace />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
