-- Rafa AI — memória de longo prazo (preferências, fatos, procedimentos, projetos e o que aprendeu pesquisando).
-- Cada pessoa só vê e mexe nas próprias memórias. Busca por palavras em português (sem custo de IA).
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  owner text not null default lower(coalesce(auth.jwt() ->> 'email', '')),
  kind text not null default 'fato' check (kind in ('preferencia', 'fato', 'procedimento', 'projeto', 'pesquisa')),
  content text not null check (char_length(content) between 1 and 4000),
  source text not null default 'chat' check (source in ('chat', 'pesquisa', 'anexo', 'manual')),
  ref text check (ref is null or char_length(ref) <= 2000),
  confidence real not null default 0.8 check (confidence between 0 and 1),
  uses integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_used_at timestamptz,
  expires_at timestamptz,
  fts tsvector generated always as (to_tsvector('portuguese', content)) stored
);
create index if not exists memories_fts on public.memories using gin (fts);
create index if not exists memories_owner on public.memories (owner, updated_at desc);
-- sem duplicatas: o mesmo texto (ignorando maiúsculas e espaços) não entra duas vezes
create unique index if not exists memories_dedup on public.memories (owner, md5(lower(regexp_replace(content, '\s+', ' ', 'g'))));

alter table public.memories enable row level security;
drop policy if exists "dono" on public.memories;
create policy "dono" on public.memories for all to authenticated
  using (private.is_allowed() and owner = lower(coalesce(auth.jwt() ->> 'email', '')))
  with check (private.is_allowed() and owner = lower(coalesce(auth.jwt() ->> 'email', '')));

-- busca: qualquer palavra da pergunta (OU), mais relevantes primeiro; ignora memórias vencidas
create or replace function public.memory_search(q text, n integer default 6)
returns setof public.memories language sql stable security invoker set search_path = public as $$
  with t as (
    select to_tsquery('portuguese', string_agg(quote_literal(w) || ':*', ' | ')) as query
    from unnest(regexp_split_to_array(lower(left(coalesce(q, ''), 300)), '[^[:alnum:]À-ÿ]+')) as w
    where char_length(w) >= 3
  )
  select m.* from public.memories m, t
  where t.query is not null and m.fts @@ t.query and (m.expires_at is null or m.expires_at > now())
  order by ts_rank(m.fts, t.query) * m.confidence desc, m.updated_at desc
  limit least(greatest(coalesce(n, 6), 1), 20);
$$;
revoke all on function public.memory_search(text, integer) from public, anon;
grant execute on function public.memory_search(text, integer) to authenticated;
