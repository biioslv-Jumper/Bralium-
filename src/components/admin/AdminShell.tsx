'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import {
  ExternalLink,
  FolderKanban,
  Home,
  LayoutDashboard,
  Layers,
  LogOut,
  Mail,
  Menu,
  MessageSquareQuote,
  ReceiptText,
  Settings,
  UserCircle,
  X,
} from 'lucide-react';
import { logout } from '@/app/admin/actions/auth';
import { cn } from '@/lib/utils';

const NAV = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: '/admin/projetos', label: 'Projetos / Parcerias', icon: FolderKanban },
  { href: '/admin/servicos', label: 'Serviços', icon: Layers },
  { href: '/admin/orcamentos', label: 'Orçamentos', icon: ReceiptText, badge: 'quotes' as const },
  { href: '/admin/mensagens', label: 'Mensagens', icon: Mail, badge: 'messages' as const },
  { href: '/admin/depoimentos', label: 'Depoimentos', icon: MessageSquareQuote },
  { href: '/admin/home', label: 'Página inicial', icon: Home },
  { href: '/admin/configuracoes', label: 'Configurações', icon: Settings },
  { href: '/admin/conta', label: 'Minha conta', icon: UserCircle },
];

export function AdminShell({
  children,
  companyName,
  userLabel,
  counts,
}: {
  children: ReactNode;
  companyName: string;
  userLabel: string;
  counts: { quotes: number; messages: number };
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);

  const isActive = (href: string, exact?: boolean) => (exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-3 border-b border-white/[0.06] px-5">
        <Image src="/brand/mark.png" alt="" width={32} height={32} className="h-8 w-8 rounded-lg" />
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-bold tracking-wider text-white">{companyName}</p>
          <p className="text-[11px] uppercase tracking-wider text-zinc-500">Painel administrativo</p>
        </div>
      </div>
      <nav aria-label="Painel" className="flex-1 space-y-0.5 overflow-y-auto p-3">
        {NAV.map(({ href, label, icon: Icon, exact, badge }) => {
          const n = badge ? counts[badge] : 0;
          return (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href, exact) ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                isActive(href, exact) ? 'bg-brand-500/15 text-white ring-1 ring-inset ring-brand-500/30' : 'text-zinc-400 hover:bg-white/5 hover:text-white',
              )}
            >
              <Icon className={cn('h-[18px] w-[18px]', isActive(href, exact) ? 'text-brand-300' : '')} />
              <span className="flex-1">{label}</span>
              {n > 0 && <span className="rounded-full bg-brand-500 px-2 py-0.5 text-[11px] font-bold text-white">{n}</span>}
            </Link>
          );
        })}
      </nav>
      <div className="space-y-1 border-t border-white/[0.06] p-3">
        <Link href="/" target="_blank" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-zinc-400 hover:bg-white/5 hover:text-white">
          <ExternalLink className="h-[18px] w-[18px]" /> Ver site
        </Link>
        <form action={logout}>
          <button type="submit" className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-zinc-400 hover:bg-rose-500/10 hover:text-rose-300">
            <LogOut className="h-[18px] w-[18px]" /> Sair
          </button>
        </form>
        <p className="truncate px-3 pt-2 text-xs text-zinc-600" title={userLabel}>
          {userLabel}
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-ink-950">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-white/[0.06] bg-ink-900 lg:block">{sidebar}</aside>

      {open && <div className="fixed inset-0 z-40 bg-black/70 lg:hidden" onClick={() => setOpen(false)} aria-hidden />}
      <aside
        className={cn('fixed inset-y-0 left-0 z-50 w-72 border-r border-white/[0.06] bg-ink-900 transition-transform lg:hidden', open ? 'translate-x-0' : '-translate-x-full')}
        aria-hidden={!open}
      >
        <button onClick={() => setOpen(false)} className="absolute right-3 top-4 rounded-lg p-1.5 text-zinc-400 hover:text-white" aria-label="Fechar menu">
          <X className="h-5 w-5" />
        </button>
        {sidebar}
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-white/[0.06] bg-ink-950/85 px-4 backdrop-blur lg:hidden">
          <button onClick={() => setOpen(true)} className="rounded-lg p-2 text-zinc-300 ring-1 ring-white/10" aria-label="Abrir menu">
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-display text-sm font-bold tracking-wider text-white">{companyName} · Admin</span>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">{children}</main>
      </div>
    </div>
  );
}
