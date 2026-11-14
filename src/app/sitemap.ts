import type { MetadataRoute } from 'next';
import { getProjects, getServices, getSiteSettings } from '@/lib/data/public';
import { SITE_URL } from '@/lib/env';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [settings, services, projects] = await Promise.all([getSiteSettings(), getServices(), getProjects()]);
  const base = (settings.site_url || SITE_URL).replace(/\/$/, '');
  const now = new Date();

  const pages = ['', '/servicos', '/solucoes', '/sobre', '/contato', '/orcamento', ...(settings.partners_page_enabled ? ['/parcerias'] : [])];

  return [
    ...pages.map((p) => ({ url: `${base}${p}`, lastModified: now, changeFrequency: 'weekly' as const, priority: p === '' ? 1 : 0.8 })),
    ...services.map((s) => ({ url: `${base}/servicos/${s.slug}`, lastModified: new Date(s.created_at), priority: 0.6 })),
    ...projects.map((p) => ({ url: `${base}/parcerias/${p.slug}`, lastModified: new Date(p.updated_at), priority: 0.6 })),
  ];
}
