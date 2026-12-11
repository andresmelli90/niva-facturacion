import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { DOC_TYPES, IVA_CONDITIONS } from '../lib/afip/types'
import { useTenant } from '../hooks/useTenant'
import { supabase } from '../lib/supabase'
import { btnPrimary, fieldInput, fieldLabel, panel } from '../lib/ui'
import type { Database } from '../lib/database.types'

type Customer = Database['public']['Tables']['customers']['Row']

export function CustomersPage() {
  const { tenant } = useTenant()
  const [rows, setRows] = useState<Customer[]>([])
  const [name, setName] = useState('')
  const [docType, setDocType] = useState(99)
  const [docNumber, setDocNumber] = useState('0')
  const [ivaCondition, setIvaCondition] = useState('cf')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    if (!tenant) return
    const { data } = await supabase
      .from('customers')
      .select('*')
      .eq('tenant_id', tenant.id)
      .order('created_at', { ascending: false })
    setRows(data ?? [])
  }

  useEffect(() => {
    load()
  }, [tenant])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!tenant) return
    setBusy(true)
    setError(null)
    try {
      const { error: err } = await supabase.from('customers').insert({
        tenant_id: tenant.id,
        name: name.trim(),
        doc_type: docType,
        doc_number: String(docNumber).replace(/\D/g, '') || '0',
        iva_condition: ivaCondition,
      })
      if (err) throw err
      setName('')
      setDocType(99)
      setDocNumber('0')
      setIvaCondition('cf')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
      <form onSubmit={onSubmit} className={panel('h-fit space-y-3 p-5')}>
        <h1 className="font-display text-xl font-bold">Nuevo cliente</h1>
        <div>
          <label className={fieldLabel()}>Nombre / razón social</label>
          <input required className={fieldInput()} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={fieldLabel()}>Tipo doc.</label>
            <select className={fieldInput()} value={docType} onChange={(e) => setDocType(Number(e.target.value))}>
              {DOC_TYPES.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={fieldLabel()}>Número</label>
            <input className={fieldInput()} value={docNumber} onChange={(e) => setDocNumber(e.target.value)} />
          </div>
        </div>
        <div>
          <label className={fieldLabel()}>Condición IVA</label>
          <select className={fieldInput()} value={ivaCondition} onChange={(e) => setIvaCondition(e.target.value)}>
            {IVA_CONDITIONS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
        <button type="submit" disabled={busy} className={btnPrimary('w-full')}>
          {busy ? 'Guardando…' : 'Guardar cliente'}
        </button>
      </form>

      <div className={panel('overflow-hidden')}>
        <div className="border-b border-line px-4 py-3">
          <h2 className="font-semibold">Clientes ({rows.length})</h2>
        </div>
        {rows.length === 0 ? (
          <p className="p-4 text-sm text-muted">Sin clientes todavía.</p>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((c) => (
              <li key={c.id} className="px-4 py-3">
                <p className="font-semibold">{c.name}</p>
                <p className="text-xs text-muted">
                  {DOC_TYPES.find((d) => d.code === c.doc_type)?.label} {c.doc_number} ·{' '}
                  {IVA_CONDITIONS.find((i) => i.id === c.iva_condition)?.label}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
