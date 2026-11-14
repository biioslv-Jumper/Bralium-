import type { QuoteStatus } from '@/types';

export const MEDIA_BUCKET = 'media';
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB (igual ao limite do bucket)
export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/x-icon',
  'image/vnd.microsoft.icon',
] as const;

export type MediaFolder = 'branding' | 'home' | 'services' | 'projects' | 'gallery' | 'testimonials' | 'seo';

export const QUOTE_STATUSES: { value: QuoteStatus; label: string; tone: string }[] = [
  { value: 'novo', label: 'Novo', tone: 'bg-brand-500/15 text-brand-200 ring-brand-500/30' },
  { value: 'em_analise', label: 'Em análise', tone: 'bg-amber-500/10 text-amber-200 ring-amber-500/30' },
  { value: 'contatado', label: 'Contatado', tone: 'bg-sky-500/10 text-sky-200 ring-sky-500/30' },
  { value: 'em_negociacao', label: 'Em negociação', tone: 'bg-orange-500/10 text-orange-200 ring-orange-500/30' },
  { value: 'aprovado', label: 'Aprovado', tone: 'bg-emerald-500/10 text-emerald-200 ring-emerald-500/30' },
  { value: 'recusado', label: 'Recusado', tone: 'bg-rose-500/10 text-rose-200 ring-rose-500/30' },
  { value: 'finalizado', label: 'Finalizado', tone: 'bg-zinc-500/15 text-zinc-200 ring-zinc-500/30' },
];

export const BUDGET_RANGES = [
  'Até R$ 2.000',
  'R$ 2.000 a R$ 5.000',
  'R$ 5.000 a R$ 10.000',
  'R$ 10.000 a R$ 30.000',
  'Acima de R$ 30.000',
  'Ainda não sei',
];

export const DEADLINES = ['Urgente (até 15 dias)', 'Até 30 dias', '1 a 3 meses', 'Mais de 3 meses', 'Sem prazo definido'];

export const SOCIAL_PLATFORMS = [
  'instagram',
  'linkedin',
  'facebook',
  'youtube',
  'github',
  'tiktok',
  'x',
  'whatsapp',
  'site',
] as const;
