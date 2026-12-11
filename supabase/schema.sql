-- =====================================================================
-- NivaFacturación — schema para base Niva unificada (opción 2)
--
-- NO crear public.tenants: se reutiliza el de Turnos.
-- Correr en el proyecto canónico (tyjyffdndinwrmzjtfvu), idealmente vía:
--   turnero-saas/supabase/migrations/20261211130000_facturacion_on_shared_tenants.sql
-- =====================================================================

create extension if not exists "pgcrypto";

alter table public.tenants
  add column if not exists afip_environment text not null default 'dev';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'tenants_afip_environment_check'
  ) then
    alter table public.tenants
      add constraint tenants_afip_environment_check
      check (afip_environment in ('dev', 'prod'));
  end if;
end $$;

create table if not exists public.emitters (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  cuit text not null,
  legal_name text not null,
  trade_name text,
  iva_condition text not null,
  address text,
  punto_venta int not null default 1,
  iibb text,
  start_date date,
  created_at timestamptz not null default now(),
  unique (tenant_id)
);

create table if not exists public.afip_credentials (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  cert_pem text,
  key_pem text,
  use_sdk_sandbox boolean not null default false,
  ta_token text,
  ta_sign text,
  ta_expires_at timestamptz,
  created_at timestamptz not null default now(),
  unique (tenant_id)
);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  doc_type int not null default 99,
  doc_number text not null default '0',
  iva_condition text not null default 'cf',
  email text,
  address text,
  created_at timestamptz not null default now()
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  voucher_type int not null,
  punto_venta int not null,
  number int,
  concept int not null default 1,
  status text not null default 'draft',
  net_amount numeric(14,2) not null default 0,
  iva_amount numeric(14,2) not null default 0,
  total_amount numeric(14,2) not null default 0,
  cae text,
  cae_due date,
  pdf_url text,
  qr_data text,
  related_invoice_id uuid references public.invoices(id) on delete set null,
  notes text,
  afip_response jsonb,
  issued_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  description text not null,
  quantity numeric(14,4) not null default 1,
  unit_price numeric(14,2) not null default 0,
  iva_rate_id int not null default 5,
  net_amount numeric(14,2) not null default 0,
  iva_amount numeric(14,2) not null default 0,
  total_amount numeric(14,2) not null default 0,
  sort_order int not null default 0
);

create index if not exists invoices_tenant_created_idx on public.invoices (tenant_id, created_at desc);
create index if not exists customers_tenant_idx on public.customers (tenant_id);

create or replace function public.user_tenant_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select t.id
  from public.tenants t
  where t.user_id = auth.uid()
  order by t.created_at asc
  limit 1;
$$;

alter table public.emitters enable row level security;
alter table public.afip_credentials enable row level security;
alter table public.customers enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;

-- Policies: ver migración 20261211130000 (usan is_tenant_member).
