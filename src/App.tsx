import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { useTenant } from './hooks/useTenant'
import { ConfigPage } from './pages/ConfigPage'
import { CustomersPage } from './pages/CustomersPage'
import { InvoiceDetailPage } from './pages/InvoiceDetailPage'
import { InvoicesPage } from './pages/InvoicesPage'
import { LandingPage } from './pages/LandingPage'
import { LoginPage } from './pages/LoginPage'
import { NewInvoicePage } from './pages/NewInvoicePage'
import { OnboardingPage } from './pages/OnboardingPage'

function FullScreenLoader() {
  return (
    <div className="grid min-h-dvh place-items-center bg-paper text-sm text-muted">
      Cargando…
    </div>
  )
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { loading, userId } = useTenant()
  if (loading) return <FullScreenLoader />
  if (!userId) return <Navigate to="/login" replace />
  return children
}

/** Evita pintar Comprobantes/Clientes un frame antes del onboarding fiscal. */
function RequireEmitter({ children }: { children: React.ReactNode }) {
  const { loading, needsOnboarding } = useTenant()
  const location = useLocation()
  if (loading) return <FullScreenLoader />
  if (needsOnboarding && location.pathname !== '/app/onboarding') {
    return <Navigate to="/app/onboarding" replace />
  }
  return children
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/app"
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route
          index
          element={
            <RequireEmitter>
              <InvoicesPage />
            </RequireEmitter>
          }
        />
        <Route path="onboarding" element={<OnboardingPage />} />
        <Route
          path="clientes"
          element={
            <RequireEmitter>
              <CustomersPage />
            </RequireEmitter>
          }
        />
        <Route
          path="nueva"
          element={
            <RequireEmitter>
              <NewInvoicePage />
            </RequireEmitter>
          }
        />
        <Route
          path="comprobantes/:id"
          element={
            <RequireEmitter>
              <InvoiceDetailPage />
            </RequireEmitter>
          }
        />
        <Route
          path="config"
          element={
            <RequireEmitter>
              <ConfigPage />
            </RequireEmitter>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
