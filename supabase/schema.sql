-- ==========================================================================
-- Fundación Unitrans — Esquema Supabase para Asesoría Paga Supervisada
-- Ejecuta este script en Supabase → SQL Editor (es seguro re-ejecutarlo).
-- ==========================================================================

-- 1. Tabla de sesiones de asesoría (1 sesión por solicitud/pago aprobado)
create table if not exists public.asesoria_sessions (
  id uuid primary key default gen_random_uuid(),
  user_uid text not null,
  user_name text not null,
  ruta text not null check (ruta in ('FTM', 'MTF', 'No binario', 'General')),
  location text not null default 'Caracas',
  tema text not null,
  preferred_datetime text not null default '',
  payment_method text not null check (payment_method in ('bs', 'usdt')),
  payment_amount text not null,
  payment_reference text not null,
  receipt_path text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'closed')),
  current_step smallint not null default 1 check (current_step between 1 and 4),
  ai_enabled boolean not null default true,
  admin_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Migración idempotente por si la tabla ya existía antes de añadir ubicación y fecha de cita
alter table public.asesoria_sessions
  add column if not exists location text not null default 'Caracas';
alter table public.asesoria_sessions
  add column if not exists preferred_datetime text not null default '';

-- 2. Tabla de mensajes del chat (texto y audios guardados permanentemente para el usuario)
create table if not exists public.asesoria_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.asesoria_sessions(id) on delete cascade,
  sender_role text not null check (sender_role in ('user', 'ai', 'david')),
  content_text text not null default '',
  audio_path text not null default '',
  audio_mime text not null default '',
  created_at timestamptz not null default now()
);

-- 3. Índices recomendados
create index if not exists idx_asesoria_sessions_uid_created
  on public.asesoria_sessions (user_uid, created_at desc);

create index if not exists idx_asesoria_sessions_status_created
  on public.asesoria_sessions (status, created_at desc);

create index if not exists idx_asesoria_messages_session_created
  on public.asesoria_messages (session_id, created_at asc);

-- 4. Trigger automático de updated_at
create or replace function public.set_asesoria_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_asesoria_sessions_updated_at on public.asesoria_sessions;
create trigger trg_asesoria_sessions_updated_at
  before update on public.asesoria_sessions
  for each row
  execute function public.set_asesoria_updated_at();

-- 5. Seguridad estricta: Row Level Security activado sin políticas públicas
--    y permisos explícitos únicamente para service_role (usado por Vercel Functions).
alter table public.asesoria_sessions enable row level security;
alter table public.asesoria_messages enable row level security;

revoke all on table public.asesoria_sessions from anon, authenticated;
revoke all on table public.asesoria_messages from anon, authenticated;
grant usage on schema public to service_role;
grant all on table public.asesoria_sessions to service_role;
grant all on table public.asesoria_messages to service_role;

-- 6. Buckets privados de Storage para comprobantes y notas de voz
insert into storage.buckets (id, name, public)
values ('asesoria-comprobantes', 'asesoria-comprobantes', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('asesoria-audios', 'asesoria-audios', false)
on conflict (id) do nothing;
