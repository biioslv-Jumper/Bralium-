-- =====================================================================
-- BRALIUM — Schema principal
-- Tabelas, relacionamentos, índices, triggers e funções auxiliares.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- Função utilitária: atualiza updated_at automaticamente
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- PROFILES — 1:1 com auth.users. Base para múltiplos administradores,
-- níveis de permissão e futura área do cliente.
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  username text unique,
  full_name text,
  avatar_url text,
  role text not null default 'client'
    check (role in ('admin', 'editor', 'client')),
  must_change_password boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (username is null or username ~ '^[A-Za-z0-9_.-]{3,40}$')
);

create unique index if not exists profiles_username_lower_idx
  on public.profiles (lower(username));

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Cria o profile automaticamente quando um usuário é criado no Auth.
-- O papel (role) NUNCA vem do cliente: todo usuário novo nasce 'client'.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', null)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Funções de autorização (usadas pelas políticas RLS)
-- ---------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  );
$$;

-- "staff" = admin ou editor (preparado para níveis de permissão futuros)
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('admin', 'editor')
  );
$$;

-- Impede que um usuário comum altere o próprio papel.
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
-- SECURITY INVOKER (padrão): current_user reflete o papel de quem executa.
set search_path = ''
as $$
begin
  -- SQL Editor (postgres) e service_role podem alterar; usuários do app só se forem admin.
  if new.role is distinct from old.role
     and current_user in ('authenticated', 'anon')
     and not public.is_admin() then
    raise exception 'Sem permissão para alterar o papel do usuário.';
  end if;
  return new;
end;
$$;

create trigger profiles_protect_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- ---------------------------------------------------------------------
-- SITE SETTINGS — linha única (id = 1) com todas as configurações
-- ---------------------------------------------------------------------
create table if not exists public.site_settings (
  id smallint primary key default 1 check (id = 1),
  company_name text not null default 'BRALIUM',
  tagline text default 'Web & Digital',
  logo_url text,
  logo_mark_url text,
  favicon_url text,
  phone text,
  whatsapp text,
  email text,
  address text,
  city text,
  business_hours text,
  -- Textos institucionais
  about_title text,
  about_text text,
  mission text,
  vision text,
  company_values text,
  footer_text text,
  solutions_title text,
  solutions_text text,
  -- SEO
  site_url text,
  seo_title text,
  seo_description text,
  seo_keywords text,
  og_image_url text,
  -- Página de parcerias
  partners_page_enabled boolean not null default true,
  partners_page_title text not null default 'Parcerias',
  partners_page_subtitle text,
  -- Metadados extras / expansão futura
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create trigger site_settings_updated_at
  before update on public.site_settings
  for each row execute function public.set_updated_at();

-- Usado pela RLS de projetos: se a página estiver desativada,
-- nenhum projeto é exposto publicamente (aplicado no BANCO).
create or replace function public.partners_enabled()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select s.partners_page_enabled from public.site_settings s where s.id = 1), false);
$$;

-- ---------------------------------------------------------------------
-- SOCIAL LINKS
-- ---------------------------------------------------------------------
create table if not exists public.social_links (
  id uuid primary key default gen_random_uuid(),
  platform text not null,          -- instagram, linkedin, facebook, youtube, github, tiktok, x, whatsapp, outro
  label text,
  url text not null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger social_links_updated_at
  before update on public.social_links
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- HOMEPAGE SECTIONS — seções da Home ativáveis + textos editáveis
-- ---------------------------------------------------------------------
create table if not exists public.homepage_sections (
  key text primary key
    check (key in ('hero','services','differentials','partners','featured_projects','testimonials','cta','contact')),
  label text not null,
  title text,
  subtitle text,
  content jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);

create trigger homepage_sections_updated_at
  before update on public.homepage_sections
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- SERVICE CATEGORIES / SERVICES
-- ---------------------------------------------------------------------
create table if not exists public.service_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  icon text default 'Layers',
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger service_categories_updated_at
  before update on public.service_categories
  for each row execute function public.set_updated_at();

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.service_categories (id) on delete set null,
  name text not null,
  slug text not null unique,
  short_description text,
  description text,
  icon text default 'Sparkles',
  image_url text,
  price numeric(12, 2) check (price is null or price >= 0),
  price_label text,              -- ex.: "A partir de", "Sob consulta"
  is_featured boolean not null default false,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists services_category_idx on public.services (category_id);
create index if not exists services_active_idx on public.services (is_active, sort_order);

create trigger services_updated_at
  before update on public.services
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- PROJECTS / PROJECT IMAGES (Parcerias / Trabalhos realizados)
-- ---------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  client_name text,
  client_logo_url text,
  category text,
  short_description text,
  description text,
  result text,
  cover_url text,
  project_url text,
  technologies text[] not null default '{}',
  project_date date,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_active_idx on public.projects (is_active, is_featured, sort_order);

create trigger projects_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

create table if not exists public.project_images (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  image_url text not null,
  caption text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists project_images_project_idx on public.project_images (project_id, sort_order);

-- ---------------------------------------------------------------------
-- TESTIMONIALS
-- ---------------------------------------------------------------------
create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  company text,
  role text,
  photo_url text,
  content text not null,
  rating smallint not null default 5 check (rating between 1 and 5),
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger testimonials_updated_at
  before update on public.testimonials
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- QUOTES (Solicitações de orçamento)
-- ---------------------------------------------------------------------
create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  company text check (company is null or char_length(company) <= 160),
  email text not null check (char_length(email) <= 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  whatsapp text check (whatsapp is null or char_length(whatsapp) <= 30),
  service_id uuid references public.services (id) on delete set null,
  service_name text check (service_name is null or char_length(service_name) <= 200),
  description text not null check (char_length(description) between 10 and 5000),
  budget_range text check (budget_range is null or char_length(budget_range) <= 100),
  deadline text check (deadline is null or char_length(deadline) <= 100),
  status text not null default 'novo'
    check (status in ('novo','em_analise','contatado','em_negociacao','aprovado','recusado','finalizado')),
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists quotes_status_idx on public.quotes (status, created_at desc);

create trigger quotes_updated_at
  before update on public.quotes
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- CONTACT MESSAGES
-- ---------------------------------------------------------------------
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  email text not null check (char_length(email) <= 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  whatsapp text check (whatsapp is null or char_length(whatsapp) <= 30),
  subject text check (subject is null or char_length(subject) <= 200),
  message text not null check (char_length(message) between 5 and 5000),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists contact_messages_read_idx on public.contact_messages (is_read, created_at desc);

-- ---------------------------------------------------------------------
-- Busca do e-mail a partir do nome de usuário (login por "usuário").
-- Executável apenas pelo service_role (servidor). Nunca exposto ao anon.
-- ---------------------------------------------------------------------
create or replace function public.email_for_username(p_username text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.email from public.profiles p where lower(p.username) = lower(p_username) limit 1;
$$;

revoke all on function public.email_for_username(text) from public, anon, authenticated;
grant execute on function public.email_for_username(text) to service_role;
