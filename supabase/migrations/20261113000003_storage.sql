-- =====================================================================
-- BRALIUM — Supabase Storage
-- Bucket público "media" (leitura pública via URL), escrita só por admin.
-- Limite de tamanho e tipos permitidos aplicados pelo próprio Supabase.
--
-- Estrutura de pastas:
--   media/branding/      logos e favicon
--   media/home/          banners e imagens da Home
--   media/services/      imagens de serviços
--   media/projects/      capas e logos de clientes
--   media/gallery/       galerias dos projetos
--   media/testimonials/  fotos de depoimentos
--   media/seo/           imagens Open Graph
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media',
  'media',
  true,
  5242880, -- 5 MB
  array['image/jpeg','image/png','image/webp','image/gif','image/avif','image/x-icon','image/vnd.microsoft.icon']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Leitura pública (necessária para listar/baixar via API; URLs públicas já funcionam)
create policy "media: leitura pública"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'media');

create policy "media: admin envia"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'media'
    and (select public.is_admin())
    and (storage.foldername(name))[1] in ('branding','home','services','projects','gallery','testimonials','seo')
  );

create policy "media: admin atualiza"
  on storage.objects for update to authenticated
  using (bucket_id = 'media' and (select public.is_admin()))
  with check (bucket_id = 'media' and (select public.is_admin()));

create policy "media: admin exclui"
  on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));
