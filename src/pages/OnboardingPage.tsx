import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { IVA_CONDITIONS } from '../lib/afip/types'
import { useTenant } from '../hooks/useTenant'
import { supabase } from '../lib/supabase'
import { btnPrimary, fieldInput, fieldLabel, panel } from '../lib/ui'

export function OnboardingPage() {
  const navigate = useNavigate()
  const { tenant, userId, refresh } = useTenant()
  const [legalName, setLegalName] = useState('')
  const [cuit, setCuit] = useState('')
  const [ivaCondition, setIvaCondition] = useState('monotributo')
  const [puntoVenta, setPuntoVenta] = useState(1)
  const [address, setAddress] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!userId) return
    setBusy(true)
    setError(null)
    try {
      let tenantId = tenant?.id
      if (!tenantId) {
        const { data, error: tErr } = await supabase
          .from('tenants')
          .insert({ user_id: userId, business_name: legalName.trim() || 'Mi negocio' })
          .select()
          .single()
        if (tErr) throw tErr
        tenantId = data.id
      }

      const cleanCuit = cuit.replace(/\D/g, '')
      const { error: eErr } = await supabase.from('emitters').upsert(
        {
          tenant_id: tenantId,
          cuit: cleanCuit,
          legal_name: legalName.trim(),
          trade_name: tenant?.business_name ?? legalName.trim(),
          iva_condition: ivaCondition,
          address: address.trim() || null,
          punto_venta: Number(puntoVenta) || 1,
        },
        { onConflict: 'tenant_id' },
      )
      if (eErr) throw eErr

      await supabase.from('afip_credentials').upsert(
        { tenant_id: tenantId, use_sdk_sandbox: true },
        { onConflict: 'tenant_id' },
      )

      await refresh()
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
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight">Datos del emisor</h1>
        <p className="mt-1 text-sm text-muted">
          Necesarios para emitir ante ARCA. En homologación podés usar el sandbox de Afip SDK.
        </p>
      </div>

      <form onSubmit={onSubmit} className={panel('space-y-3.5 p-5')}>
        <div>
          <label className={fieldLabel()} htmlFor="legal">
            Razón social
          </label>
          <input id="legal" required className={fieldInput()} value={legalName} onChange={(e) => setLegalName(e.target.value)} />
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
            Punto de venta
          </label>
          <input
            id="pv"
            type="number"
            min={1}
            className={fieldInput()}
            value={puntoVenta}
            onChange={(e) => setPuntoVenta(Number(e.target.value))}
          />
        </div>
        <div>
          <label className={fieldLabel()} htmlFor="addr">
            Domicilio comercial
          </label>
          <input id="addr" className={fieldInput()} value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger">{error}</p>}
        <button type="submit" disabled={busy} className={btnPrimary('min-h-12 w-full')}>
          {busy ? 'Guardando…' : 'Guardar y continuar'}
        </button>
      </form>
    </div>
  )
}
