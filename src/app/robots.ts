import type { MetadataRoute } from 'next';
import { getSiteSettings } from '@/lib/data/public';
import { SITE_URL } from '@/lib/env';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const settings = await getSiteSettings();
  const base = (settings.site_url || SITE_URL).replace(/\/$/, '');
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/auth'] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
