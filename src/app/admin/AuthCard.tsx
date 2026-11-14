import Image from 'next/image';
import type { ReactNode } from 'react';

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-12">
      <div className="absolute inset-0 -z-10 bg-grid-faint [background-size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" aria-hidden />
      <div className="absolute left-1/2 top-1/3 -z-10 h-96 w-96 -translate-x-1/2 rounded-full bg-brand-600/25 blur-[120px]" aria-hidden />
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <Image src="/brand/mark.png" alt="" width={56} height={56} className="h-14 w-14 rounded-2xl ring-1 ring-white/10" priority />
          <h1 className="mt-5 text-2xl font-bold">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-zinc-400">{subtitle}</p>}
        </div>
        <div className="rounded-2xl border border-white/[0.08] bg-ink-900/80 p-6 shadow-2xl backdrop-blur">{children}</div>
      </div>
    </main>
  );
}
