# Checklist homologación → producción (NivaFacturación)

## 1. Supabase (base Niva unificada)

1. Usar el proyecto canónico compartido (`tyjyffdndinwrmzjtfvu`) — **no** crear otro.
2. Aplicar migración `20261211130000_facturacion_on_shared_tenants.sql` (reutiliza `tenants` de Turnos).
   Alternativa: correr [`schema.sql`](schema.sql) solo si esa migración ya no está aplicada.
3. En Authentication → Providers, dejar Email habilitado.
4. Deploy Edge Functions:
   ```bash
   supabase functions deploy emit-invoice
   supabase functions deploy afip-auth-setup
   ```
5. Secrets:
   - `AFIP_SDK_ACCESS_TOKEN` (cuenta en [afipsdk.com](https://afipsdk.com))
   - `AFIP_SDK_BASE_URL=https://app.afipsdk.com/api` (opcional)
   - `APP_URL` = URL de Vercel

## 2. Homologación (dev)

1. En la app: Config → Ambiente **Homologación**, **Usar sandbox Afip SDK**.
2. Emisor: cualquier CUIT de prueba; el gateway usa `20409378472` en sandbox.
3. Crear cliente Consumidor Final.
4. Emitir Factura C (o B) → debe devolver CAE (o mock si falta token).
5. Emitir Nota de crédito asociada.

## 3. Producción ARCA

1. Generar certificado digital en ARCA para el CUIT del comercio.
2. Habilitar **WSFE** (Factura electrónica) para ese CUIT / punto de venta.
3. En Config: Ambiente **Producción**, desmarcar sandbox, pegar cert + key PEM.
4. Guardar y emitir un comprobante de prueba real (monto bajo).
5. Verificar CAE en el comprobante y en el portal ARCA.

## 4. Frontend (Vercel)

```bash
vercel link
vercel env add VITE_SUPABASE_URL --environment production
vercel env add VITE_SUPABASE_ANON_KEY --environment production
vercel --prod
```

## 5. Costos Afip SDK

- Free: 1 CUIT / 10 comprobantes (dev).
- Pro ~USD 25/mes: 10 CUITs / 100 comprobantes.
- Revisar [afipsdk.com/pricing](https://afipsdk.com/pricing/) al escalar.
- Si el costo deja de convenir: reemplazar solo `supabase/functions/_shared/afipGateway.ts` por WSAA/WSFE directo.
