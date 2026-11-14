'use client';

import { Menu, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export interface NavItem {
  href: string;
  label: string;
}

export function Header({ logo, nav, ctaLabel = 'Solicitar orçamento' }: { logo: ReactNode; nav: NavItem[]; ctaLabel?: string }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
  }, [open]);

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-all duration-300',
        scrolled || open ? 'border-b border-white/[0.06] bg-ink-950/85 backdrop-blur-xl' : 'bg-transparent',
      )}
    >
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded-lg focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-white">
        Pular para o conteúdo
      </a>
      <div className="container flex h-16 items-center justify-between gap-6 lg:h-20">
        {logo}
        <nav aria-label="Principal" className="hidden items-center gap-1 lg:flex">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? 'page' : undefined}
              className={cn(
                'relative rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive(item.href) ? 'text-white' : 'text-zinc-400 hover:text-white',
              )}
            >
              {item.label}
              {isActive(item.href) && <span className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-brand-500" />}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <ButtonLink href="/orcamento" size="sm" className="hidden sm:inline-flex">
            {ctaLabel}
          </ButtonLink>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="grid h-10 w-10 place-items-center rounded-xl text-zinc-200 ring-1 ring-white/10 lg:hidden"
            aria-expanded={open}
            aria-controls="menu-mobile"
            aria-label={open ? 'Fechar menu' : 'Abrir menu'}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <div id="menu-mobile" className={cn('lg:hidden', open ? 'block' : 'hidden')}>
        <nav aria-label="Menu móvel" className="container flex h-[calc(100dvh-4rem)] flex-col gap-1 overflow-y-auto pb-8 pt-4">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'rounded-xl px-4 py-3.5 text-lg font-medium',
                isActive(item.href) ? 'bg-brand-500/10 text-white' : 'text-zinc-300 hover:bg-white/5',
              )}
            >
              {item.label}
            </Link>
          ))}
          <ButtonLink href="/orcamento" size="lg" className="mt-4">
            {ctaLabel}
          </ButtonLink>
        </nav>
      </div>
    </header>
  );
}
