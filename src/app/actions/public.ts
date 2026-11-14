'use server';

import { headers } from 'next/headers';
import { createPublicClient } from '@/lib/supabase/server';
import { contactSchema, parseForm, quoteSchema } from '@/lib/validations';
import type { ActionResult } from '@/types';

// Limite simples por IP em memória (proteção básica contra spam/abuso).
// Em produção com várias instâncias, troque por Upstash/Redis ou Edge Config.
const hits = new Map<string, number[]>();
async function rateLimited(key: string, max = 5, windowMs = 10 * 60 * 1000) {
  const h = await headers();
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown';
  const id = `${key}:${ip}`;
  const now = Date.now();
  const list = (hits.get(id) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(id, list);
  return list.length > max;
}

export async function submitQuote(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(quoteSchema, formData);
  if (!parsed.success) return { ok: false, message: 'Verifique os campos destacados.', errors: parsed.errors };
  if (await rateLimited('quote')) return { ok: false, message: 'Muitas solicitações. Tente novamente em alguns minutos.' };

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { website, ...data } = parsed.data;
  const supabase = createPublicClient();

  // Nome do serviço salvo junto, para manter o histórico mesmo se o serviço mudar.
  if (data.service_id && !data.service_name) {
    const { data: svc } = await supabase.from('services').select('name').eq('id', data.service_id).maybeSingle();
    data.service_name = svc?.name ?? null;
  }

  const { error } = await supabase.from('quotes').insert(data);
  if (error) {
    console.error('[quotes.insert]', error.message);
    return { ok: false, message: 'Não foi possível enviar sua solicitação agora. Tente novamente.' };
  }
  return { ok: true, message: 'Solicitação enviada! Em breve entraremos em contato.' };
}

export async function submitContact(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(contactSchema, formData);
  if (!parsed.success) return { ok: false, message: 'Verifique os campos destacados.', errors: parsed.errors };
  if (await rateLimited('contact')) return { ok: false, message: 'Muitas mensagens. Tente novamente em alguns minutos.' };

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { website, ...data } = parsed.data;
  const { error } = await createPublicClient().from('contact_messages').insert(data);
  if (error) {
    console.error('[contact_messages.insert]', error.message);
    return { ok: false, message: 'Não foi possível enviar sua mensagem agora. Tente novamente.' };
  }
  return { ok: true, message: 'Mensagem enviada com sucesso! Responderemos em breve.' };
}
