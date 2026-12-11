# Checklist homologación → producción (NivaFacturación)

Emisión **solo** vía WSAA/WSFE directo a ARCA (sin Afip SDK). Cada comercio usa su certificado.

## Homologación

1. Generar CSR + `privada.key` (OpenSSL).
2. ARCA → WSASS (clave fiscal persona física) → certificado de testing + autorización **wsfe**.
3. Alta de punto de venta tipo **Web Services**.
4. En la app → Config:
   - Ambiente **Homologación**
   - Pegar cert PEM + key PEM → Guardar
5. Emitir factura de prueba y Nota de crédito.
6. Verificar CAE real (sin mock) y modo **WSAA/WSFE directo**.

## Producción

1. Certificado nuevo en **Administración de Certificados Digitales** (el de homo no sirve).
2. Relacionar alias → Facturación Electrónica (Administrador de Relaciones).
3. PV web services del CUIT.
4. Config → Ambiente **Producción** + cert/key → emitir monto bajo.

## Supabase

1. Proyecto unificado `tyjyffdndinwrmzjtfvu`.
2. Migraciones facturación + cache TA (`ta_token` / `ta_sign` / `ta_expires_at`).
3. Functions: `emit-invoice`, `afip-auth-setup`, `afip-health`, `smoke-emit`, `send-invoice-email`.

## Notas

- Sin certificado, las emisiones son **mock** (solo UI).
- El TA se cachea por tenant para no re-loguear en cada factura.
- Docs: [Certificados ARCA](https://www.arca.gob.ar/ws/documentacion/certificados.asp)
