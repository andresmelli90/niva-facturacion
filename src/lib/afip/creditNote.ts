import { VOUCHER_TYPES, type VoucherCode } from './types'

/** Mapea Factura A/B/C → Nota de crédito correspondiente. */
export function creditNoteCodeFor(voucherType: number): VoucherCode | null {
  const map: Record<number, VoucherCode> = {
    1: 3,
    6: 8,
    11: 13,
  }
  return map[voucherType] ?? null
}

export function isFacturaVoucher(voucherType: number): boolean {
  return VOUCHER_TYPES.some((v) => v.code === voucherType && v.kind === 'factura')
}

export function formatVoucherNumber(puntoVenta: number, number: number | null | undefined): string {
  if (!number) return 'S/N'
  return `${String(puntoVenta).padStart(4, '0')}-${String(number).padStart(8, '0')}`
}
