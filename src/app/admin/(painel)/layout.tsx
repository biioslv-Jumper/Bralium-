import { AdminShell } from '@/components/admin/AdminShell';
import { requireAdmin } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await requireAdmin();
  const supabase = await createClient();
  const [{ data: settings }, quotes, messages] = await Promise.all([
    supabase.from('site_settings').select('company_name').eq('id', 1).maybeSingle(),
    supabase.from('quotes').select('id', { count: 'exact', head: true }).eq('status', 'novo'),
    supabase.from('contact_messages').select('id', { count: 'exact', head: true }).eq('is_read', false),
  ]);

  return (
    <AdminShell
      companyName={settings?.company_name ?? 'BRALIUM'}
      userLabel={profile.full_name || profile.username || user.email || 'Administrador'}
      counts={{ quotes: quotes.count ?? 0, messages: messages.count ?? 0 }}
    >
      {children}
    </AdminShell>
  );
}
