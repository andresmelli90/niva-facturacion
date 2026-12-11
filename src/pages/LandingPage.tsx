import { Link } from 'react-router-dom'
import { APP_NAME, APP_TAGLINE, BRAND_FAMILY_MARK, TRIAL_DAYS } from '../lib/brand'
import { btnGhostOnDark, btnPrimary } from '../lib/ui'

export function LandingPage() {
  return (
    <div className="min-h-dvh bg-paper text-ink">
      <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5 py-4 sm:px-8">
        <p className="font-display text-xl font-bold tracking-tight text-cream sm:text-2xl">{APP_NAME}</p>
        <div className="flex gap-2">
          <Link to="/login" className={btnGhostOnDark()}>
            Ingresar
          </Link>
          <Link to="/login?mode=register" className={btnPrimary('hidden sm:inline-flex')}>
            Probar {TRIAL_DAYS} días
          </Link>
        </div>
      </header>

      <section className="relative isolate min-h-dvh overflow-hidden pt-20 sm:pt-24">
        <div className="landing-hero-bg absolute inset-0 -z-10" aria-hidden />
        <div className="landing-hero-copy mx-auto flex min-h-[calc(100dvh-5rem)] max-w-6xl flex-col justify-center px-5 py-14 sm:px-8">
          <p className="font-display text-4xl font-bold tracking-tight text-cream sm:text-6xl lg:text-7xl">
            {APP_NAME}
          </p>
          <h1 className="mt-4 max-w-2xl text-2xl font-semibold tracking-tight text-cream sm:text-3xl lg:text-4xl">
            Facturas A, B y C con CAE. Sin pelearte con ARCA.
          </h1>
          <p className="mt-3 max-w-xl text-base text-cream/80 sm:text-lg">
            {APP_TAGLINE}. Notas de crédito y débito, PDF listo para enviar, y la misma
            experiencia clara de {BRAND_FAMILY_MARK}.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/login?mode=register" className={btnPrimary('min-w-[10.5rem] px-5 py-3 text-base')}>
              Empezar gratis
            </Link>
            <a href="#como" className={btnGhostOnDark('min-w-[10.5rem] px-5 py-3 text-base')}>
              Cómo funciona
            </a>
          </div>
        </div>
      </section>

      <section id="como" className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
          Hecho para emitir sin fricción
        </h2>
        <ul className="mt-10 grid gap-8 sm:grid-cols-3">
          {[
            {
              title: 'A, B y C + NC/ND',
              body: 'Según tu condición IVA. El wizard te guía y valida receptor e importes.',
            },
            {
              title: 'CAE oficial',
              body: 'Autorización ante ARCA vía WSAA/WSFE directo. Homologación primero, producción cuando estés listo.',
            },
            {
              title: 'PDF para el cliente',
              body: 'Descargá o reenviá el comprobante. Historial filtrable por tipo y fecha.',
            },
          ].map((item) => (
            <li key={item.title} className="landing-reveal border-t border-line pt-5">
              <h3 className="text-lg font-bold tracking-tight">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">{item.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-y border-line bg-cream/60">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Tres pasos</h2>
          <ol className="mt-10 grid gap-8 sm:grid-cols-3">
            {[
              { n: '1', t: 'Configurá el emisor', b: 'CUIT, condición IVA, punto de venta y ambiente.' },
              { n: '2', t: 'Cargá clientes', b: 'Documento y condición frente al IVA.' },
              { n: '3', t: 'Emití con CAE', b: 'Factura o nota; descargá el PDF.' },
            ].map((s) => (
              <li key={s.n} className="landing-reveal">
                <span className="font-display text-4xl font-bold text-brand">{s.n}</span>
                <h3 className="mt-2 text-lg font-bold">{s.t}</h3>
                <p className="mt-2 text-sm text-muted sm:text-base">{s.b}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="relative overflow-hidden border-t border-line">
        <div className="landing-cta-bg absolute inset-0" aria-hidden />
        <div className="relative mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
          <p className="font-display text-3xl font-bold tracking-tight text-cream sm:text-5xl">
            Empezá hoy en homologación.
          </p>
          <p className="mt-4 max-w-lg text-cream/80 sm:text-lg">
            {TRIAL_DAYS} días para probar el flujo completo. Unite a {BRAND_FAMILY_MARK}.
          </p>
          <Link
            to="/login?mode=register"
            className="mt-8 inline-flex rounded-xl bg-cream px-5 py-3 font-bold text-brand-dark hover:bg-white"
          >
            Crear cuenta
          </Link>
        </div>
      </section>

      <footer className="border-t border-line px-5 py-8 text-sm text-muted sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 sm:flex-row sm:justify-between">
          <p className="font-display text-base font-bold text-ink">{APP_NAME}</p>
          <p>
            {BRAND_FAMILY_MARK} · {APP_TAGLINE}
          </p>
          <Link to="/login" className="text-brand hover:underline">
            Entrar al sistema
          </Link>
        </div>
      </footer>
    </div>
  )
}
