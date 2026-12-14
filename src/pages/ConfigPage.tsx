import { useCallback, useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Circle, ExternalLink, Loader2 } from 'lucide-react'
import { CsrGenerator } from '../components/CsrGenerator'
import { formatVoucherNumber } from '../lib/afip/creditNote'
import { formatMoney, voucherByCode } from '../lib/afip/types'
import { useTenant } from '../hooks/useTenant'
import { supabase } from '../lib/supabase'
import { btnGhost, btnPrimary, fieldInput, fieldLabel, panel } from '../lib/ui'

type Health = {
  mode?: 'direct' | 'mock'
  hasCert?: boolean
  taCached?: boolean
  mockMode: boolean
  hasResend: boolean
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
  const [certPem, setCertPem] = useState('')
  const [keyPem, setKeyPem] = useState('')
  const [busy, setBusy] = useState(false)
  const [smokeBusy, setSmokeBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [health, setHealth] = useState<Health | null>(null)
  const [healthLoading, setHealthLoading] = useState(true)

  const loadHealth = useCallback(async () => {
    setHealthLoading(true)
    try {
      const { data: session } = await supabase.auth.getSession()
      const res = await supabase.functions.invoke('afip-health', {
        headers: session.session ? { Authorization: `Bearer ${session.session.access_token}` } : undefined,
      })
      if (!res.error && res.data && !res.data.error) {
        setHealth(res.data as Health)
      }
    } finally {
      setHealthLoading(false)
    }
  }, [])

  useEffect(() => {
    if (tenant) setEnvironment(tenant.afip_environment)
  }, [tenant])

  useEffect(() => {
    if (!tenant) {
      setHealthLoading(false)
      return
    }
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
        body: { environment, certPem, keyPem },
        headers: session.session ? { Authorization: `Bearer ${session.session.access_token}` } : undefined,
      })
      if (res.error) throw new Error(res.error.message)
      if (res.data?.error) throw new Error(res.data.error)
      setMsg(res.data?.hint ?? 'Guardado')
      setCertPem('')
      setKeyPem('')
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
        <p className="text-sm text-muted">Emisor fiscal, certificado ARCA y checklist.</p>
      </div>

      <div className={panel('space-y-3 p-5')}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-semibold">Checklist</h2>
            {!healthLoading && (
              <p className="mt-0.5 text-xs text-muted">
                Modo:{' '}
                <span className="font-semibold text-ink">
                  {health?.mode === 'direct' ? 'WSAA/WSFE directo' : 'Mock (falta cert)'}
                </span>
                {health?.taCached ? ' · TA cacheado' : ''}
              </p>
            )}
          </div>
          <a
            href="https://www.arca.gob.ar/ws/documentacion/certificados.asp"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
          >
            Certificados ARCA <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        {healthLoading ? (
          <div className="flex items-center justify-center gap-2.5 py-6 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Cargando checklist…
          </div>
        ) : (
          <>
            <ol className="space-y-2">
              <Step done={Boolean(emitter)}>Emisor fiscal cargado (CUIT, IVA, PV)</Step>
              <Step done={Boolean(health?.hasCert)}>Certificado + clave privada cargados</Step>
              <Step done={tenant?.afip_environment === 'dev' || tenant?.afip_environment === 'prod'}>
                Ambiente {tenant?.afip_environment === 'prod' ? 'producción' : 'homologación'}
              </Step>
              <Step done={Boolean(health?.hasRealCae)}>
                Al menos 1 comprobante con CAE real (no mock)
                {health && !health.hasRealCae && (health.mockAuthorizedCount ?? 0) > 0 && (
                  <span className="mt-1 block text-xs">
                    Hay {health.mockAuthorizedCount} mock. Cargá cert y emití de nuevo.
                  </span>
                )}
              </Step>
              <Step done={Boolean(health?.hasResend)}>Resend configurado (email PDF)</Step>
            </ol>

            {health?.hint && (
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
              disabled={smokeBusy || !emitter || !health?.hasCert}
              className={btnPrimary('w-full')}
              onClick={onSmokeEmit}
            >
              {smokeBusy ? 'Emitiendo prueba…' : 'Emitir factura de prueba (CF)'}
            </button>
            <p className="text-[11px] text-muted">
              Requiere certificado. Emite Factura C/B a Consumidor Final (~$100).
            </p>
          </>
        )}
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
        <h2 className="font-semibold">Certificado ARCA</h2>
        <p className="text-xs text-muted">
          Emisión directa WSAA/WSFE. El certificado de homologación <strong>no</strong> sirve en
          producción (y al revés tampoco).
        </p>
        <div>
          <label className={fieldLabel()}>Ambiente</label>
          <select
            className={fieldInput()}
            value={environment}
            onChange={(e) => setEnvironment(e.target.value as 'dev' | 'prod')}
          >
            <option value="dev">Homologación (pruebas)</option>
            <option value="prod">Producción (facturas reales)</option>
          </select>
        </div>

        <CsrGenerator
          cuit={emitter?.cuit ?? ''}
          organization={emitter?.legal_name || tenant?.business_name || 'Mi negocio'}
          environment={environment}
          onGenerated={(pem) => setKeyPem(pem)}
        />

        {environment === 'prod' && (
          <div className="rounded-xl border border-danger/30 bg-danger-soft/50 px-3 py-2.5 text-xs text-danger space-y-1.5">
            <p className="font-semibold">Pasar a producción</p>
            <ol className="list-decimal space-y-1 pl-4 text-ink">
              <li>Generá CSR + key con el botón de arriba (no uses los de WSASS).</li>
              <li>
                ARCA → <strong>Administración de Certificados Digitales</strong> → alias + CSR →
                descargá el .crt.
              </li>
              <li>
                <strong>Administrador de Relaciones</strong> → WebServices → Facturación Electrónica →
                asociá el alias.
              </li>
              <li>Confirmá PV Web Services del CUIT.</li>
              <li>Pegá el .crt abajo (la key ya quedó generada) y guardá.</li>
              <li>Emití un comprobante de monto bajo y verificá en el portal ARCA.</li>
            </ol>
          </div>
        )}

        {environment === 'dev' && (
          <div className="rounded-xl border border-line bg-paper px-3 py-2.5 text-xs text-muted">
            Homologación: generá el CSR acá → WSASS → autorizá{' '}
            <code className="text-ink">wsfe</code> → pegá el .crt. Más detalle en el{' '}
            <Link to="/app/onboarding" className="font-semibold text-brand hover:underline">
              onboarding
            </Link>
            .
          </div>
        )}

        <div>
          <label className={fieldLabel()}>
            Certificado (.crt / PEM){health?.hasCert ? ' — reemplazar' : ''}
          </label>
          <textarea
            className={fieldInput('h-28 py-2 font-mono text-xs')}
            value={certPem}
            onChange={(e) => setCertPem(e.target.value)}
            placeholder="-----BEGIN CERTIFICATE-----"
            required
          />
        </div>
        <div>
          <label className={fieldLabel()}>
            Clave privada (.key / PEM)
            {keyPem ? ' — generada' : health?.hasCert ? ' — reemplazar' : ''}
          </label>
          <textarea
            className={fieldInput('h-28 py-2 font-mono text-xs')}
            value={keyPem}
            onChange={(e) => setKeyPem(e.target.value)}
            placeholder="Se completa al generar el CSR (o pegala si ya la tenés)"
            required
          />
        </div>
        {msg && <p className="rounded-xl bg-ok-soft px-3 py-2 text-xs text-ok">{msg}</p>}
        {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger">{error}</p>}
        <button type="submit" disabled={busy} className={btnPrimary('w-full')}>
          {busy
            ? 'Guardando…'
            : environment === 'prod'
              ? 'Activar producción'
              : health?.hasCert
                ? 'Actualizar certificado'
                : 'Guardar certificado'}
        </button>
      </form>
    </div>
  )
}
