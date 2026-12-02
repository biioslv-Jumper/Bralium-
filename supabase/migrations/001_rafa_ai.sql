-- Rafa AI — banco de dados (Supabase / Postgres)
-- Só os e-mails liberados em allowed_emails conseguem ler/escrever (você e seu amigo).

create table if not exists public.allowed_emails (
  email text primary key,
  role text not null default 'admin' check (role in ('admin', 'membro')),
  created_at timestamptz not null default now()
);
alter table public.allowed_emails enable row level security;

create or replace function public.is_allowed() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.allowed_emails where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
revoke all on function public.is_allowed() from public;
grant execute on function public.is_allowed() to authenticated;

create policy "liberados leem a lista" on public.allowed_emails for select to authenticated using (public.is_allowed());

-- PCs e aparelhos conectados
create table if not exists public.devices (
  id text primary key,
  name text not null,
  kind text not null default 'pc' check (kind in ('pc', 'celular', 'navegador', 'servidor')),
  roles text[] not null default '{}',
  specs jsonb not null default '{}',
  status text not null default 'offline',
  last_seen timestamptz,
  owner_email text default (auth.jwt() ->> 'email')
);

-- Cada ação de IA e a avaliação dela (👍/👎, motivos, correções)
create table if not exists public.learning_events (
  id uuid primary key default gen_random_uuid(),
  user_email text not null default (auth.jwt() ->> 'email'),
  device_id text,
  app text not null default 'rafa-studio',
  at timestamptz not null default now(),
  mode text not null,
  prompt text not null,
  summary text,
  rating smallint check (rating in (-1, 1)),
  tags text[] not null default '{}',
  note text,
  corrections jsonb not null default '[]',
  local_key text unique
);
create index if not exists learning_events_at on public.learning_events (at desc);

-- Preferências aprendidas (estado atual) + histórico de mudanças
create table if not exists public.learned_rules (
  user_email text not null default (auth.jwt() ->> 'email'),
  key text not null,
  label text not null,
  value double precision not null,
  n integer not null default 1,
  explicit boolean not null default false,
  active boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_email, key)
);
create table if not exists public.rule_history (
  id bigint generated always as identity primary key,
  user_email text not null,
  key text not null,
  label text not null,
  value double precision,
  active boolean,
  at timestamptz not null default now()
);
create or replace function public.log_rule_change() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.label is distinct from old.label or new.active is distinct from old.active then
    insert into public.rule_history (user_email, key, label, value, active) values (new.user_email, new.key, new.label, new.value, new.active);
  end if;
  return new;
end $$;
drop trigger if exists learned_rules_history on public.learned_rules;
create trigger learned_rules_history after insert or update on public.learned_rules for each row execute function public.log_rule_change();

-- Treinos nos PCs (quanto tempo ficou aprendendo)
create table if not exists public.training_runs (
  id uuid primary key default gen_random_uuid(),
  device_id text,
  model text not null,
  kind text not null default 'lora-texto',
  status text not null default 'executando' check (status in ('agendado', 'executando', 'concluido', 'erro', 'cancelado')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  duration_s integer generated always as (case when finished_at is null then null else extract(epoch from finished_at - started_at)::integer end) stored,
  dataset_size integer,
  metrics jsonb not null default '{}',
  notes text
);

-- Registro de mudanças (app, modelo, regras, deploys)
create table if not exists public.changes (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  kind text not null check (kind in ('app', 'modelo', 'regra', 'deploy', 'treino', 'pc')),
  title text not null,
  details text,
  author text default (auth.jwt() ->> 'email')
);

-- Sugestões (automáticas ou manuais)
create table if not exists public.suggestions (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  source text not null default 'auto' check (source in ('auto', 'treino', 'manual', 'claude')),
  fingerprint text unique,
  title text not null,
  details text,
  status text not null default 'aberta' check (status in ('aberta', 'aceita', 'ignorada'))
);

-- Fila de tarefas para os PCs (vídeo, 3D, comandos) — ações arriscadas exigem confirmação
create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email'),
  device_id text,
  kind text not null,
  payload jsonb not null default '{}',
  needs_confirmation boolean not null default false,
  confirmed_at timestamptz,
  status text not null default 'pendente' check (status in ('pendente', 'aguardando_confirmacao', 'executando', 'feito', 'erro', 'cancelado')),
  result jsonb,
  updated_at timestamptz not null default now()
);

-- RLS: só e-mails liberados
do $$
declare t text;
begin
  foreach t in array array['devices', 'learning_events', 'learned_rules', 'rule_history', 'training_runs', 'changes', 'suggestions', 'jobs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "liberados" on public.%I', t);
    execute format('create policy "liberados" on public.%I for all to authenticated using (public.is_allowed()) with check (public.is_allowed())', t);
  end loop;
end $$;

-- Tempo real para o painel
alter publication supabase_realtime add table public.jobs, public.training_runs, public.learning_events;
