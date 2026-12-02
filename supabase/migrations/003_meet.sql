-- Rafa Meet: salas. Qualquer pessoa com o link consegue VER a sala pelo ID (função meet_get_room),
-- mas ninguém consegue LISTAR salas; só o dono cria/altera/encerra.
create table if not exists public.meet_rooms (
  id text primary key check (id ~ '^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$'),
  name text not null check (char_length(name) between 1 and 80),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  settings jsonb not null default '{"maxParticipants":8,"requireName":true,"allowScreen":true,"allowMic":true,"allowCam":true}'
    check (jsonb_typeof(settings) = 'object'
      and coalesce((settings ->> 'maxParticipants')::int, 8) between 2 and 50),
  locked boolean not null default false,
  ended boolean not null default false,
  blocked text[] not null default '{}' check (cardinality(blocked) <= 500),
  created_at timestamptz not null default now()
);
alter table public.meet_rooms enable row level security;

create policy "dono vê as suas salas" on public.meet_rooms for select to authenticated using (owner_id = (select auth.uid()));
create policy "logado cria sala própria" on public.meet_rooms for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "dono altera" on public.meet_rooms for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "dono apaga" on public.meet_rooms for delete to authenticated using (owner_id = (select auth.uid()));
create index if not exists meet_rooms_owner on public.meet_rooms (owner_id);

-- dono não pode trocar o dono nem o ID
create or replace function private.meet_rooms_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if new.id <> old.id or new.owner_id <> old.owner_id or new.created_at <> old.created_at then
    raise exception 'campos protegidos';
  end if;
  return new;
end $$;
drop trigger if exists meet_rooms_guard on public.meet_rooms;
create trigger meet_rooms_guard before update on public.meet_rooms for each row execute function private.meet_rooms_guard();

-- leitura de UMA sala pelo ID (convidados sem conta também), sem permitir listar
create or replace function public.meet_get_room(p_id text)
returns table (id text, name text, owner_id uuid, settings jsonb, locked boolean, ended boolean, blocked text[], created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.id, r.name, r.owner_id, r.settings, r.locked, r.ended, r.blocked, r.created_at
  from public.meet_rooms r where r.id = upper(p_id) and p_id ~* '^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$';
$$;
revoke all on function public.meet_get_room(text) from public;
grant execute on function public.meet_get_room(text) to anon, authenticated;
