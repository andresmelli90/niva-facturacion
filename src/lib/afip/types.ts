/** Tipos de comprobante ARCA (WSFEv1). */
export const VOUCHER_TYPES = [
  { code: 1, letter: 'A', kind: 'factura', label: 'Factura A' },
  { code: 2, letter: 'A', kind: 'nd', label: 'Nota de débito A' },
  { code: 3, letter: 'A', kind: 'nc', label: 'Nota de crédito A' },
  { code: 6, letter: 'B', kind: 'factura', label: 'Factura B' },
  { code: 7, letter: 'B', kind: 'nd', label: 'Nota de débito B' },
  { code: 8, letter: 'B', kind: 'nc', label: 'Nota de crédito B' },
  { code: 11, letter: 'C', kind: 'factura', label: 'Factura C' },
  { code: 12, letter: 'C', kind: 'nd', label: 'Nota de débito C' },
  { code: 13, letter: 'C', kind: 'nc', label: 'Nota de crédito C' },
] as const

export type VoucherCode = (typeof VOUCHER_TYPES)[number]['code']

export const IVA_CONDITIONS = [
  { id: 'ri', label: 'IVA Responsable Inscripto', allowsA: true },
  { id: 'monotributo', label: 'Monotributo', allowsA: false },
  { id: 'exento', label: 'IVA Exento', allowsA: false },
  { id: 'cf', label: 'Consumidor Final', allowsA: false },
] as const

export type IvaConditionId = (typeof IVA_CONDITIONS)[number]['id']

export const DOC_TYPES = [
  { code: 80, label: 'CUIT' },
  { code: 86, label: 'CUIL' },
  { code: 96, label: 'DNI' },
  { code: 99, label: 'Consumidor Final' },
] as const

export const IVA_RATES = [
  { id: 3, rate: 0, label: '0%' },
  { id: 4, rate: 10.5, label: '10,5%' },
  { id: 5, rate: 21, label: '21%' },
  { id: 6, rate: 27, label: '27%' },
] as const

export function voucherByCode(code: number) {
  return VOUCHER_TYPES.find((v) => v.code === code)
}

export function allowedVouchersForEmitter(condition: IvaConditionId) {
  if (condition === 'ri') return VOUCHER_TYPES
  return VOUCHER_TYPES.filter((v) => v.letter !== 'A')
}

export type InvoiceStatus = 'draft' | 'authorized' | 'rejected' | 'error'

export type InvoiceItemInput = {
  description: string
  quantity: number
  unitPrice: number
  ivaRateId: number
}

export function computeItemTotals(item: InvoiceItemInput) {
  const rate = IVA_RATES.find((r) => r.id === item.ivaRateId)?.rate ?? 21
  const net = round2(item.quantity * item.unitPrice)
  const iva = round2(net * (rate / 100))
  const total = round2(net + iva)
  return { net, iva, total, rate }
}

export function computeInvoiceTotals(items: InvoiceItemInput[]) {
  return items.reduce(
    (acc, item) => {
      const t = computeItemTotals(item)
      acc.net = round2(acc.net + t.net)
      acc.iva = round2(acc.iva + t.iva)
      acc.total = round2(acc.total + t.total)
      return acc
    },
    { net: 0, iva: 0, total: 0 },
  )
}

function round2(n: number) {
  return Math.round(n * 100) / 100
}

export function formatMoney(n: number) {
  return n.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' })
}
