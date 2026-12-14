import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { creditNoteCodeFor, formatVoucherNumber, isFacturaVoucher } from '../lib/afip/creditNote'
import { formatMoney, voucherByCode } from '../lib/afip/types'
import { useTenant } from '../hooks/useTenant'
import { downloadInvoicePdf, invoicePdfBase64, type InvoicePdfPayload } from '../lib/invoicePdf'
import { supabase } from '../lib/supabase'
import { btnGhost, btnPrimary, fieldInput, fieldLabel, panel } from '../lib/ui'
import type { Database } from '../lib/database.types'

type Invoice = Database['public']['Tables']['invoices']['Row'] & {
  customers: Database['public']['Tables']['customers']['Row'] | null
  invoice_items: Database['public']['Tables']['invoice_items']['Row'][]
}

export function InvoiceDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { emitter } = useTenant()
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [emailTo, setEmailTo] = useState('')
  const [busyPdf, setBusyPdf] = useState(false)
  const [busyMail, setBusyMail] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [mailError, setMailError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    supabase
      .from('invoices')
      .select('*, customers(*), invoice_items(*)')
      .eq('id', id)
      .single()
      .then(({ data, error: err }) => {
        if (err) setError(err.message)
        else {
          const inv = data as Invoice
          setInvoice(inv)
          setEmailTo(inv.customers?.email ?? '')
        }
      })
  }, [id])

  const pdfPayload = useMemo((): InvoicePdfPayload | null => {
    if (!invoice || !emitter) return null
    const mock = Boolean((invoice.afip_response as { mock?: boolean } | null)?.mock)
    return {
      voucherType: invoice.voucher_type,
      puntoVenta: invoice.punto_venta,
      number: invoice.number,
      status: invoice.status,
      cae: invoice.cae,
      caeDue: invoice.cae_due,
      issuedAt: invoice.issued_at,
      netAmount: Number(invoice.net_amount),
      ivaAmount: Number(invoice.iva_amount),
      totalAmount: Number(invoice.total_amount),
      notes: invoice.notes,
      qrData: invoice.qr_data,
      mock,
      emitter: {
        legalName: emitter.legal_name,
        cuit: emitter.cuit,
        ivaCondition: emitter.iva_condition,
        address: emitter.address,
        puntoVenta: emitter.punto_venta,
      },
      customer: invoice.customers
        ? {
            name: invoice.customers.name,
            docType: invoice.customers.doc_type,
            docNumber: invoice.customers.doc_number,
            ivaCondition: invoice.customers.iva_condition,
            email: invoice.customers.email,
            address: invoice.customers.address,
          }
        : null,
      items: (invoice.invoice_items ?? [])
        .slice()
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((it) => ({
          description: it.description,
          quantity: Number(it.quantity),
          unitPrice: Number(it.unit_price),
          totalAmount: Number(it.total_amount),
        })),
    }
  }, [invoice, emitter])

  async function onDownloadPdf() {
    if (!pdfPayload) return
    setBusyPdf(true)
    setMsg(null)
    try {
      // Prefer AFIP SDK PDF if stored as data URL
      if (invoice?.pdf_url?.startsWith('data:application/pdf')) {
        const a = document.createElement('a')
        a.href = invoice.pdf_url
        a.download = `comprobante-${formatVoucherNumber(invoice.punto_venta, invoice.number)}.pdf`
        a.click()
      } else {
        await downloadInvoicePdf(pdfPayload)
      }
      setMsg('PDF descargado')
    } finally {
      setBusyPdf(false)
    }
  }

  async function onSendEmail() {
    if (!invoice || !pdfPayload) return
    setBusyMail(true)
    setMailError(null)
    setMsg(null)
    try {
      const { data: session } = await supabase.auth.getSession()
      const pdfBase64 = await invoicePdfBase64(pdfPayload)
      const res = await supabase.functions.invoke('send-invoice-email', {
        body: {
          invoiceId: invoice.id,
          toEmail: emailTo.trim(),
          pdfBase64,
        },
        headers: session.session ? { Authorization: `Bearer ${session.session.access_token}` } : undefined,
      })
      if (res.error) throw new Error(res.error.message)
      if (res.data?.error) {
        const detail = res.data.detail ? ` (${JSON.stringify(res.data.detail)})` : ''
        throw new Error(`${res.data.error}${detail}`)
      }
      setMsg(`Enviado a ${emailTo.trim()}`)
    } catch (err) {
      setMailError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusyMail(false)
    }
  }

  if (error) return <p className="text-danger">{error}</p>
  if (!invoice) return <p className="text-muted">Cargando…</p>

  const v = voucherByCode(invoice.voucher_type)
  const mock = Boolean((invoice.afip_response as { mock?: boolean } | null)?.mock)
  const canCredit =
    invoice.status === 'authorized' && isFacturaVoucher(invoice.voucher_type) && creditNoteCodeFor(invoice.voucher_type)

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
              {formatVoucherNumber(invoice.punto_venta, invoice.number)}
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

        {invoice.status === 'authorized' && (
          <div className="space-y-3 border-t border-line pt-4">
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busyPdf || !emitter} className={btnPrimary('flex-1')} onClick={onDownloadPdf}>
                {busyPdf ? 'Generando…' : 'Descargar PDF'}
              </button>
              {canCredit && (
                <button
                  type="button"
                  className={btnGhost('flex-1')}
                  onClick={() => navigate(`/app/nueva?from=${invoice.id}`)}
                >
                  Emitir nota de crédito
                </button>
              )}
            </div>

            <div className={panel('space-y-2 border-dashed p-4 shadow-none')}>
              <label className={fieldLabel()} htmlFor="mail">
                Enviar por email
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="mail"
                  type="email"
                  className={fieldInput('sm:flex-1')}
                  placeholder="cliente@email.com"
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                />
                <button
                  type="button"
                  disabled={busyMail || !emailTo.trim() || !emitter}
                  className={btnGhost('sm:w-auto')}
                  onClick={onSendEmail}
                >
                  {busyMail ? 'Enviando…' : 'Enviar'}
                </button>
              </div>
              {mailError && <p className="text-xs text-danger">{mailError}</p>}
            </div>
          </div>
        )}

        {msg && <p className="rounded-xl bg-ok-soft px-3 py-2 text-xs text-ok">{msg}</p>}
      </div>
    </div>
  )
}
