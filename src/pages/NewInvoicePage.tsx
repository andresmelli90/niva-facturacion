import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { creditNoteCodeFor, formatVoucherNumber, isFacturaVoucher } from '../lib/afip/creditNote'
import {
  allowedVouchersForEmitter,
  computeInvoiceTotals,
  computeItemTotals,
  formatMoney,
  IVA_RATES,
  type IvaConditionId,
  type InvoiceItemInput,
  voucherByCode,
} from '../lib/afip/types'
import { useTenant } from '../hooks/useTenant'
import { supabase } from '../lib/supabase'
import { btnGhost, btnPrimary, fieldInput, fieldLabel, panel } from '../lib/ui'
import type { Database } from '../lib/database.types'

type Customer = Database['public']['Tables']['customers']['Row']
type InvoiceRow = Database['public']['Tables']['invoices']['Row']

export function NewInvoicePage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const fromId = params.get('from')
  const { tenant, emitter } = useTenant()
  const [customers, setCustomers] = useState<Customer[]>([])
  const [customerId, setCustomerId] = useState('')
  const [voucherType, setVoucherType] = useState(11)
  const [relatedId, setRelatedId] = useState('')
  const [authorized, setAuthorized] = useState<InvoiceRow[]>([])
  const [items, setItems] = useState<InvoiceItemInput[]>([
    { description: '', quantity: 1, unitPrice: 0, ivaRateId: 5 },
  ])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fromLabel, setFromLabel] = useState<string | null>(null)

  const vouchers = useMemo(
    () => allowedVouchersForEmitter((emitter?.iva_condition as IvaConditionId) || 'monotributo'),
    [emitter],
  )

  const totals = useMemo(() => computeInvoiceTotals(items), [items])
  const selectedVoucher = vouchers.find((v) => v.code === voucherType)
  const needsRelated = selectedVoucher?.kind === 'nc' || selectedVoucher?.kind === 'nd'

  useEffect(() => {
    if (!tenant) return
    supabase
      .from('customers')
      .select('*')
      .eq('tenant_id', tenant.id)
      .order('name')
      .then(({ data }) => setCustomers(data ?? []))
    supabase
      .from('invoices')
      .select('*')
      .eq('tenant_id', tenant.id)
      .eq('status', 'authorized')
      .order('created_at', { ascending: false })
      .limit(50)
      .then(({ data }) => setAuthorized(data ?? []))
  }, [tenant])

  useEffect(() => {
    if (!fromId || !tenant) return
    supabase
      .from('invoices')
      .select('*, invoice_items(*)')
      .eq('id', fromId)
      .eq('tenant_id', tenant.id)
      .eq('status', 'authorized')
      .single()
      .then(({ data, error: err }) => {
        if (err || !data) return
        if (!isFacturaVoucher(data.voucher_type)) return
        const nc = creditNoteCodeFor(data.voucher_type)
        if (!nc) return
        setVoucherType(nc)
        setRelatedId(data.id)
        if (data.customer_id) setCustomerId(data.customer_id)
        setFromLabel(
          `${voucherByCode(data.voucher_type)?.label ?? 'Factura'} ${formatVoucherNumber(data.punto_venta, data.number)}`,
        )
        const sourceItems = (data.invoice_items as Database['public']['Tables']['invoice_items']['Row'][] | null) ?? []
        if (sourceItems.length) {
          setItems(
            sourceItems
              .slice()
              .sort((a, b) => a.sort_order - b.sort_order)
              .map((it) => ({
                description: it.description,
                quantity: Number(it.quantity),
                unitPrice: Number(it.unit_price),
                ivaRateId: Number(it.iva_rate_id),
              })),
          )
        }
      })
  }, [fromId, tenant])

  useEffect(() => {
    if (!vouchers.some((v) => v.code === voucherType)) {
      setVoucherType(vouchers[0]?.code ?? 11)
    }
  }, [vouchers, voucherType])

  function updateItem(index: number, patch: Partial<InvoiceItemInput>) {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)))
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!tenant || !emitter) return
    if (!customerId) {
      setError('Elegí un cliente')
      return
    }
    if (needsRelated && !relatedId) {
      setError('Elegí el comprobante asociado')
      return
    }
    if (items.some((it) => !it.description.trim())) {
      setError('Completá la descripción de cada ítem')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const { data: draft, error: dErr } = await supabase
        .from('invoices')
        .insert({
          tenant_id: tenant.id,
          customer_id: customerId,
          voucher_type: voucherType,
          punto_venta: emitter.punto_venta,
          status: 'draft',
          net_amount: totals.net,
          iva_amount: totals.iva,
          total_amount: totals.total,
          related_invoice_id: needsRelated && relatedId ? relatedId : null,
        })
        .select()
        .single()
      if (dErr) throw dErr

      const rows = items.map((it, i) => {
        const t = computeItemTotals(it)
        return {
          invoice_id: draft.id,
          description: it.description.trim(),
          quantity: it.quantity,
          unit_price: it.unitPrice,
          iva_rate_id: it.ivaRateId,
          net_amount: t.net,
          iva_amount: t.iva,
          total_amount: t.total,
          sort_order: i,
        }
      })
      const { error: iErr } = await supabase.from('invoice_items').insert(rows)
      if (iErr) throw iErr

      const { data: session } = await supabase.auth.getSession()
      const res = await supabase.functions.invoke('emit-invoice', {
        body: { invoiceId: draft.id },
        headers: session.session ? { Authorization: `Bearer ${session.session.access_token}` } : undefined,
      })
      if (res.error) throw new Error(res.error.message)
      if (res.data?.error) throw new Error(res.data.error)

      navigate(`/app/comprobantes/${draft.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          {fromLabel ? 'Nota de crédito' : 'Nueva factura'}
        </h1>
        <p className="text-sm text-muted">
          {fromLabel
            ? `Asociada a ${fromLabel}. Revisá ítems y emití para obtener CAE.`
            : 'Completá y emití: se solicita CAE al instante.'}
        </p>
      </div>

      <div className={panel('space-y-3.5 p-5')}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={fieldLabel()}>Tipo de comprobante</label>
            <select
              className={fieldInput()}
              value={voucherType}
              onChange={(e) => setVoucherType(Number(e.target.value))}
            >
              {vouchers.map((v) => (
                <option key={v.code} value={v.code}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={fieldLabel()}>Cliente</label>
            <select
              className={fieldInput()}
              required
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
            >
              <option value="">Elegir…</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {needsRelated && (
          <div>
            <label className={fieldLabel()}>Comprobante asociado</label>
            <select className={fieldInput()} value={relatedId} onChange={(e) => setRelatedId(e.target.value)} required>
              <option value="">Elegir factura…</option>
              {authorized
                .filter((inv) => isFacturaVoucher(inv.voucher_type))
                .map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {formatVoucherNumber(inv.punto_venta, inv.number)} · {formatMoney(Number(inv.total_amount))}
                  </option>
                ))}
            </select>
          </div>
        )}
      </div>

      <div className={panel('space-y-3 p-5')}>
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Ítems</h2>
          <button
            type="button"
            className={btnGhost('text-xs')}
            onClick={() =>
              setItems((prev) => [...prev, { description: '', quantity: 1, unitPrice: 0, ivaRateId: 5 }])
            }
          >
            Agregar ítem
          </button>
        </div>
        {items.map((it, index) => (
          <div key={index} className="grid gap-2 rounded-xl border border-line bg-paper/50 p-3 sm:grid-cols-[1.4fr_0.5fr_0.7fr_0.7fr]">
            <input
              className={fieldInput('h-10')}
              placeholder="Descripción"
              value={it.description}
              onChange={(e) => updateItem(index, { description: e.target.value })}
            />
            <input
              type="number"
              min={0}
              step="0.01"
              className={fieldInput('h-10')}
              value={it.quantity}
              onChange={(e) => updateItem(index, { quantity: Number(e.target.value) })}
            />
            <input
              type="number"
              min={0}
              step="0.01"
              className={fieldInput('h-10')}
              value={it.unitPrice}
              onChange={(e) => updateItem(index, { unitPrice: Number(e.target.value) })}
            />
            <select
              className={fieldInput('h-10')}
              value={it.ivaRateId}
              onChange={(e) => updateItem(index, { ivaRateId: Number(e.target.value) })}
            >
              {IVA_RATES.map((r) => (
                <option key={r.id} value={r.id}>
                  IVA {r.label}
                </option>
              ))}
            </select>
          </div>
        ))}
        <div className="border-t border-line pt-3 text-sm">
          <div className="flex justify-between text-muted">
            <span>Neto</span>
            <span className="tabular-nums">{formatMoney(totals.net)}</span>
          </div>
          <div className="flex justify-between text-muted">
            <span>IVA</span>
            <span className="tabular-nums">{formatMoney(totals.iva)}</span>
          </div>
          <div className="mt-1 flex justify-between text-base font-bold">
            <span>Total</span>
            <span className="tabular-nums text-brand">{formatMoney(totals.total)}</span>
          </div>
        </div>
      </div>

      {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}

      <button type="submit" disabled={busy} className={btnPrimary('min-h-12 w-full')}>
        {busy ? 'Emitiendo…' : 'Emitir y obtener CAE'}
      </button>
    </form>
  )
}
