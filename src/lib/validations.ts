import { z } from 'zod';
import { QUOTE_STATUSES } from '@/lib/constants';
import { slugify, splitList } from '@/lib/utils';

// ---------------------------------------------------------------------
// Helpers de pré-processamento para FormData
// ---------------------------------------------------------------------
const emptyToNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : typeof v === 'string' ? v.trim() : v);

const optionalText = (max: number) =>
  z.preprocess(emptyToNull, z.string().max(max, `Máximo de ${max} caracteres.`).nullable().optional()).transform((v) => v ?? null);

const requiredText = (min: number, max: number, label = 'Campo') =>
  z
    .string({ required_error: `${label} é obrigatório.` })
    .trim()
    .min(min, min <= 1 ? `${label} é obrigatório.` : `${label} deve ter ao menos ${min} caracteres.`)
    .max(max, `Máximo de ${max} caracteres.`);

const checkbox = z.preprocess((v) => v === 'on' || v === 'true' || v === true, z.boolean());

const intField = (def = 0) =>
  z.preprocess((v) => (v === '' || v === null || v === undefined ? def : Number(v)), z.number().int().min(0).max(100000));

const optionalUrl = z
  .preprocess(emptyToNull, z.string().url('Informe uma URL válida (https://...).').max(500).nullable().optional())
  .transform((v) => v ?? null)
  .refine((v) => v === null || /^https?:\/\//i.test(v), 'A URL deve começar com http:// ou https://');

/** Link interno (/pagina) ou URL externa http(s). */
const optionalLink = z
  .preprocess(emptyToNull, z.string().max(500).nullable().optional())
  .transform((v) => v ?? null)
  .refine((v) => v === null || (v.startsWith('/') && !v.startsWith('//')) || /^https?:\/\//i.test(v), 'Use um caminho (/pagina) ou URL https://');

const email = z.string().trim().toLowerCase().email('Informe um e-mail válido.').max(200);

const phone = z
  .preprocess(emptyToNull, z.string().max(30).nullable().optional())
  .transform((v) => v ?? null)
  .refine((v) => v === null || v.replace(/\D/g, '').length >= 10, 'Informe um telefone com DDD.');

const slugField = z
  .preprocess(emptyToNull, z.string().max(80).nullable().optional())
  .transform((v) => (v ? slugify(v) : null));

const price = z
  .preprocess((v) => {
    if (v === '' || v === null || v === undefined) return null;
    if (typeof v === 'string') return Number(v.replace(/\./g, '').replace(',', '.'));
    return v;
  }, z.number({ invalid_type_error: 'Preço inválido.' }).min(0).max(10_000_000).nullable())
  .optional()
  .transform((v) => v ?? null);

/** Honeypot anti-spam: campo invisível que humanos não preenchem. */
const honeypot = z.preprocess((v) => v ?? '', z.string().max(0, 'Spam detectado.'));

// ---------------------------------------------------------------------
// Formulários públicos
// ---------------------------------------------------------------------
export const quoteSchema = z.object({
  name: requiredText(2, 120, 'Nome'),
  company: optionalText(160),
  email,
  whatsapp: phone,
  service_id: z.preprocess(emptyToNull, z.string().uuid().nullable().optional()).transform((v) => v ?? null),
  service_name: optionalText(200),
  description: requiredText(10, 5000, 'Descrição do projeto'),
  budget_range: optionalText(100),
  deadline: optionalText(100),
  website: honeypot,
});

export const contactSchema = z.object({
  name: requiredText(2, 120, 'Nome'),
  email,
  whatsapp: phone,
  subject: optionalText(200),
  message: requiredText(5, 5000, 'Mensagem'),
  website: honeypot,
});

// ---------------------------------------------------------------------
// Autenticação
// ---------------------------------------------------------------------
export const loginSchema = z.object({
  login: requiredText(3, 200, 'Usuário ou e-mail'),
  password: z.string().min(1, 'Informe a senha.').max(200),
});

export const passwordSchema = z
  .object({
    password: z
      .string()
      .min(10, 'A senha deve ter ao menos 10 caracteres.')
      .max(72, 'Máximo de 72 caracteres.')
      .regex(/[A-Z]/, 'Inclua ao menos uma letra maiúscula.')
      .regex(/[a-z]/, 'Inclua ao menos uma letra minúscula.')
      .regex(/[0-9]/, 'Inclua ao menos um número.'),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { path: ['confirm'], message: 'As senhas não conferem.' });

export const profileSchema = z.object({
  full_name: optionalText(120),
  username: z
    .preprocess(emptyToNull, z.string().regex(/^[A-Za-z0-9_.-]{3,40}$/, 'Use 3–40 caracteres: letras, números, ponto, _ ou -.').nullable().optional())
    .transform((v) => v ?? null),
});

// ---------------------------------------------------------------------
// Admin — conteúdo
// ---------------------------------------------------------------------
const galleryItem = z.object({ image_url: z.string().url().max(500), caption: z.string().max(200).nullable().optional() });

export const projectSchema = z.object({
  title: requiredText(2, 160, 'Nome do projeto'),
  slug: slugField,
  client_name: optionalText(160),
  client_logo_url: optionalUrl,
  category: optionalText(100),
  short_description: optionalText(300),
  description: optionalText(8000),
  result: optionalText(4000),
  cover_url: optionalUrl,
  project_url: optionalUrl,
  technologies: z.preprocess((v) => splitList(typeof v === 'string' ? v : ''), z.array(z.string().max(60)).max(30)),
  project_date: z.preprocess(emptyToNull, z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.').nullable().optional()).transform((v) => v ?? null),
  is_featured: checkbox,
  is_active: checkbox,
  sort_order: intField(),
  gallery: z.preprocess((v) => {
    try {
      return typeof v === 'string' && v ? JSON.parse(v) : [];
    } catch {
      return [];
    }
  }, z.array(galleryItem).max(30, 'Máximo de 30 imagens na galeria.')),
});

export const serviceSchema = z.object({
  name: requiredText(2, 160, 'Nome'),
  slug: slugField,
  category_id: z.preprocess(emptyToNull, z.string().uuid().nullable().optional()).transform((v) => v ?? null),
  short_description: optionalText(300),
  description: optionalText(8000),
  icon: optionalText(60),
  image_url: optionalUrl,
  price,
  price_label: optionalText(60),
  is_featured: checkbox,
  is_active: checkbox,
  sort_order: intField(),
});

export const categorySchema = z.object({
  name: requiredText(2, 120, 'Nome'),
  slug: slugField,
  description: optionalText(500),
  icon: optionalText(60),
  is_active: checkbox,
  sort_order: intField(),
});

export const testimonialSchema = z.object({
  name: requiredText(2, 120, 'Nome'),
  company: optionalText(160),
  role: optionalText(120),
  photo_url: optionalUrl,
  content: requiredText(5, 2000, 'Depoimento'),
  rating: z.preprocess((v) => Number(v || 5), z.number().int().min(1).max(5)),
  is_active: checkbox,
  sort_order: intField(),
});

export const quoteUpdateSchema = z.object({
  status: z.enum(QUOTE_STATUSES.map((s) => s.value) as [string, ...string[]]),
  admin_notes: optionalText(5000),
});

export const socialLinkSchema = z.object({
  platform: requiredText(1, 40, 'Plataforma'),
  label: optionalText(60),
  url: z.string().trim().url('URL inválida.').max(500).refine((v) => /^https?:\/\//i.test(v), 'Use http(s)://'),
  is_active: checkbox,
  sort_order: intField(),
});

export const settingsSchema = z.object({
  company_name: requiredText(1, 120, 'Nome da empresa'),
  tagline: optionalText(160),
  logo_url: optionalUrl,
  logo_mark_url: optionalUrl,
  favicon_url: optionalUrl,
  phone: phone,
  whatsapp: phone,
  email: z.preprocess(emptyToNull, z.string().email('E-mail inválido.').max(200).nullable().optional()).transform((v) => v ?? null),
  address: optionalText(300),
  city: optionalText(120),
  business_hours: optionalText(160),
  about_title: optionalText(200),
  about_text: optionalText(8000),
  mission: optionalText(1000),
  vision: optionalText(1000),
  company_values: optionalText(1000),
  footer_text: optionalText(500),
  solutions_title: optionalText(200),
  solutions_text: optionalText(1000),
  site_url: optionalUrl,
  seo_title: optionalText(70),
  seo_description: optionalText(170),
  seo_keywords: optionalText(500),
  og_image_url: optionalUrl,
  partners_page_title: requiredText(1, 80, 'Título da página de parcerias'),
  partners_page_subtitle: optionalText(300),
});

const statItem = z.object({ value: z.string().max(20), label: z.string().max(60) });
const differentialItem = z.object({ icon: z.string().max(60), title: z.string().min(1).max(80), description: z.string().max(300) });

export const homeSectionSchema = z.object({
  key: z.enum(['hero', 'services', 'differentials', 'partners', 'featured_projects', 'testimonials', 'cta', 'contact']),
  title: optionalText(200),
  subtitle: optionalText(600),
  is_active: checkbox,
  sort_order: intField(),
  badge: optionalText(80),
  primary_label: optionalText(60),
  primary_href: optionalLink,
  secondary_label: optionalText(60),
  secondary_href: optionalLink,
  button_label: optionalText(60),
  button_href: optionalLink,
  image_url: optionalUrl,
  limit: z.preprocess((v) => (v === '' || v == null ? undefined : Number(v)), z.number().int().min(1).max(24).optional()),
  stats: z.preprocess((v) => {
    try {
      return typeof v === 'string' && v ? JSON.parse(v) : undefined;
    } catch {
      return undefined;
    }
  }, z.array(statItem).max(6).optional()),
  items: z.preprocess((v) => {
    try {
      return typeof v === 'string' && v ? JSON.parse(v) : undefined;
    } catch {
      return undefined;
    }
  }, z.array(differentialItem).max(16).optional()),
});

// ---------------------------------------------------------------------
// Utilitário: FormData -> objeto validado + mapa de erros por campo
// ---------------------------------------------------------------------
export function parseForm<T extends z.ZodTypeAny>(schema: T, formData: FormData):
  | { success: true; data: z.infer<T> }
  | { success: false; errors: Record<string, string> } {
  const raw: Record<string, FormDataEntryValue> = {};
  formData.forEach((value, key) => {
    if (!key.startsWith('$ACTION')) raw[key] = value;
  });
  const result = schema.safeParse(raw);
  if (result.success) return { success: true, data: result.data };
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? 'form');
    if (!errors[key]) errors[key] = issue.message;
  }
  return { success: false, errors };
}
