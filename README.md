# NivaFacturación

Facturación electrónica **A / B / C** (+ NC/ND) con CAE ante ARCA/AFIP.
Marca **Niva®** · React 19 · Vite · Tailwind 4 · Supabase · Afip SDK.

## Puesta en marcha

```bash
npm install
cp .env.example .env.local   # VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
# Aplicar supabase/schema.sql en tu proyecto Supabase
npm run dev
```

## Edge Functions

```bash
supabase functions deploy emit-invoice
supabase functions deploy afip-auth-setup
# Secrets: AFIP_SDK_ACCESS_TOKEN, (opcional) AFIP_SDK_BASE_URL, APP_URL
```

Sin `AFIP_SDK_ACCESS_TOKEN`, `emit-invoice` responde en **modo mock** (CAE falso) para poder demos locales.

## Homologación → prod

Ver [`supabase/HOMOLOGATION_CHECKLIST.md`](supabase/HOMOLOGATION_CHECKLIST.md).

## Scripts

```bash
npm run dev
npm run build
npm run preview
```
