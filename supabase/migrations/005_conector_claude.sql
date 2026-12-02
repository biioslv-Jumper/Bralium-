-- Rafa AI — chaves do conector MCP (Claude usa a sua ferramenta). Só o hash fica guardado; revogável no painel.
create table if not exists public.mcp_keys (
  id uuid primary key default gen_random_uuid(),
  key_hash text not null unique,
  label text not null default 'Claude',
  created_by text default (auth.jwt() ->> 'email'),
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked boolean not null default false
);
alter table public.mcp_keys enable row level security;
drop policy if exists "liberados" on public.mcp_keys;
create policy "liberados" on public.mcp_keys for all to authenticated using (private.is_allowed()) with check (private.is_allowed());
