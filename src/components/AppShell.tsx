import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { FileText, LogOut, Plus, Settings, Users } from 'lucide-react'
import { APP_NAME } from '../lib/brand'
import { supabase } from '../lib/supabase'
import { PoweredByNiva } from './PoweredByNiva'
import { useTenant } from '../hooks/useTenant'
import { btnPrimary } from '../lib/ui'

const navCls = ({ isActive }: { isActive: boolean }) =>
  `rounded-full px-3.5 py-2 text-sm font-semibold transition ${
    isActive ? 'bg-cream text-ink' : 'text-cream/80 hover:bg-white/5'
  }`

export function AppShell() {
  const navigate = useNavigate()
  const { tenant, emitter, loading } = useTenant()

  async function logout() {
    await supabase.auth.signOut()
    navigate('/login')
  }

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center bg-paper text-muted text-sm">
        Cargando…
      </div>
    )
  }

  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-ink text-cream shadow-panel">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-[34px] w-[34px] items-center justify-center rounded-[9px] bg-brand text-sm font-bold text-white">
              {(tenant?.business_name || 'N').trim().charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-cream">{tenant?.business_name || APP_NAME}</p>
              <p className="truncate text-[11px] text-cream/65">
                {emitter ? `CUIT ${emitter.cuit} · PV ${String(emitter.punto_venta).padStart(4, '0')}` : 'Configurá tu emisor'}
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1 rounded-full bg-black/20 p-1">
            <NavLink to="/app" end className={navCls}>
              Comprobantes
            </NavLink>
            <NavLink to="/app/clientes" className={navCls}>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" /> Clientes
              </span>
            </NavLink>
            <NavLink to="/app/config" className={navCls}>
              <span className="inline-flex items-center gap-1.5">
                <Settings className="h-3.5 w-3.5" /> Config
              </span>
            </NavLink>
          </nav>

          <div className="flex items-center gap-2">
            <Link to="/app/nueva" className={btnPrimary('min-h-10')}>
              <Plus className="h-4 w-4" />
              Nueva factura
            </Link>
            <button
              type="button"
              onClick={logout}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-cream/15 bg-white/5 text-cream/80 hover:bg-white/10"
              title="Salir"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        <Outlet />
      </main>

      <footer className="border-t border-line/70">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6">
          <PoweredByNiva variant="bar" className="px-0" />
          <p className="flex items-center gap-1.5 text-[11px] text-muted">
            <FileText className="h-3.5 w-3.5" /> {APP_NAME}
          </p>
        </div>
      </footer>
    </div>
  )
}
