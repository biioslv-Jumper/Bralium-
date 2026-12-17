-- Rafa AI — agente dos PCs: pareamento por código, token por PC, progresso das tarefas e arquivos de resultado.

-- Códigos de pareamento criados no painel (só o hash fica guardado; vale 15 minutos e uma vez só)
create table if not exists public.device_pairings (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  created_by text default (auth.jwt() ->> 'email'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '15 minutes',
  used_at timestamptz,
  device_id text
);
alter table public.device_pairings enable row level security;
drop policy if exists "liberados" on public.device_pairings;
create policy "liberados" on public.device_pairings for all to authenticated using (private.is_allowed()) with check (private.is_allowed());

-- Token de cada PC (hash). Quem lê/escreve é só a Edge Function "agent" (chave de serviço, fora do navegador).
-- O painel pode ver quais PCs têm acesso e revogar (apagar).
create table if not exists public.device_tokens (
  device_id text primary key references public.devices (id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now()
);
alter table public.device_tokens enable row level security;
drop policy if exists "liberados veem" on public.device_tokens;
drop policy if exists "liberados revogam" on public.device_tokens;
create policy "liberados veem" on public.device_tokens for select to authenticated using (private.is_allowed());
create policy "liberados revogam" on public.device_tokens for delete to authenticated using (private.is_allowed());

-- Progresso e registro das tarefas
alter table public.jobs add column if not exists progress smallint not null default 0 check (progress between 0 and 100);
alter table public.jobs add column if not exists claimed_by text;
alter table public.jobs add column if not exists started_at timestamptz;
alter table public.jobs add column if not exists finished_at timestamptz;
alter table public.jobs add column if not exists log text;

-- Arquivos gerados pelos PCs (modelos .glb, prévias .png, vídeos .mp4) — bucket privado
insert into storage.buckets (id, name, public, file_size_limit)
values ('resultados', 'resultados', false, 209715200)
on conflict (id) do nothing;
drop policy if exists "liberados leem resultados" on storage.objects;
create policy "liberados leem resultados" on storage.objects for select to authenticated using (bucket_id = 'resultados' and private.is_allowed());
drop policy if exists "liberados apagam resultados" on storage.objects;
create policy "liberados apagam resultados" on storage.objects for delete to authenticated using (bucket_id = 'resultados' and private.is_allowed());

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'devices') then
    alter publication supabase_realtime add table public.devices;
  end if;
end $$;
