import 'server-only';
import { cache } from 'react';
import { createPublicClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import type {
  HomeSection,
  HomeSectionKey,
  Project,
  Service,
  ServiceCategory,
  SiteSettings,
  SocialLink,
  Testimonial,
} from '@/types';

/**
 * Consultas de conteúdo público. Usam o cliente anônimo, portanto a RLS
 * só retorna registros ativos (e projetos apenas se Parcerias estiver ativa).
 */

const FALLBACK_SETTINGS: SiteSettings = {
  id: 1,
  company_name: 'BRALIUM',
  tagline: 'Web & Digital',
  logo_url: null,
  logo_mark_url: null,
  favicon_url: null,
  phone: null,
  whatsapp: null,
  email: null,
  address: null,
  city: null,
  business_hours: null,
  about_title: null,
  about_text: null,
  mission: null,
  vision: null,
  company_values: null,
  footer_text: null,
  solutions_title: null,
  solutions_text: null,
  site_url: null,
  seo_title: null,
  seo_description: null,
  seo_keywords: null,
  og_image_url: null,
  partners_page_enabled: false,
  partners_page_title: 'Parcerias',
  partners_page_subtitle: null,
  extra: {},
  updated_at: new Date(0).toISOString(),
};

function client() {
  return isSupabaseConfigured ? createPublicClient() : null;
}

export const getSiteSettings = cache(async (): Promise<SiteSettings> => {
  const supabase = client();
  if (!supabase) return FALLBACK_SETTINGS;
  const { data, error } = await supabase.from('site_settings').select('*').eq('id', 1).maybeSingle();
  if (error) console.error('[site_settings]', error.message);
  return (data as SiteSettings | null) ?? FALLBACK_SETTINGS;
});

export const getSocialLinks = cache(async (): Promise<SocialLink[]> => {
  const supabase = client();
  if (!supabase) return [];
  const { data } = await supabase.from('social_links').select('*').eq('is_active', true).order('sort_order');
  return (data as SocialLink[] | null) ?? [];
});

export const getHomeSections = cache(async (): Promise<Partial<Record<HomeSectionKey, HomeSection>>> => {
  const supabase = client();
  if (!supabase) return {};
  const { data } = await supabase.from('homepage_sections').select('*').eq('is_active', true).order('sort_order');
  const map: Partial<Record<HomeSectionKey, HomeSection>> = {};
  for (const s of (data as HomeSection[] | null) ?? []) map[s.key] = s;
  return map;
});

export const getHomeSection = cache(async (key: HomeSectionKey) => (await getHomeSections())[key] ?? null);

export const getCategories = cache(async (): Promise<ServiceCategory[]> => {
  const supabase = client();
  if (!supabase) return [];
  const { data } = await supabase.from('service_categories').select('*').eq('is_active', true).order('sort_order');
  return (data as ServiceCategory[] | null) ?? [];
});

export const getServices = cache(async (): Promise<Service[]> => {
  const supabase = client();
  if (!supabase) return [];
  const { data } = await supabase
    .from('services')
    .select('*, category:service_categories(id, name, slug)')
    .eq('is_active', true)
    .order('sort_order');
  return (data as Service[] | null) ?? [];
});

export async function getFeaturedServices(limit = 6) {
  const services = await getServices();
  const featured = services.filter((s) => s.is_featured);
  return (featured.length ? featured : services).slice(0, limit);
}

export const getServiceBySlug = cache(async (slug: string): Promise<Service | null> => {
  const supabase = client();
  if (!supabase) return null;
  const { data } = await supabase
    .from('services')
    .select('*, category:service_categories(id, name, slug)')
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle();
  return (data as Service | null) ?? null;
});

/** Categorias ativas com seus serviços ativos (categorias vazias são omitidas). */
export async function getCatalog() {
  const [categories, services] = await Promise.all([getCategories(), getServices()]);
  const grouped = categories
    .map((c) => ({ ...c, services: services.filter((s) => s.category_id === c.id) }))
    .filter((c) => c.services.length > 0);
  const uncategorized = services.filter((s) => !s.category_id || !categories.some((c) => c.id === s.category_id));
  return { grouped, uncategorized };
}

export const getProjects = cache(async (): Promise<Project[]> => {
  const settings = await getSiteSettings();
  if (!settings.partners_page_enabled) return [];
  const supabase = client();
  if (!supabase) return [];
  const { data } = await supabase
    .from('projects')
    .select('*')
    .eq('is_active', true)
    .order('is_featured', { ascending: false })
    .order('sort_order')
    .order('project_date', { ascending: false, nullsFirst: false });
  return (data as Project[] | null) ?? [];
});

export const getProjectBySlug = cache(async (slug: string): Promise<Project | null> => {
  const settings = await getSiteSettings();
  if (!settings.partners_page_enabled) return null;
  const supabase = client();
  if (!supabase) return null;
  const { data } = await supabase
    .from('projects')
    .select('*, images:project_images(*)')
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle();
  const project = data as Project | null;
  if (project?.images) project.images.sort((a, b) => a.sort_order - b.sort_order);
  return project ?? null;
});

export const getTestimonials = cache(async (): Promise<Testimonial[]> => {
  const supabase = client();
  if (!supabase) return [];
  const { data } = await supabase.from('testimonials').select('*').eq('is_active', true).order('sort_order');
  return (data as Testimonial[] | null) ?? [];
});
