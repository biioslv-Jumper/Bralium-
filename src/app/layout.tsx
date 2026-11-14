import type { Metadata, Viewport } from 'next';
import { Inter, Sora } from 'next/font/google';
import { ToastProvider } from '@/components/ui/Toast';
import { getSiteSettings } from '@/lib/data/public';
import { SITE_URL } from '@/lib/env';
import { splitList } from '@/lib/utils';
import './globals.css';

const sans = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const display = Sora({ subsets: ['latin'], variable: '--font-display', display: 'swap', weight: ['500', '600', '700', '800'] });

export const viewport: Viewport = {
  themeColor: '#07060a',
  colorScheme: 'dark',
};

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSiteSettings();
  const base = s.site_url || SITE_URL;
  const title = s.seo_title || s.company_name;
  const description = s.seo_description || `${s.company_name} — soluções digitais para empresas.`;
  const ogImage = s.og_image_url || '/brand/og-default.jpg';
  return {
    metadataBase: new URL(base),
    title: { default: title, template: `%s | ${s.company_name}` },
    description,
    keywords: splitList(s.seo_keywords),
    applicationName: s.company_name,
    alternates: { canonical: '/' },
    openGraph: {
      type: 'website',
      locale: 'pt_BR',
      siteName: s.company_name,
      title,
      description,
      images: [{ url: ogImage, width: 1200, height: 630, alt: s.company_name }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [ogImage] },
    icons: s.favicon_url ? { icon: s.favicon_url, shortcut: s.favicon_url, apple: s.favicon_url } : undefined,
    robots: { index: true, follow: true },
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${sans.variable} ${display.variable}`}>
      <body className="min-h-dvh">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
