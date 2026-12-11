import { useCallback, useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Circle, ExternalLink } from 'lucide-react'
import { formatVoucherNumber } from '../lib/afip/creditNote'
import { formatMoney, voucherByCode } from '../lib/afip/types'
import { useTenant } from '../hooks/useTenant'
import { supabase } from '../lib/supabase'
import { btnGhost, btnPrimary, fieldInput, fieldLabel, panel } from '../lib/ui'

type Health = {
  sdkConfigured: boolean
  mockMode: boolean
  hasResend: boolean
  useSdkSandbox: boolean
  authorizedCount: number
  realAuthorizedCount?: number
  mockAuthorizedCount?: number
  hasRealCae?: boolean
  hint: string
  lastAuthorized: {
    id: string
    cae: string | null
    voucherType: number
    number: number | null
    puntoVenta: number
    issuedAt: string | null
    total: number
    mock: boolean
  } | null
}

function Step({ done, children }: { done: boolean; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5 text-sm">
      {done ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok" />
      ) : (
        <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
      )}
      <span className={done ? 'text-ink' : 'text-muted'}>{children}</span>
    </li>
  )
}

export function ConfigPage() {
  const { tenant, emitter, refresh } = useTenant()
  const [environment, setEnvironment] = useState<'dev' | 'prod'>('dev')
  const [useSandbox, setUseSandbox] = useState(true)
  const [certPem, setCertPem] = useState('')
  const [keyPem, setKeyPem] = useState('')
  const [busy, setBusy] = useState(false)
  const [smokeBusy, setSmokeBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [health, setHealth] = useState<Health | null>(null)

  const loadHealth = useCallback(async () => {
    const { data: session } = await supabase.auth.getSession()
    const res = await supabase.functions.invoke('afip-health', {
      headers: session.session ? { Authorization: `Bearer ${session.session.access_token}` } : undefined,
    })
    if (!res.error && res.data && !res.data.error) {
      setHealth(res.data as Health)
    }
  }, [])

  useEffect(() => {
    if (tenant) setEnvironment(tenant.afip_environment)
  }, [tenant])

  useEffect(() => {
    if (!tenant) return
    supabase
      .from('afip_credentials')
      .select('use_sdk_sandbox')
      .eq('tenant_id', tenant.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setUseSandbox(data.use_sdk_sandbox)
      })
    void loadHealth()
  }, [tenant, loadHealth])

  async function onSaveAfip(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    setError(null)
    try {
      const { data: session } = await supabase.auth.getSession()
      const res = await supabase.functions.invoke('afip-auth-setup', {
        body: {
          environment,
          useSdkSandbox: useSandbox,
          certPem: useSandbox ? null : certPem,
          keyPem: useSandbox ? null : keyPem,
        },
        headers: session.session ? { Authorization: `Bearer ${session.session.access_token}` } : undefined,
      })
      if (res.error) throw new Error(res.error.message)
      if (res.data?.error) throw new Error(res.data.error)
      setMsg(res.data?.hint ?? 'Guardado')
      await refresh()
      await loadHealth()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  async function onSmokeEmit() {
    setSmokeBusy(true)
    setMsg(null)
    setError(null)
    try {
      const { data: session } = await supabase.auth.getSession()
      const res = await supabase.functions.invoke('smoke-emit', {
        headers: session.session ? { Authorization: `Bearer ${session.session.access_token}` } : undefined,
      })
      if (res.error) throw new Error(res.error.message)
      if (res.data?.error) throw new Error(res.data.error)
      setMsg(res.data?.message ?? 'Prueba emitida')
      await loadHealth()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSmokeBusy(false)
    }
  }

  const last = health?.lastAuthorized
  const lastLabel = last
    ? `${voucherByCode(last.voucherType)?.label ?? last.voucherType} ${formatVoucherNumber(last.puntoVenta, last.number)}`
    : null

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Configuración</h1>
        <p className="text-sm text-muted">Emisor fiscal, ARCA y checklist de homologación.</p>
      </div>

      <div className={panel('space-y-3 p-5')}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h2 className="font-semibold">Checklist homologación</h2>
          <a
            href="https://app.afipsdk.com"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
          >
            Abrir Afip SDK <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        <ol className="space-y-2">
          <Step done={Boolean(emitter)}>Emisor fiscal cargado (CUIT, IVA, PV)</Step>
          <Step done={Boolean(tenant?.afip_environment === 'dev' && (health?.useSdkSandbox ?? useSandbox))}>
            Ambiente homologación + sandbox Afip SDK
          </Step>
          <Step done={Boolean(health?.sdkConfigured)}>
            Secret <code className="text-xs">AFIP_SDK_ACCESS_TOKEN</code> en Supabase
            {!health?.sdkConfigured && (
              <span className="mt-1 block text-xs">
                En{' '}
                <a className="text-brand underline" href="https://app.afipsdk.com" target="_blank" rel="noreferrer">
                  app.afipsdk.com
                </a>
                : proyecto <strong>Afip SDK</strong> (web services) → Access tokens → copiá el token y corré:
                <pre className="mt-1 overflow-x-auto rounded-lg bg-ink px-2 py-1.5 text-[11px] text-cream">
                  npx supabase secrets set AFIP_SDK_ACCESS_TOKEN=&quot;tu_token&quot;
                </pre>
              </span>
            )}
          </Step>
          <Step done={Boolean(health?.hasRealCae)}>
            Al menos 1 comprobante con CAE real (no mock)
            {health && !health.hasRealCae && (health.mockAuthorizedCount ?? 0) > 0 && (
              <span className="mt-1 block text-xs">
                Hay {health.mockAuthorizedCount} autorizado(s) en modo mock. Con el token ya cargado, emití de
                nuevo con el botón de abajo.
              </span>
            )}
          </Step>
          <Step done={Boolean(health?.hasResend)}>Resend configurado (email PDF)</Step>
        </ol>

        {health?.hint && (!health.hasRealCae || health.mockMode) && (
          <p
            className={`rounded-xl px-3 py-2 text-xs ${
              health.mockMode ? 'bg-danger-soft/60 text-danger' : 'bg-paper text-muted'
            }`}
          >
            {health.hint}
          </p>
        )}
        {last && (
          <p className="text-xs text-muted">
            Último autorizado:{' '}
            <Link to={`/app/comprobantes/${last.id}`} className="font-semibold text-brand hover:underline">
              {lastLabel}
            </Link>{' '}
            · CAE {last.cae}
            {last.mock ? ' (mock)' : ''} · {formatMoney(Number(last.total))}
          </p>
        )}

        <button
          type="button"
          disabled={smokeBusy || !emitter}
          className={btnPrimary('w-full')}
          onClick={onSmokeEmit}
        >
          {smokeBusy ? 'Emitiendo prueba…' : 'Emitir factura de prueba (CF)'}
        </button>
        <p className="text-[11px] text-muted">
          Crea/usa cliente Consumidor Final y emite Factura C (o B si sos RI) por $100 + IVA si aplica.
        </p>
      </div>

      <div className={panel('space-y-2 p-5')}>
        <h2 className="font-semibold">Emisor</h2>
        {emitter ? (
          <dl className="grid gap-1 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Razón social</dt>
              <dd className="font-medium">{emitter.legal_name}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">CUIT</dt>
              <dd className="font-medium tabular-nums">{emitter.cuit}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">IVA</dt>
              <dd className="font-medium">{emitter.iva_condition}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Punto de venta</dt>
              <dd className="font-medium">{String(emitter.punto_venta).padStart(4, '0')}</dd>
            </div>
          </dl>
        ) : (
          <p className="text-sm text-muted">Sin emisor configurado.</p>
        )}
        <Link to="/app/onboarding" className={btnGhost('mt-2')}>
          Editar emisor
        </Link>
      </div>

      <form onSubmit={onSaveAfip} className={panel('space-y-3.5 p-5')}>
        <h2 className="font-semibold">ARCA / Afip SDK</h2>
        <div>
          <label className={fieldLabel()}>Ambiente</label>
          <select
            className={fieldInput()}
            value={environment}
            onChange={(e) => setEnvironment(e.target.value as 'dev' | 'prod')}
          >
            <option value="dev">Homologación (dev)</option>
            <option value="prod">Producción</option>
          </select>
        </div>
        <label className="flex items-start gap-2.5 rounded-xl border border-line bg-paper px-3 py-2.5 text-sm">
          <input
            type="checkbox"
            className="mt-1"
            checked={useSandbox}
            onChange={(e) => setUseSandbox(e.target.checked)}
          />
          <span>
            Usar sandbox Afip SDK
            <span className="mt-0.5 block text-xs text-muted">
              Homologación con CUIT de prueba 20-40937847-2. Desmarcá para subir certificado propio.
            </span>
          </span>
        </label>
        {!useSandbox && (
          <>
            <div>
              <label className={fieldLabel()}>Certificado (.crt / PEM)</label>
              <textarea
                className={fieldInput('h-28 py-2 font-mono text-xs')}
                value={certPem}
                onChange={(e) => setCertPem(e.target.value)}
                placeholder="-----BEGIN CERTIFICATE-----"
              />
            </div>
            <div>
              <label className={fieldLabel()}>Clave privada (.key / PEM)</label>
              <textarea
                className={fieldInput('h-28 py-2 font-mono text-xs')}
                value={keyPem}
                onChange={(e) => setKeyPem(e.target.value)}
                placeholder="-----BEGIN PRIVATE KEY-----"
              />
            </div>
          </>
        )}
        {msg && <p className="rounded-xl bg-ok-soft px-3 py-2 text-xs text-ok">{msg}</p>}
        {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger">{error}</p>}
        <button type="submit" disabled={busy} className={btnPrimary('w-full')}>
          {busy ? 'Guardando…' : 'Guardar configuración AFIP'}
        </button>
      </form>
    </div>
  )
}
