import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { formatMoney, voucherByCode } from '../lib/afip/types'
import { supabase } from '../lib/supabase'
import { btnGhost, panel } from '../lib/ui'
import type { Database } from '../lib/database.types'

type Invoice = Database['public']['Tables']['invoices']['Row'] & {
  customers: Database['public']['Tables']['customers']['Row'] | null
  invoice_items: Database['public']['Tables']['invoice_items']['Row'][]
}

export function InvoiceDetailPage() {
  const { id } = useParams()
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    supabase
      .from('invoices')
      .select('*, customers(*), invoice_items(*)')
      .eq('id', id)
      .single()
      .then(({ data, error: err }) => {
        if (err) setError(err.message)
        else setInvoice(data as Invoice)
      })
  }, [id])

  if (error) return <p className="text-danger">{error}</p>
  if (!invoice) return <p className="text-muted">Cargando…</p>

  const v = voucherByCode(invoice.voucher_type)
  const mock = Boolean((invoice.afip_response as { mock?: boolean } | null)?.mock)

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link to="/app" className="text-sm font-semibold text-brand hover:underline">
        ← Volver
      </Link>

      <div className={panel('space-y-4 p-6')}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-muted">{v?.label}</p>
            <h1 className="font-display text-2xl font-bold">
              {invoice.number
                ? `${String(invoice.punto_venta).padStart(4, '0')}-${String(invoice.number).padStart(8, '0')}`
                : 'Sin número'}
            </h1>
            <p className="mt-1 text-sm text-muted">{invoice.customers?.name}</p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${
              invoice.status === 'authorized' ? 'bg-ok-soft text-ok' : 'bg-paper text-muted'
            }`}
          >
            {invoice.status}
          </span>
        </div>

        {invoice.status === 'authorized' && (
          <div className="rounded-xl border border-brand/20 bg-brand-soft/50 px-4 py-3 text-sm">
            <p>
              <strong>CAE:</strong> {invoice.cae}
              {mock ? ' (sandbox/mock)' : ''}
            </p>
            <p className="text-muted">
              Vto. CAE: {invoice.cae_due ?? '—'} · Emitido:{' '}
              {invoice.issued_at ? new Date(invoice.issued_at).toLocaleString('es-AR') : '—'}
            </p>
          </div>
        )}

        <ul className="divide-y divide-line text-sm">
          {(invoice.invoice_items ?? [])
            .slice()
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((it) => (
              <li key={it.id} className="flex justify-between gap-3 py-2">
                <span>
                  {it.description}{' '}
                  <span className="text-muted">
                    × {it.quantity} · {formatMoney(Number(it.unit_price))}
                  </span>
                </span>
                <span className="tabular-nums font-semibold">{formatMoney(Number(it.total_amount))}</span>
              </li>
            ))}
        </ul>

        <div className="border-t border-line pt-3 text-sm">
          <div className="flex justify-between text-muted">
            <span>Neto</span>
            <span>{formatMoney(Number(invoice.net_amount))}</span>
          </div>
          <div className="flex justify-between text-muted">
            <span>IVA</span>
            <span>{formatMoney(Number(invoice.iva_amount))}</span>
          </div>
          <div className="mt-1 flex justify-between text-lg font-bold">
            <span>Total</span>
            <span className="text-brand">{formatMoney(Number(invoice.total_amount))}</span>
          </div>
        </div>

        {invoice.pdf_url && (
          <a href={invoice.pdf_url} target="_blank" rel="noreferrer" className={btnGhost('w-full')}>
            Abrir PDF
          </a>
        )}
      </div>
    </div>
  )
}
