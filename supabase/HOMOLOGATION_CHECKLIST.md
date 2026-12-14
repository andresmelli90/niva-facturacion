# Checklist homologación → producción (NivaFacturación)

Emisión **solo** vía WSAA/WSFE directo a ARCA. Cada comercio usa su certificado.

## Homologación

1. Onboarding en la app (paso 1: emisor, paso 2: certificado) **o** Config.
2. Generar CSR + `privada.key` (OpenSSL). Alias WSASS: solo letras/números.
3. ARCA → WSASS → certificado testing + autorización **wsfe**.
4. PV tipo **Web Services**.
5. Pegar cert + key, ambiente Homologación.
6. Emitir factura + NC; verificar CAE, modo directo y **QR** en el PDF.

## Producción

1. Generar **nuevo** CSR/key (el de homo no sirve).
2. ARCA → Administración de Certificados Digitales → alias + CSR → .crt.
3. Administrador de Relaciones → Facturación Electrónica → asociar alias.
4. PV Web Services del CUIT.
5. En Config → Ambiente **Producción** → pegar cert/key prod → **Activar producción**.
6. Emitir monto bajo; verificar CAE + QR en portal ARCA.

## QR fiscal

Al autorizar, se guarda `qr_data` = URL `https://www.afip.gob.ar/fe/qr/?p=…` (JSON v1 en Base64).
El PDF dibuja el código QR con esa URL.

## Supabase

1. Proyecto unificado `tyjyffdndinwrmzjtfvu`.
2. Migraciones facturación + cache TA.
3. Functions: `emit-invoice`, `afip-auth-setup`, `afip-health`, `smoke-emit`, `send-invoice-email`.

## Notas

- Sin certificado → mock.
- Docs: [Certificados ARCA](https://www.arca.gob.ar/ws/documentacion/certificados.asp)
