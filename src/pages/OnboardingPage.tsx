import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CsrGenerator } from '../components/CsrGenerator'
import { IVA_CONDITIONS } from '../lib/afip/types'
import { useTenant } from '../hooks/useTenant'
import { ensureOwnedTenant } from '../lib/tenantBootstrap'
import { supabase } from '../lib/supabase'
import { btnGhost, btnPrimary, fieldInput, fieldLabel, panel } from '../lib/ui'

type Step = 'emitter' | 'cert'

export function OnboardingPage() {
  const navigate = useNavigate()
  const { tenant, emitter, userId, refresh } = useTenant()
  // Si ya hay emisor, arrancar en certificado (evita perder el paso tras refresh).
  const [step, setStep] = useState<Step>(() => (emitter ? 'cert' : 'emitter'))

  const [legalName, setLegalName] = useState('')
  const [cuit, setCuit] = useState('')
  const [ivaCondition, setIvaCondition] = useState('monotributo')
  const [puntoVenta, setPuntoVenta] = useState(1)
  const [address, setAddress] = useState('')

  const [environment, setEnvironment] = useState<'dev' | 'prod'>('dev')
  const [certPem, setCertPem] = useState('')
  const [keyPem, setKeyPem] = useState('')

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  useEffect(() => {
    if (emitter) {
      setLegalName(emitter.legal_name)
      setCuit(emitter.cuit)
      setIvaCondition(emitter.iva_condition)
      setPuntoVenta(emitter.punto_venta)
      setAddress(emitter.address ?? '')
      setStep((s) => (s === 'emitter' ? 'cert' : s))
    }
    if (tenant?.afip_environment) setEnvironment(tenant.afip_environment)
  }, [emitter, tenant])

  async function onSaveEmitter(e: FormEvent) {
    e.preventDefault()
    if (!userId) return
    setBusy(true)
    setError(null)
    try {
      const owned =
        tenant ??
        (await ensureOwnedTenant(userId, legalName.trim() || 'Mi negocio'))
      const tenantId = owned.id

      const cleanCuit = cuit.replace(/\D/g, '')
      const { error: eErr } = await supabase.from('emitters').upsert(
        {
          tenant_id: tenantId,
          cuit: cleanCuit,
          legal_name: legalName.trim(),
          trade_name: owned.business_name ?? legalName.trim(),
          iva_condition: ivaCondition,
          address: address.trim() || null,
          punto_venta: Number(puntoVenta) || 1,
        },
        { onConflict: 'tenant_id' },
      )
      if (eErr) throw eErr

      await supabase.from('afip_credentials').upsert(
        { tenant_id: tenantId, use_sdk_sandbox: false },
        { onConflict: 'tenant_id' },
      )

      setStep('cert')
      setInfo('Emisor guardado. Ahora cargá el certificado ARCA.')
      // quiet: no poner loading global (desmontaría este wizard y perdería el paso)
      await refresh({ quiet: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  async function onSaveCert(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      const { data: session } = await supabase.auth.getSession()
      const res = await supabase.functions.invoke('afip-auth-setup', {
        body: { environment, certPem, keyPem },
        headers: session.session ? { Authorization: `Bearer ${session.session.access_token}` } : undefined,
      })
      if (res.error) throw new Error(res.error.message)
      if (res.data?.error) throw new Error(res.data.error)
      await refresh({ quiet: true })
      navigate('/app')
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">Onboarding</p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight">
          {step === 'emitter' ? 'Datos del emisor' : 'Certificado ARCA'}
        </h1>
        <p className="mt-1 text-sm text-muted">
          Paso {step === 'emitter' ? '1' : '2'} de 2
          {tenant?.business_name ? ` · ${tenant.business_name}` : ''}
        </p>
        <div className="mt-3 flex gap-2">
          <div className={`h-1.5 flex-1 rounded-full ${step === 'emitter' || step === 'cert' ? 'bg-brand' : 'bg-line'}`} />
          <div className={`h-1.5 flex-1 rounded-full ${step === 'cert' ? 'bg-brand' : 'bg-line'}`} />
        </div>
      </div>

      {step === 'emitter' && (
        <form onSubmit={onSaveEmitter} className={panel('space-y-3.5 p-5')}>
          <div>
            <label className={fieldLabel()} htmlFor="legal">
              Razón social
            </label>
            <input
              id="legal"
              required
              className={fieldInput()}
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
            />
          </div>
          <div>
            <label className={fieldLabel()} htmlFor="cuit">
              CUIT
            </label>
            <input
              id="cuit"
              required
              className={fieldInput()}
              value={cuit}
              onChange={(e) => setCuit(e.target.value)}
              placeholder="20-12345678-9"
            />
          </div>
          <div>
            <label className={fieldLabel()} htmlFor="iva">
              Condición frente al IVA
            </label>
            <select
              id="iva"
              className={fieldInput()}
              value={ivaCondition}
              onChange={(e) => setIvaCondition(e.target.value)}
            >
              {IVA_CONDITIONS.filter((c) => c.id !== 'cf').map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={fieldLabel()} htmlFor="pv">
              Punto de venta (Web Services)
            </label>
            <input
              id="pv"
              type="number"
              min={1}
              className={fieldInput()}
              value={puntoVenta}
              onChange={(e) => setPuntoVenta(Number(e.target.value))}
            />
            <p className="mt-1 text-[11px] text-muted">Debe ser el PV de tipo Web Services en ARCA.</p>
          </div>
          <div>
            <label className={fieldLabel()} htmlFor="addr">
              Domicilio comercial
            </label>
            <input id="addr" className={fieldInput()} value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger">{error}</p>}
          <button type="submit" disabled={busy} className={btnPrimary('min-h-12 w-full')}>
            {busy ? 'Guardando…' : 'Continuar al certificado'}
          </button>
        </form>
      )}

      {step === 'cert' && (
        <form onSubmit={onSaveCert} className={panel('space-y-3.5 p-5')}>
          {info && <p className="rounded-xl bg-ok-soft px-3 py-2 text-xs text-ok">{info}</p>}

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
            <p className="mt-1 text-[11px] text-muted">
              {environment === 'dev'
                ? 'Usá certificado de WSASS (testing). Los CAE no tienen validez fiscal.'
                : 'Usá certificado de Administración de Certificados Digitales. El de homologación no sirve.'}
            </p>
          </div>

          <CsrGenerator
            cuit={cuit}
            organization={legalName || tenant?.business_name || 'Mi negocio'}
            environment={environment}
            onGenerated={(pem) => setKeyPem(pem)}
          />

          <div className="rounded-xl border border-line bg-paper px-3 py-2.5 text-xs text-muted space-y-2">
            <p className="font-semibold text-ink">Después, en ARCA (una sola vez)</p>
            {environment === 'dev' ? (
              <ol className="list-decimal space-y-1 pl-4">
                <li>WSASS → Nuevo certificado → mismo alias → pegá/subí el CSR descargado.</li>
                <li>Autorizá el servicio <code className="text-ink">wsfe</code> para tu CUIT.</li>
                <li>Certificados → Ver → copiá el contenido del .crt y pegalo abajo.</li>
              </ol>
            ) : (
              <ol className="list-decimal space-y-1 pl-4">
                <li>Administración de Certificados Digitales → alias + CSR (nuevo, no el de homo).</li>
                <li>Administrador de Relaciones → Facturación Electrónica → asociá el alias.</li>
                <li>Copiá el .crt de producción y pegalo abajo.</li>
              </ol>
            )}
            <a
              className="inline-block font-semibold text-brand hover:underline"
              href="https://www.arca.gob.ar/ws/documentacion/certificados.asp"
              target="_blank"
              rel="noreferrer"
            >
              Docs oficiales ARCA
            </a>
          </div>

          <div>
            <label className={fieldLabel()}>Certificado (.crt / PEM)</label>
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
              {keyPem ? ' — generada' : ''}
            </label>
            <textarea
              className={fieldInput('h-28 py-2 font-mono text-xs')}
              value={keyPem}
              onChange={(e) => setKeyPem(e.target.value)}
              placeholder="Se completa al generar el CSR (o pegala si ya la tenés)"
              required
            />
          </div>

          {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger">{error}</p>}
          <button type="submit" disabled={busy} className={btnPrimary('min-h-12 w-full')}>
            {busy ? 'Guardando…' : 'Guardar certificado y entrar'}
          </button>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnGhost()} onClick={() => setStep('emitter')}>
              Volver
            </button>
            <button
              type="button"
              className={btnGhost()}
              onClick={() => {
                void refresh().then(() => navigate('/app/config'))
              }}
            >
              Cargar cert después (ir a Config)
            </button>
          </div>
          <p className="text-[11px] text-muted">
            Sin certificado las emisiones quedan en mock. Podés completarlo en{' '}
            <Link to="/app/config" className="text-brand underline">
              Config
            </Link>
            .
          </p>
        </form>
      )}
    </div>
  )
}
