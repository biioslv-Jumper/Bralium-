import Link from 'next/link';
import { Mail, MapPin, Phone, Clock } from 'lucide-react';
import { SocialIcon } from '@/lib/icons';
import { whatsappLink } from '@/lib/utils';
import type { SiteSettings, SocialLink } from '@/types';
import type { NavItem } from './Header';
import { Logo } from './Logo';

export function Footer({ settings, social, nav }: { settings: SiteSettings; social: SocialLink[]; nav: NavItem[] }) {
  const wa = whatsappLink(settings.whatsapp);
  const year = new Date().getFullYear();
  return (
    <footer className="relative mt-auto overflow-hidden border-t border-white/[0.06] bg-ink-950">
      <div className="glow-line -left-1/4 top-0 opacity-40" aria-hidden />
      <div className="container grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-4 lg:col-span-2">
          <Logo name={settings.company_name} logoUrl={settings.logo_url} markUrl={settings.logo_mark_url} />
          {settings.footer_text && <p className="max-w-md text-sm leading-relaxed text-zinc-400">{settings.footer_text}</p>}
          {social.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label="Redes sociais">
              {social.map((s) => (
                <li key={s.id}>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.label ?? s.platform}
                    className="grid h-10 w-10 place-items-center rounded-xl bg-white/5 text-zinc-300 ring-1 ring-white/10 transition hover:bg-brand-500/20 hover:text-white"
                  >
                    <SocialIcon platform={s.platform} className="h-4 w-4" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-white">Navegação</h2>
          <ul className="space-y-2.5 text-sm">
            {nav.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="text-zinc-400 transition hover:text-white">
                  {n.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/orcamento" className="text-brand-300 transition hover:text-brand-200">
                Solicitar orçamento
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-white">Contato</h2>
          <ul className="space-y-3 text-sm text-zinc-400">
            {settings.email && (
              <li className="flex gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
                <a href={`mailto:${settings.email}`} className="break-all hover:text-white">
                  {settings.email}
                </a>
              </li>
            )}
            {settings.phone && (
              <li className="flex gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
                <a href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`} className="hover:text-white">
                  {settings.phone}
                </a>
              </li>
            )}
            {wa && settings.whatsapp && (
              <li className="flex gap-2.5">
                <SocialIcon platform="whatsapp" className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
                <a href={wa} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                  WhatsApp: {settings.whatsapp}
                </a>
              </li>
            )}
            {(settings.address || settings.city) && (
              <li className="flex gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
                <span>{[settings.address, settings.city].filter(Boolean).join(' — ')}</span>
              </li>
            )}
            {settings.business_hours && (
              <li className="flex gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
                <span>{settings.business_hours}</span>
              </li>
            )}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/[0.06]">
        <div className="container flex flex-col items-center justify-between gap-2 py-6 text-xs text-zinc-500 sm:flex-row">
          <p>
            © {year} {settings.company_name}. Todos os direitos reservados.
          </p>
          {settings.tagline && <p className="uppercase tracking-[0.3em]">{settings.tagline}</p>}
        </div>
      </div>
    </footer>
  );
}
