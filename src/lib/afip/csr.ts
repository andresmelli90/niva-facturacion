import forge from 'node-forge'

export type CsrGenerateInput = {
  cuit: string
  organization: string
  /** Alias / CN — solo letras y números recomendado por WSASS */
  commonName: string
}

export type CsrGenerateResult = {
  privateKeyPem: string
  csrPem: string
  commonName: string
}

function digitsOnly(cuit: string) {
  return cuit.replace(/\D/g, '')
}

function sanitizeCn(raw: string) {
  const cleaned = raw.replace(/[^a-zA-Z0-9]/g, '').slice(0, 40)
  return cleaned || 'nivaarca'
}

/**
 * Genera RSA 2048 + CSR PKCS#10 listo para pegar en WSASS / ARCA.
 * Incluye serialNumber = "CUIT 20XXXXXXXXX" como exige AFIP.
 */
export function generateAfipCsr(input: CsrGenerateInput): CsrGenerateResult {
  const cuit = digitsOnly(input.cuit)
  if (cuit.length !== 11) {
    throw new Error('CUIT inválido: necesitás 11 dígitos para generar el CSR.')
  }
  const cn = sanitizeCn(input.commonName)
  const org = (input.organization.trim() || 'Mi negocio').slice(0, 64)

  const keys = forge.pki.rsa.generateKeyPair({ bits: 2048, e: 0x10001 })
  const csr = forge.pki.createCertificationRequest()
  csr.publicKey = keys.publicKey
  csr.setSubject([
    { name: 'countryName', value: 'AR' },
    { name: 'organizationName', value: org },
    { name: 'commonName', value: cn },
    { name: 'serialNumber', value: `CUIT ${cuit}` },
  ])
  csr.sign(keys.privateKey, forge.md.sha256.create())

  return {
    privateKeyPem: forge.pki.privateKeyToPem(keys.privateKey),
    csrPem: forge.pki.certificationRequestToPem(csr),
    commonName: cn,
  }
}

export function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'application/pkcs10;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
