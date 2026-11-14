import type { Metadata } from 'next';
import Image from 'next/image';
import { Eye, Gem, Target } from 'lucide-react';
import { PageHero } from '@/components/site/PageHero';
import { Differentials } from '@/components/site/home/Differentials';
import { CtaSection } from '@/components/site/home/CtaSection';
import { getHomeSection, getSiteSettings } from '@/lib/data/public';

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSiteSettings();
  return { title: 'Sobre nós', description: s.about_text?.slice(0, 160) ?? undefined, alternates: { canonical: '/sobre' } };
}

export default async function AboutPage() {
  const [s, differentials, cta] = await Promise.all([getSiteSettings(), getHomeSection('differentials'), getHomeSection('cta')]);
  const pillars = [
    { icon: Target, title: 'Missão', text: s.mission },
    { icon: Eye, title: 'Visão', text: s.vision },
    { icon: Gem, title: 'Valores', text: s.company_values },
  ].filter((p) => p.text);

  return (
    <>
      <PageHero eyebrow="Sobre nós" title={s.about_title || `Conheça a ${s.company_name}`} />
      <section className="container pb-20">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div className="prose-bralium text-lg">
            {(s.about_text ?? '').split(/\n{2,}/).filter(Boolean).map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
          <div className="relative mx-auto aspect-[16/10] w-full max-w-xl overflow-hidden rounded-3xl border border-white/10 shadow-2xl shadow-brand-900/30">
            <Image src={s.og_image_url || '/brand/og-default.jpg'} alt={s.company_name} fill sizes="(min-width:1024px) 50vw, 100vw" className="object-cover" />
          </div>
        </div>
        {pillars.length > 0 && (
          <div className="mt-16 grid gap-5 md:grid-cols-3">
            {pillars.map(({ icon: Icon, title, text }) => (
              <div key={title} className="card p-6">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-500/15 text-brand-300">
                  <Icon className="h-5 w-5" />
                </span>
                <h2 className="mt-4 text-lg font-semibold">{title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{text}</p>
              </div>
            ))}
          </div>
        )}
      </section>
      {differentials && <Differentials section={differentials} />}
      {cta && <CtaSection section={cta} />}
    </>
  );
}
