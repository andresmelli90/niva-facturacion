-- NivaFacturación — schema inicial (correr en SQL Editor de Supabase)

create extension if not exists "pgcrypto";

-- Tenants
create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  business_name text not null,
  afip_environment text not null default 'dev' check (afip_environment in ('dev', 'prod')),
  subscription_plan text not null default 'trial',
  subscription_status text not null default 'active',
  created_at timestamptz not null default now(),
  unique (user_id)
);

-- Emisor fiscal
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

-- Credenciales AFIP (solo server-side vía service role / edge)
create table if not exists public.afip_credentials (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  cert_pem text,
  key_pem text,
  use_sdk_sandbox boolean not null default true,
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

-- RLS
alter table public.tenants enable row level security;
alter table public.emitters enable row level security;
alter table public.afip_credentials enable row level security;
alter table public.customers enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;

create or replace function public.user_tenant_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.tenants where user_id = auth.uid() limit 1;
$$;

create policy tenants_own on public.tenants
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy emitters_tenant on public.emitters
  for all using (tenant_id = public.user_tenant_id())
  with check (tenant_id = public.user_tenant_id());

-- Credenciales: el cliente no lee cert/key; solo edge con service role escribe/lee
create policy credentials_tenant_select on public.afip_credentials
  for select using (tenant_id = public.user_tenant_id());

create policy credentials_tenant_upsert on public.afip_credentials
  for insert with check (tenant_id = public.user_tenant_id());

create policy credentials_tenant_update on public.afip_credentials
  for update using (tenant_id = public.user_tenant_id());

create policy customers_tenant on public.customers
  for all using (tenant_id = public.user_tenant_id())
  with check (tenant_id = public.user_tenant_id());

create policy invoices_tenant on public.invoices
  for all using (tenant_id = public.user_tenant_id())
  with check (tenant_id = public.user_tenant_id());

create policy invoice_items_tenant on public.invoice_items
  for all using (
    invoice_id in (select id from public.invoices where tenant_id = public.user_tenant_id())
  )
  with check (
    invoice_id in (select id from public.invoices where tenant_id = public.user_tenant_id())
  );
