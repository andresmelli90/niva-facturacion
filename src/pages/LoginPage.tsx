import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { APP_NAME, APP_TAGLINE } from '../lib/brand'
import { useTenant } from '../hooks/useTenant'
import { ensureOwnedTenant } from '../lib/tenantBootstrap'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { btnGhost, btnPrimary, fieldInput, fieldLabel, panel } from '../lib/ui'
import { PoweredByNiva } from '../components/PoweredByNiva'

export function LoginPage() {
  const navigate = useNavigate()
  const { loading, userId, refresh } = useTenant()
  const [params] = useSearchParams()
  const [mode, setMode] = useState<'login' | 'register'>(
    params.get('mode') === 'register' ? 'register' : 'login',
  )
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center bg-paper text-sm text-muted">Cargando…</div>
    )
  }
  if (userId) return <Navigate to="/app" replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      if (!isSupabaseConfigured()) {
        throw new Error('Configurá VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env.local')
      }
      if (mode === 'login') {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password })
        if (err) throw err
        await refresh()
        navigate('/app')
        return
      }
      const { data, error: err } = await supabase.auth.signUp({ email, password })
      if (err) throw err
      if (data.user) {
        await ensureOwnedTenant(data.user.id, businessName.trim() || 'Mi negocio')
        await refresh()
        navigate('/app/onboarding')
        return
      }
      setInfo('Revisá tu email para confirmar la cuenta.')
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-paper p-4">
      <div className={panel('w-full max-w-md space-y-5 p-6')}>
        <div>
          <p className="font-display text-2xl font-bold tracking-tight text-brand sm:text-3xl">
            {APP_NAME}
          </p>
          <p className="mt-1 text-xs text-muted">{APP_TAGLINE}</p>
          <h1 className="mt-4 text-xl font-semibold">
            {mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
          </h1>
          <p className="mt-1 text-xs text-muted">
            Misma cuenta Niva que Turnos: un comercio compartido en la suite.
          </p>
        </div>

        <div className="grid grid-cols-2 rounded-xl border border-line bg-paper p-1 text-xs font-medium">
          <button
            type="button"
            className={`min-h-11 rounded-lg ${mode === 'login' ? 'bg-brand font-semibold text-white' : 'text-muted'}`}
            onClick={() => setMode('login')}
          >
            Ingresar
          </button>
          <button
            type="button"
            className={`min-h-11 rounded-lg ${mode === 'register' ? 'bg-brand font-semibold text-white' : 'text-muted'}`}
            onClick={() => setMode('register')}
          >
            Registrarse
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div>
              <label className={fieldLabel()} htmlFor="biz">
                Nombre del negocio
              </label>
              <input
                id="biz"
                className={fieldInput()}
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Ej. Mi local"
              />
            </div>
          )}
          <div>
            <label className={fieldLabel()} htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              className={fieldInput()}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className={fieldLabel()} htmlFor="pass">
              Contraseña
            </label>
            <input
              id="pass"
              type="password"
              required
              minLength={6}
              className={fieldInput()}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && (
            <p className="rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger">{error}</p>
          )}
          {info && <p className="rounded-xl bg-ok-soft px-3 py-2 text-xs text-ok">{info}</p>}
          <button type="submit" disabled={busy} className={btnPrimary('min-h-12 w-full')}>
            {busy ? 'Procesando…' : mode === 'login' ? 'Entrar' : 'Crear cuenta'}
          </button>
        </form>

        <Link to="/" className={btnGhost('w-full')}>
          Volver
        </Link>
      </div>
      <PoweredByNiva />
    </div>
  )
}
