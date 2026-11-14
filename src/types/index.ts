// Tipos das tabelas do Supabase (espelham supabase/migrations).
// Dica: para tipos 100% gerados, rode `npx supabase gen types typescript`.

export type Role = 'admin' | 'editor' | 'client';

export interface Profile {
  id: string;
  email: string | null;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  role: Role;
  must_change_password: boolean;
  created_at: string;
  updated_at: string;
}

export interface SiteSettings {
  id: number;
  company_name: string;
  tagline: string | null;
  logo_url: string | null;
  logo_mark_url: string | null;
  favicon_url: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  business_hours: string | null;
  about_title: string | null;
  about_text: string | null;
  mission: string | null;
  vision: string | null;
  company_values: string | null;
  footer_text: string | null;
  solutions_title: string | null;
  solutions_text: string | null;
  site_url: string | null;
  seo_title: string | null;
  seo_description: string | null;
  seo_keywords: string | null;
  og_image_url: string | null;
  partners_page_enabled: boolean;
  partners_page_title: string;
  partners_page_subtitle: string | null;
  extra: Record<string, unknown>;
  updated_at: string;
}

export interface SocialLink {
  id: string;
  platform: string;
  label: string | null;
  url: string;
  sort_order: number;
  is_active: boolean;
}

export type HomeSectionKey =
  | 'hero'
  | 'services'
  | 'differentials'
  | 'partners'
  | 'featured_projects'
  | 'testimonials'
  | 'cta'
  | 'contact';

export interface DifferentialItem {
  icon: string;
  title: string;
  description: string;
}

export interface HomeSectionContent {
  badge?: string;
  primary_label?: string;
  primary_href?: string;
  secondary_label?: string;
  secondary_href?: string;
  image_url?: string;
  stats?: { value: string; label: string }[];
  items?: DifferentialItem[];
  limit?: number;
  button_label?: string;
  button_href?: string;
}

export interface HomeSection {
  key: HomeSectionKey;
  label: string;
  title: string | null;
  subtitle: string | null;
  content: HomeSectionContent;
  is_active: boolean;
  sort_order: number;
  updated_at: string;
}

export interface ServiceCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface Service {
  id: string;
  category_id: string | null;
  name: string;
  slug: string;
  short_description: string | null;
  description: string | null;
  icon: string | null;
  image_url: string | null;
  price: number | null;
  price_label: string | null;
  is_featured: boolean;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  category?: Pick<ServiceCategory, 'id' | 'name' | 'slug'> | null;
}

export interface ProjectImage {
  id: string;
  project_id: string;
  image_url: string;
  caption: string | null;
  sort_order: number;
}

export interface Project {
  id: string;
  title: string;
  slug: string;
  client_name: string | null;
  client_logo_url: string | null;
  category: string | null;
  short_description: string | null;
  description: string | null;
  result: string | null;
  cover_url: string | null;
  project_url: string | null;
  technologies: string[];
  project_date: string | null;
  is_featured: boolean;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
  images?: ProjectImage[];
}

export interface Testimonial {
  id: string;
  name: string;
  company: string | null;
  role: string | null;
  photo_url: string | null;
  content: string;
  rating: number;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export type QuoteStatus =
  | 'novo'
  | 'em_analise'
  | 'contatado'
  | 'em_negociacao'
  | 'aprovado'
  | 'recusado'
  | 'finalizado';

export interface Quote {
  id: string;
  name: string;
  company: string | null;
  email: string;
  whatsapp: string | null;
  service_id: string | null;
  service_name: string | null;
  description: string;
  budget_range: string | null;
  deadline: string | null;
  status: QuoteStatus;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  whatsapp: string | null;
  subject: string | null;
  message: string;
  is_read: boolean;
  created_at: string;
}

/** Resultado padrão das Server Actions (consumido pelos formulários). */
export interface ActionResult {
  ok: boolean;
  message?: string;
  errors?: Record<string, string>;
  redirectTo?: string;
}
