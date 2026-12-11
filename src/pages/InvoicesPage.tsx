import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { formatMoney, voucherByCode } from '../lib/afip/types'
import { useTenant } from '../hooks/useTenant'
import { supabase } from '../lib/supabase'
import { btnPrimary, panel } from '../lib/ui'
import type { Database } from '../lib/database.types'

type Invoice = Database['public']['Tables']['invoices']['Row'] & {
  customers: { name: string } | null
}

export function InvoicesPage() {
  const { tenant, needsOnboarding } = useTenant()
  const [rows, setRows] = useState<Invoice[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!tenant) return
    setLoading(true)
    supabase
      .from('invoices')
      .select('*, customers(name)')
      .eq('tenant_id', tenant.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setRows((data as Invoice[]) ?? [])
        setLoading(false)
      })
  }, [tenant])

  if (needsOnboarding) {
    return (
      <div className={panel('p-6 text-center')}>
        <h2 className="text-lg font-bold">Completá el emisor fiscal</h2>
        <p className="mt-2 text-sm text-muted">Antes de emitir necesitamos CUIT, IVA y punto de venta.</p>
        <Link to="/app/onboarding" className={btnPrimary('mt-4')}>
          Configurar emisor
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Comprobantes</h1>
          <p className="text-sm text-muted">Facturas y notas autorizadas o en borrador.</p>
        </div>
        <Link to="/app/nueva" className={btnPrimary()}>
          <Plus className="h-4 w-4" /> Nueva
        </Link>
      </div>

      <div className={panel('overflow-hidden')}>
        {loading ? (
          <p className="p-6 text-sm text-muted">Cargando…</p>
        ) : rows.length === 0 ? (
          <p className="p-6 text-sm text-muted">Todavía no hay comprobantes.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-paper text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Tipo</th>
                <th className="px-4 py-3 font-semibold">Número</th>
                <th className="px-4 py-3 font-semibold">Cliente</th>
                <th className="px-4 py-3 font-semibold">Estado</th>
                <th className="px-4 py-3 font-semibold text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const v = voucherByCode(row.voucher_type)
                return (
                  <tr key={row.id} className="border-b border-line/70 hover:bg-paper/80">
                    <td className="px-4 py-3">
                      <Link to={`/app/comprobantes/${row.id}`} className="font-semibold text-brand hover:underline">
                        {v?.label ?? row.voucher_type}
                      </Link>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-muted">
                      {row.number
                        ? `${String(row.punto_venta).padStart(4, '0')}-${String(row.number).padStart(8, '0')}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3">{row.customers?.name ?? '—'}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatMoney(Number(row.total_amount))}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    draft: 'bg-paper text-muted border-line',
    authorized: 'bg-ok-soft text-ok border-ok/20',
    rejected: 'bg-danger-soft text-danger border-danger/20',
    error: 'bg-warn-soft text-warn border-warn/20',
  }
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${map[status] ?? map.draft}`}>
      {status}
    </span>
  )
}
