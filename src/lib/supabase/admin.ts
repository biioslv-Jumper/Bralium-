import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL } from '@/lib/env';

/**
 * Cliente com SERVICE ROLE — ignora a RLS. Existe SOMENTE no servidor
 * (o import 'server-only' quebra o build se for importado no navegador).
 * Usado apenas para resolver "usuário -> e-mail" no login.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;
  return createClient(SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
