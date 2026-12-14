/** QR fiscal ARCA/AFIP (especificación v1). */

export type AfipQrInput = {
  issuedAt: string | Date
  cuit: string
  puntoVenta: number
  voucherType: number
  number: number
  total: number
  docType?: number | null
  docNumber?: string | null
  cae: string
}

const QR_BASE = 'https://www.afip.gob.ar/fe/qr/?p='

function toDateYmd(d: string | Date): string {
  const dt = typeof d === 'string' ? new Date(d) : d
  if (Number.isNaN(dt.getTime())) {
    return new Date().toISOString().slice(0, 10)
  }
  return dt.toISOString().slice(0, 10)
}

export function buildAfipQrPayload(input: AfipQrInput): Record<string, string | number> {
  const cuit = Number(String(input.cuit).replace(/\D/g, ''))
  const docType = Number(input.docType ?? 99)
  const docNumber = Number(String(input.docNumber ?? '0').replace(/\D/g, '') || '0')
  const cae = Number(String(input.cae).replace(/\D/g, ''))

  return {
    ver: 1,
    fecha: toDateYmd(input.issuedAt),
    cuit,
    ptoVta: Number(input.puntoVenta),
    tipoCmp: Number(input.voucherType),
    nroCmp: Number(input.number),
    importe: Number(Number(input.total).toFixed(2)),
    moneda: 'PES',
    ctz: 1,
    tipoDocRec: docType,
    nroDocRec: docNumber,
    tipoCodAut: 'E',
    codAut: cae,
  }
}

/** URL completa que debe codificar el código QR. */
export function buildAfipQrUrl(input: AfipQrInput): string {
  const json = JSON.stringify(buildAfipQrPayload(input))
  const b64 = btoa(json)
  return `${QR_BASE}${b64}`
}
