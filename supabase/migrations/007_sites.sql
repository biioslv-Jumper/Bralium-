-- 007: construtor de sites ("WordPress" do Rafa AI) + limite diário da IA para quem não está liberado.
-- Qualquer pessoa com conta cria os próprios sites; o público só vê o que está publicado.

create table if not exists public.sites (
  id uuid primary key default gen_random_uuid(),
  owner text not null default lower(coalesce(auth.jwt() ->> 'email', '')),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  title text not null check (char_length(title) between 1 and 120),
  description text check (description is null or char_length(description) <= 500),
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sites_owner on public.sites (owner);

create table if not exists public.site_pages (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites (id) on delete cascade,
  path text not null default '' check (path ~ '^[a-z0-9-]{0,40}$'),   -- '' = página inicial
  title text check (title is null or char_length(title) <= 120),
  html text not null check (char_length(html) between 1 and 300000),
  updated_at timestamptz not null default now(),
  unique (site_id, path)
);

create table if not exists public.site_posts (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{0,78}[a-z0-9]$'),
  title text not null check (char_length(title) between 1 and 200),
  content text not null check (char_length(content) between 1 and 100000),
  category text check (category is null or char_length(category) <= 60),
  status text not null default 'publicado' check (status in ('rascunho', 'publicado')),
  publish_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (site_id, slug)
);
create index if not exists site_posts_list on public.site_posts (site_id, publish_at desc);

alter table public.sites enable row level security;
alter table public.site_pages enable row level security;
alter table public.site_posts enable row level security;

create or replace function private.my_email() returns text language sql stable as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) $$;
create or replace function private.owns_site(s uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.sites where id = s and owner = private.my_email() and private.my_email() <> '')
$$;
create or replace function private.site_public(s uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.sites where id = s and published)
$$;
grant usage on schema private to anon, authenticated;
grant execute on function private.my_email(), private.owns_site(uuid), private.site_public(uuid) to anon, authenticated;

drop policy if exists "ver publicados ou meus" on public.sites;
create policy "ver publicados ou meus" on public.sites for select to anon, authenticated using (published or owner = private.my_email());
drop policy if exists "criar os meus" on public.sites;
create policy "criar os meus" on public.sites for insert to authenticated
  with check (owner = private.my_email() and private.my_email() <> '' and (select count(*) from public.sites s where s.owner = private.my_email()) < 20);
drop policy if exists "mudar os meus" on public.sites;
create policy "mudar os meus" on public.sites for update to authenticated using (owner = private.my_email()) with check (owner = private.my_email());
drop policy if exists "apagar os meus" on public.sites;
create policy "apagar os meus" on public.sites for delete to authenticated using (owner = private.my_email());

drop policy if exists "ver paginas" on public.site_pages;
create policy "ver paginas" on public.site_pages for select to anon, authenticated using (private.site_public(site_id) or private.owns_site(site_id));
drop policy if exists "dono mexe nas paginas" on public.site_pages;
create policy "dono mexe nas paginas" on public.site_pages for all to authenticated using (private.owns_site(site_id)) with check (private.owns_site(site_id));

drop policy if exists "ver posts" on public.site_posts;
create policy "ver posts" on public.site_posts for select to anon, authenticated
  using ((status = 'publicado' and publish_at <= now() and private.site_public(site_id)) or private.owns_site(site_id));
drop policy if exists "dono mexe nos posts" on public.site_posts;
create policy "dono mexe nos posts" on public.site_posts for all to authenticated using (private.owns_site(site_id)) with check (private.owns_site(site_id));

-- Limite diário da IA (só a função "cerebro", com a chave de serviço, mexe aqui)
create table if not exists public.ai_usage (
  owner text not null,
  day date not null default current_date,
  n integer not null default 0,
  primary key (owner, day)
);
alter table public.ai_usage enable row level security; -- sem políticas: o navegador não lê nem escreve

create or replace function public.ai_use(p_owner text, p_limit integer) returns integer
language plpgsql security definer set search_path = public as $$
declare used integer;
begin
  insert into public.ai_usage (owner, day, n) values (lower(p_owner), current_date, 1)
  on conflict (owner, day) do update set n = public.ai_usage.n + 1
  returning n into used;
  if used > p_limit then
    update public.ai_usage set n = n - 1 where owner = lower(p_owner) and day = current_date;
    return -1;
  end if;
  return p_limit - used; -- quantas ainda restam hoje
end $$;
revoke all on function public.ai_use(text, integer) from public, anon, authenticated;
grant execute on function public.ai_use(text, integer) to service_role;
