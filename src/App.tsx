import { Navigate, Route, Routes } from 'react-router-dom'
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

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { loading, userId } = useTenant()
  if (loading) {
    return <div className="grid min-h-dvh place-items-center text-sm text-muted">Cargando…</div>
  }
  if (!userId) return <Navigate to="/login" replace />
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
        <Route index element={<InvoicesPage />} />
        <Route path="onboarding" element={<OnboardingPage />} />
        <Route path="clientes" element={<CustomersPage />} />
        <Route path="nueva" element={<NewInvoicePage />} />
        <Route path="comprobantes/:id" element={<InvoiceDetailPage />} />
        <Route path="config" element={<ConfigPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
