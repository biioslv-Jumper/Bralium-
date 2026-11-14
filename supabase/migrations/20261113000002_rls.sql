-- =====================================================================
-- BRALIUM — Row Level Security
-- Regra geral:
--   * Público (anon/authenticated) lê somente registros ativos/públicos.
--   * Somente administradores (profiles.role = 'admin') criam/editam/excluem.
--   * Formulários públicos (orçamento/contato) só podem INSERIR.
-- =====================================================================

alter table public.profiles           enable row level security;
alter table public.site_settings      enable row level security;
alter table public.social_links       enable row level security;
alter table public.homepage_sections  enable row level security;
alter table public.service_categories enable row level security;
alter table public.services           enable row level security;
alter table public.projects           enable row level security;
alter table public.project_images     enable row level security;
alter table public.testimonials       enable row level security;
alter table public.quotes             enable row level security;
alter table public.contact_messages   enable row level security;

-- ---------------------------------------------------------------------
-- PROFILES
-- ---------------------------------------------------------------------
create policy "profiles: usuário lê o próprio perfil"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy "profiles: usuário atualiza o próprio perfil"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()))
  with check (id = (select auth.uid()) or (select public.is_admin()));
-- (a troca de role é bloqueada pelo trigger profiles_protect_role)

-- ---------------------------------------------------------------------
-- SITE SETTINGS (leitura pública, escrita admin)
-- ---------------------------------------------------------------------
create policy "site_settings: leitura pública"
  on public.site_settings for select to anon, authenticated
  using (true);

create policy "site_settings: admin atualiza"
  on public.site_settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "site_settings: admin insere"
  on public.site_settings for insert to authenticated
  with check ((select public.is_admin()));

-- ---------------------------------------------------------------------
-- Macro para tabelas de conteúdo: leitura pública dos ativos + admin total
-- ---------------------------------------------------------------------

-- SOCIAL LINKS
create policy "social_links: leitura pública dos ativos"
  on public.social_links for select to anon, authenticated
  using (is_active or (select public.is_admin()));
create policy "social_links: admin insere" on public.social_links for insert to authenticated
  with check ((select public.is_admin()));
create policy "social_links: admin atualiza" on public.social_links for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "social_links: admin exclui" on public.social_links for delete to authenticated
  using ((select public.is_admin()));

-- HOMEPAGE SECTIONS
create policy "homepage_sections: leitura pública das ativas"
  on public.homepage_sections for select to anon, authenticated
  using (is_active or (select public.is_admin()));
create policy "homepage_sections: admin insere" on public.homepage_sections for insert to authenticated
  with check ((select public.is_admin()));
create policy "homepage_sections: admin atualiza" on public.homepage_sections for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- SERVICE CATEGORIES
create policy "service_categories: leitura pública das ativas"
  on public.service_categories for select to anon, authenticated
  using (is_active or (select public.is_admin()));
create policy "service_categories: admin insere" on public.service_categories for insert to authenticated
  with check ((select public.is_admin()));
create policy "service_categories: admin atualiza" on public.service_categories for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "service_categories: admin exclui" on public.service_categories for delete to authenticated
  using ((select public.is_admin()));

-- SERVICES
create policy "services: leitura pública dos ativos"
  on public.services for select to anon, authenticated
  using (is_active or (select public.is_admin()));
create policy "services: admin insere" on public.services for insert to authenticated
  with check ((select public.is_admin()));
create policy "services: admin atualiza" on public.services for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "services: admin exclui" on public.services for delete to authenticated
  using ((select public.is_admin()));

-- PROJECTS — públicos SOMENTE se ativos E a página de Parcerias estiver ativada
create policy "projects: leitura pública (ativos + página ativada)"
  on public.projects for select to anon, authenticated
  using ((is_active and (select public.partners_enabled())) or (select public.is_admin()));
create policy "projects: admin insere" on public.projects for insert to authenticated
  with check ((select public.is_admin()));
create policy "projects: admin atualiza" on public.projects for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "projects: admin exclui" on public.projects for delete to authenticated
  using ((select public.is_admin()));

-- PROJECT IMAGES — visíveis apenas se o projeto for público
create policy "project_images: leitura pública"
  on public.project_images for select to anon, authenticated
  using (
    (select public.is_admin())
    or exists (
      select 1 from public.projects p
      where p.id = project_images.project_id
        and p.is_active
        and (select public.partners_enabled())
    )
  );
create policy "project_images: admin insere" on public.project_images for insert to authenticated
  with check ((select public.is_admin()));
create policy "project_images: admin atualiza" on public.project_images for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "project_images: admin exclui" on public.project_images for delete to authenticated
  using ((select public.is_admin()));

-- TESTIMONIALS
create policy "testimonials: leitura pública dos ativos"
  on public.testimonials for select to anon, authenticated
  using (is_active or (select public.is_admin()));
create policy "testimonials: admin insere" on public.testimonials for insert to authenticated
  with check ((select public.is_admin()));
create policy "testimonials: admin atualiza" on public.testimonials for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "testimonials: admin exclui" on public.testimonials for delete to authenticated
  using ((select public.is_admin()));

-- QUOTES — público só insere (com status inicial); admin lê/edita/exclui
create policy "quotes: público envia solicitação"
  on public.quotes for insert to anon, authenticated
  with check (status = 'novo' and admin_notes is null);
create policy "quotes: admin lê" on public.quotes for select to authenticated
  using ((select public.is_admin()));
create policy "quotes: admin atualiza" on public.quotes for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "quotes: admin exclui" on public.quotes for delete to authenticated
  using ((select public.is_admin()));

-- CONTACT MESSAGES — público só insere; admin lê/edita/exclui
create policy "contact_messages: público envia mensagem"
  on public.contact_messages for insert to anon, authenticated
  with check (is_read = false);
create policy "contact_messages: admin lê" on public.contact_messages for select to authenticated
  using ((select public.is_admin()));
create policy "contact_messages: admin atualiza" on public.contact_messages for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "contact_messages: admin exclui" on public.contact_messages for delete to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------
-- Funções: execução apenas por quem precisa
-- ---------------------------------------------------------------------
revoke execute on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_staff() to anon, authenticated;
grant execute on function public.partners_enabled() to anon, authenticated;
