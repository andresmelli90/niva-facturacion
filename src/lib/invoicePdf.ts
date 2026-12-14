import { jsPDF } from 'jspdf'
import QRCode from 'qrcode'
import { APP_NAME, BRAND_FAMILY_MARK } from './brand'
import { formatMoney, voucherByCode } from './afip/types'
import { formatVoucherNumber } from './afip/creditNote'
import { buildAfipQrUrl } from './afip/qr'

export type InvoicePdfPayload = {
  voucherType: number
  puntoVenta: number
  number: number | null
  status: string
  cae: string | null
  caeDue: string | null
  issuedAt: string | null
  netAmount: number
  ivaAmount: number
  totalAmount: number
  notes?: string | null
  qrData?: string | null
  mock?: boolean
  emitter: {
    legalName: string
    cuit: string
    ivaCondition: string
    address?: string | null
    puntoVenta: number
  }
  customer: {
    name: string
    docType?: number | null
    docNumber?: string | null
    ivaCondition?: string | null
    email?: string | null
    address?: string | null
  } | null
  items: Array<{
    description: string
    quantity: number
    unitPrice: number
    totalAmount: number
  }>
}

function docLabel(code?: number | null) {
  if (code === 80) return 'CUIT'
  if (code === 86) return 'CUIL'
  if (code === 96) return 'DNI'
  return 'Doc'
}

function resolveQrUrl(payload: InvoicePdfPayload): string | null {
  if (payload.qrData?.startsWith('http')) return payload.qrData
  if (payload.cae && payload.number && payload.emitter.cuit) {
    return buildAfipQrUrl({
      issuedAt: payload.issuedAt ?? new Date().toISOString(),
      cuit: payload.emitter.cuit,
      puntoVenta: payload.puntoVenta,
      voucherType: payload.voucherType,
      number: payload.number,
      total: payload.totalAmount,
      docType: payload.customer?.docType ?? 99,
      docNumber: payload.customer?.docNumber ?? '0',
      cae: payload.cae,
    })
  }
  return null
}

export async function buildInvoicePdf(payload: InvoicePdfPayload): Promise<jsPDF> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const voucher = voucherByCode(payload.voucherType)
  const numberLabel = formatVoucherNumber(payload.puntoVenta, payload.number)
  let y = 18

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text(payload.emitter.legalName.slice(0, 60), 14, y)
  y += 7
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(`CUIT ${payload.emitter.cuit}`, 14, y)
  y += 5
  if (payload.emitter.address) {
    doc.text(payload.emitter.address.slice(0, 80), 14, y)
    y += 5
  }
  doc.text(`Cond. IVA: ${payload.emitter.ivaCondition}`, 14, y)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text(voucher?.label ?? `Tipo ${payload.voucherType}`, 140, 18)
  doc.setFontSize(12)
  doc.text(numberLabel, 140, 25)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.text(`PV ${payload.emitter.puntoVenta}`, 140, 31)
  if (payload.issuedAt) {
    doc.text(`Emisión: ${new Date(payload.issuedAt).toLocaleString('es-AR')}`, 140, 36)
  }

  y = Math.max(y, 42) + 6
  doc.setDrawColor(200)
  doc.line(14, y, 196, y)
  y += 8

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text('Cliente', 14, y)
  y += 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(payload.customer?.name ?? 'Consumidor final', 14, y)
  y += 5
  if (payload.customer?.docNumber) {
    doc.text(`${docLabel(payload.customer.docType)} ${payload.customer.docNumber}`, 14, y)
    y += 5
  }
  if (payload.customer?.address) {
    doc.text(payload.customer.address.slice(0, 80), 14, y)
    y += 5
  }

  y += 4
  doc.setFont('helvetica', 'bold')
  doc.text('Descripción', 14, y)
  doc.text('Cant.', 118, y)
  doc.text('P. unit.', 140, y)
  doc.text('Total', 175, y)
  y += 2
  doc.line(14, y, 196, y)
  y += 6
  doc.setFont('helvetica', 'normal')

  for (const item of payload.items) {
    if (y > 230) {
      doc.addPage()
      y = 20
    }
    const lines = doc.splitTextToSize(item.description || '—', 95)
    doc.text(lines, 14, y)
    doc.text(String(item.quantity), 118, y)
    doc.text(formatMoney(item.unitPrice), 140, y)
    doc.text(formatMoney(item.totalAmount), 175, y)
    y += Math.max(6, lines.length * 5)
  }

  y += 4
  doc.line(14, y, 196, y)
  y += 8
  doc.text(`Neto: ${formatMoney(payload.netAmount)}`, 140, y)
  y += 5
  doc.text(`IVA: ${formatMoney(payload.ivaAmount)}`, 140, y)
  y += 6
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text(`Total: ${formatMoney(payload.totalAmount)}`, 140, y)

  y += 12
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  if (payload.cae) {
    doc.setFont('helvetica', 'bold')
    doc.text(`CAE: ${payload.cae}${payload.mock ? ' (sandbox/mock)' : ''}`, 14, y)
    y += 5
    doc.setFont('helvetica', 'normal')
    doc.text(`Vto. CAE: ${payload.caeDue ?? '—'}`, 14, y)
    y += 6
  }

  const qrUrl = resolveQrUrl(payload)
  if (qrUrl && !payload.mock) {
    try {
      if (y > 240) {
        doc.addPage()
        y = 20
      }
      const dataUrl = await QRCode.toDataURL(qrUrl, { margin: 1, width: 320, errorCorrectionLevel: 'M' })
      doc.addImage(dataUrl, 'PNG', 14, y, 36, 36)
      doc.setFontSize(8)
      doc.setFont('helvetica', 'normal')
      doc.text('QR ARCA / AFIP', 54, y + 8)
      doc.setTextColor(100)
      const urlLines = doc.splitTextToSize(qrUrl, 130)
      doc.text(urlLines.slice(0, 3), 54, y + 14)
      doc.setTextColor(0)
      y += 40
    } catch {
      doc.setFontSize(8)
      doc.text('QR no disponible', 14, y)
      y += 6
    }
  }

  if (payload.notes) {
    doc.setFontSize(9)
    doc.text(`Notas: ${payload.notes}`, 14, y)
    y += 6
  }

  doc.setFontSize(8)
  doc.setTextColor(120)
  doc.text(`${APP_NAME} · ${BRAND_FAMILY_MARK}`, 14, 287)
  doc.setTextColor(0)

  return doc
}

export async function downloadInvoicePdf(payload: InvoicePdfPayload, filename?: string) {
  const doc = await buildInvoicePdf(payload)
  const name =
    filename ??
    `comprobante-${formatVoucherNumber(payload.puntoVenta, payload.number).replace('/', '-')}.pdf`
  doc.save(name)
}

export async function invoicePdfBase64(payload: InvoicePdfPayload): Promise<string> {
  const doc = await buildInvoicePdf(payload)
  const dataUri = doc.output('datauristring')
  const marker = 'base64,'
  const idx = dataUri.indexOf(marker)
  return idx >= 0 ? dataUri.slice(idx + marker.length) : dataUri
}
