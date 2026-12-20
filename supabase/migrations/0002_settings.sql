-- Configuración del local (una sola fila): apariencia del sitio.
create table public.settings (
  id integer primary key default 1 check (id = 1),
  theme jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.settings (id) values (1) on conflict do nothing;

alter table public.settings enable row level security;
