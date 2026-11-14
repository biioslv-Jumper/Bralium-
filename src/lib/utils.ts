import { clsx, type ClassValue } from 'clsx';

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function slugify(value: string) {
  return value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function formatCurrency(value: number | null | undefined) {
  if (value === null || value === undefined) return '';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

export function formatDate(value: string | null | undefined, opts: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }) {
  if (!value) return '';
  // Datas "YYYY-MM-DD" são tratadas como data local (evita voltar um dia por fuso).
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', ...opts }).format(date);
}

export function formatDateTime(value: string | null | undefined) {
  return formatDate(value, { dateStyle: 'short', timeStyle: 'short' });
}

export function onlyDigits(value: string | null | undefined) {
  return (value ?? '').replace(/\D/g, '');
}

/** Link wa.me a partir de um número brasileiro (adiciona 55 se faltar). */
export function whatsappLink(number: string | null | undefined, text?: string) {
  let digits = onlyDigits(number);
  if (!digits) return null;
  if (digits.length <= 11) digits = `55${digits}`;
  const q = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${digits}${q}`;
}

export function truncate(value: string | null | undefined, max = 140) {
  if (!value) return '';
  return value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;
}

/** Converte "a, b, c" ou "a\nb" em array limpo. */
export function splitList(value: string | null | undefined) {
  return (value ?? '')
    .split(/[,\n]/)
    .map((v) => v.trim())
    .filter(Boolean);
}

/** Garante URL absoluta segura (http/https) ou caminho interno. */
export function safeHref(value: string | null | undefined) {
  if (!value) return null;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}
