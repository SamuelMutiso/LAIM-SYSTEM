import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { restoreSession, logout } from './app/store'
import { setSignedOutHandler } from './api/client'
import { Button, Toasts } from './components/ui'
import { LogoMark } from './components/Brand'
import AppLayout from './layouts/AppLayout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Members from './pages/Members'
import Tithe from './pages/Tithe'
import Offering from './pages/Offering'
import Pledges from './pages/Pledges'
import HomeChurch from './pages/HomeChurch'
import Leadership from './pages/Leadership'
import Inventory from './pages/Inventory'
import Activities from './pages/Activities'
import CalendarPage from './pages/Calendar'
import Forms from './pages/Forms'
import Ceremonies from './pages/Ceremonies'
import PublicForm from './pages/PublicForm'
import Verify from './pages/Verify'
import RecordPrint from './pages/RecordPrint'
import Accounts from './pages/Accounts'
import Audit from './pages/Audit'
import Reports from './pages/Reports'
import ReportPage from './pages/ReportPage'
import Departments, { DepartmentPage } from './pages/Departments'
import { homeFor } from './lib/utils'

const OFFICE = ['bishop', 'pastor', 'secretary']

function Guard({ roles, children }) {
  const user = useSelector((s) => s.auth.user)
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user)} replace />
  return children
}

function Splash() {
  return (
    <div className="grid min-h-screen place-items-center bg-altar-900">
      <div className="flex flex-col items-center gap-4">
        <div className="animate-pulse rounded-3xl bg-white p-4">
          <LogoMark className="h-16 w-20" />
        </div>
        <div className="text-xs font-semibold uppercase tracking-[0.2em] text-altar-200">LAIM Office</div>
      </div>
    </div>
  )
}

function Unreachable({ onRetry }) {
  return (
    <div className="grid min-h-screen place-items-center bg-altar-900 px-6">
      <div className="max-w-sm rounded-3xl bg-white p-8 text-center">
        <LogoMark className="mx-auto h-16 w-20" />
        <h1 className="mt-4 text-xl font-bold text-ink-900">Can’t reach the server</h1>
        <p className="mt-2 text-sm text-ink-500">You are still signed in. Check your internet, then try again.</p>
        <Button className="mt-5 w-full" onClick={onRetry}>
          Try again
        </Button>
      </div>
    </div>
  )
}

export default function App() {
  const dispatch = useDispatch()
  const status = useSelector((s) => s.auth.status)
  useEffect(() => {
    setSignedOutHandler(() => dispatch(logout()))
    dispatch(restoreSession())
  }, [dispatch])

  if (status === 'restoring') return <Splash />
  if (status === 'unreachable') return <Unreachable onRetry={() => dispatch(restoreSession())} />

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/f/:token" element={<PublicForm />} />
        <Route path="/verify/:code" element={<Verify />} />
        <Route
          path="/records/:id/print"
          element={
            <Guard roles={OFFICE}>
              <RecordPrint />
            </Guard>
          }
        />
        <Route
          element={
            <Guard>
              <AppLayout />
            </Guard>
          }
        >
          <Route
            index
            element={
              <Guard roles={OFFICE}>
                <Dashboard />
              </Guard>
            }
          />
          <Route
            path="members"
            element={
              <Guard roles={OFFICE}>
                <Members />
              </Guard>
            }
          />
          <Route
            path="home-church"
            element={
              <Guard roles={[...OFFICE, 'cell_leader']}>
                <HomeChurch />
              </Guard>
            }
          />
          <Route
            path="departments"
            element={
              <Guard roles={OFFICE}>
                <Departments />
              </Guard>
            }
          />
          <Route
            path="departments/:id"
            element={
              <Guard roles={[...OFFICE, 'dept_leader']}>
                <DepartmentPage />
              </Guard>
            }
          />
          <Route
            path="reports"
            element={
              <Guard roles={OFFICE}>
                <Reports />
              </Guard>
            }
          />
          <Route
            path="reports/:kind"
            element={
              <Guard roles={OFFICE}>
                <ReportPage />
              </Guard>
            }
          />
          <Route
            path="leadership"
            element={
              <Guard roles={OFFICE}>
                <Leadership />
              </Guard>
            }
          />
          <Route
            path="tithe"
            element={
              <Guard roles={OFFICE}>
                <Tithe />
              </Guard>
            }
          />
          <Route
            path="offering"
            element={
              <Guard roles={OFFICE}>
                <Offering />
              </Guard>
            }
          />
          <Route
            path="pledges"
            element={
              <Guard roles={OFFICE}>
                <Pledges />
              </Guard>
            }
          />
          <Route path="activities" element={<Activities />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route
            path="inventory"
            element={
              <Guard roles={[...OFFICE, 'instruments']}>
                <Inventory />
              </Guard>
            }
          />
          <Route path="forms" element={<Forms />} />
          <Route
            path="records"
            element={
              <Guard roles={OFFICE}>
                <Ceremonies />
              </Guard>
            }
          />
          <Route
            path="audit"
            element={
              <Guard roles={['bishop', 'admin']}>
                <Audit />
              </Guard>
            }
          />
          <Route
            path="accounts"
            element={
              <Guard roles={['admin']}>
                <Accounts />
              </Guard>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toasts />
    </BrowserRouter>
  )
}
