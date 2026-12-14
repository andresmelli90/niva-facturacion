import { useState } from 'react'
import { Download, KeyRound, Loader2 } from 'lucide-react'
import { downloadTextFile, generateAfipCsr } from '../lib/afip/csr'
import { btnGhost, btnPrimary, fieldInput, fieldLabel } from '../lib/ui'

export function CsrGenerator({
  cuit,
  organization,
  environment,
  onGenerated,
}: {
  cuit: string
  organization: string
  environment: 'dev' | 'prod'
  onGenerated: (privateKeyPem: string) => void
}) {
  const defaultAlias = environment === 'dev' ? 'nivahomo' : 'nivaprod'
  const [alias, setAlias] = useState(defaultAlias)
  const [busy, setBusy] = useState(false)
  const [csrPem, setCsrPem] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [doneAlias, setDoneAlias] = useState<string | null>(null)

  async function onGenerate() {
    setBusy(true)
    setError(null)
    try {
      // Dejar pintar el spinner (RSA 2048 puede tardar ~1s)
      await new Promise((r) => setTimeout(r, 30))
      const result = generateAfipCsr({
        cuit,
        organization,
        commonName: alias.trim() || defaultAlias,
      })
      setCsrPem(result.csrPem)
      setDoneAlias(result.commonName)
      onGenerated(result.privateKeyPem)
      downloadTextFile(`pedido-${result.commonName}.csr`, result.csrPem)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-line bg-paper px-3 py-3">
      <div className="flex items-start gap-2">
        <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
        <div>
          <p className="text-sm font-semibold text-ink">Generar key + CSR acá (gratis)</p>
          <p className="mt-0.5 text-[11px] text-muted">
            Sin OpenSSL. Se descarga el CSR y la clave privada queda lista abajo para guardar.
          </p>
        </div>
      </div>

      <div>
        <label className={fieldLabel()} htmlFor="alias">
          Alias (solo letras y números)
        </label>
        <input
          id="alias"
          className={fieldInput()}
          value={alias}
          onChange={(e) => setAlias(e.target.value)}
          placeholder={defaultAlias}
        />
      </div>

      <button type="button" disabled={busy} className={btnPrimary('w-full')} onClick={() => void onGenerate()}>
        {busy ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Generando…
          </>
        ) : (
          'Generar y descargar CSR'
        )}
      </button>

      {error && <p className="rounded-lg bg-danger-soft px-2.5 py-2 text-xs text-danger">{error}</p>}

      {csrPem && (
        <div className="space-y-2">
          <p className="text-xs text-ok">
            Listo{doneAlias ? ` (alias ${doneAlias})` : ''}. Pegá el CSR en ARCA y después el .crt abajo.
          </p>
          <button
            type="button"
            className={btnGhost('w-full text-xs')}
            onClick={() => downloadTextFile(`pedido-${doneAlias || 'niva'}.csr`, csrPem)}
          >
            <Download className="h-3.5 w-3.5" />
            Descargar CSR de nuevo
          </button>
          <details className="text-[11px] text-muted">
            <summary className="cursor-pointer font-semibold text-ink">Ver CSR</summary>
            <pre className="mt-1 max-h-28 overflow-auto rounded-lg bg-ink px-2 py-1.5 font-mono text-[10px] text-cream whitespace-pre-wrap">
              {csrPem}
            </pre>
          </details>
        </div>
      )}
    </div>
  )
}
