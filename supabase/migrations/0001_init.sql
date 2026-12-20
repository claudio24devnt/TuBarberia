-- TuBarbería: esquema inicial
-- Ejecutar en Supabase (SQL Editor o `supabase db push`).
-- Todas las tablas tienen RLS activo y SIN políticas: solo el servidor (clave secreta) accede.

create extension if not exists btree_gist;

create table public.barbers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  email text,
  color text not null default '#c08a3e',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  duration_min integer not null check (duration_min between 5 and 480),
  price integer not null check (price >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique,
  email text,
  notes text,
  created_at timestamptz not null default now()
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete restrict,
  barber_id uuid not null references public.barbers(id) on delete restrict,
  service_id uuid not null references public.services(id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'confirmada'
    check (status in ('confirmada', 'completada', 'cancelada', 'no_asistio')),
  notes text,
  reminder_sent_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- Un barbero no puede tener dos citas activas que se crucen.
  constraint appointments_no_overlap exclude using gist (
    barber_id with =,
    tstzrange(starts_at, ends_at) with &&
  ) where (status <> 'cancelada')
);

create index appointments_starts_at_idx on public.appointments (starts_at);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sku text unique,
  category text,
  price integer not null default 0 check (price >= 0),
  cost integer not null default 0 check (cost >= 0),
  stock integer not null default 0 check (stock >= 0),
  min_stock integer not null default 0 check (min_stock >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  qty integer not null check (qty <> 0),
  reason text not null,
  created_at timestamptz not null default now()
);

-- Ajuste de stock atómico (falla si quedaría negativo por el check de products.stock).
create or replace function public.adjust_stock(p_product_id uuid, p_qty integer, p_reason text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.products set stock = stock + p_qty where id = p_product_id;
  if not found then
    raise exception 'Producto no encontrado';
  end if;
  insert into public.stock_movements (product_id, qty, reason) values (p_product_id, p_qty, p_reason);
end;
$$;

revoke execute on function public.adjust_stock(uuid, integer, text) from public, anon, authenticated;

alter table public.barbers enable row level security;
alter table public.services enable row level security;
alter table public.clients enable row level security;
alter table public.appointments enable row level security;
alter table public.products enable row level security;
alter table public.stock_movements enable row level security;
