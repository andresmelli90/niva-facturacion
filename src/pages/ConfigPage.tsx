import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTenant } from '../hooks/useTenant'
import { supabase } from '../lib/supabase'
import { btnGhost, btnPrimary, fieldInput, fieldLabel, panel } from '../lib/ui'

export function ConfigPage() {
  const { tenant, emitter, refresh } = useTenant()
  const [environment, setEnvironment] = useState<'dev' | 'prod'>('dev')
  const [useSandbox, setUseSandbox] = useState(true)
  const [certPem, setCertPem] = useState('')
  const [keyPem, setKeyPem] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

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
  }, [tenant])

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
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Configuración</h1>
        <p className="text-sm text-muted">Emisor fiscal y ambiente ARCA.</p>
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
