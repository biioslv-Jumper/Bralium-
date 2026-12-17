// Cliente mínimo do Supabase (Auth + REST) sem dependências: usado pelo app e pelo painel de administração.
export interface CloudConfig { url: string; key: string }
export interface Session { access_token: string; refresh_token: string; expires_at: number; email: string }

export class Cloud {
  constructor(public cfg: CloudConfig, public session: Session | null, private onSession: (s: Session | null) => void) {}

  get ready() { return !!(this.cfg.url && this.cfg.key); }
  get signedIn() { return !!this.session; }
  private base() { return this.cfg.url.replace(/\/$/, ''); }

  private async req(path: string, init: RequestInit = {}, auth = true): Promise<Response> {
    if (auth) await this.ensureFresh();
    const headers: Record<string, string> = { apikey: this.cfg.key, 'content-type': 'application/json', ...(init.headers as Record<string, string> || {}) };
    if (auth && this.session) headers.authorization = `Bearer ${this.session.access_token}`;
    const r = await fetch(this.base() + path, { ...init, headers });
    if (!r.ok) {
      const t = await r.text().catch(() => '');
      let msg = t;
      try { const j = JSON.parse(t); msg = j.msg || j.message || j.error_description || j.error || t; } catch { /* texto puro */ }
      if (r.status === 401 && auth) { this.setSession(null); }
      if ((r.status === 403 || r.status === 401) && /row-level security|42501|permission denied/i.test(String(msg))) throw new Error('Seu e-mail ainda não está liberado no banco (lista allowed_emails do Supabase) ou falta a atualização do banco. Peça para aplicar a atualização do Supabase.');
      throw new Error(`Supabase ${r.status}: ${String(msg).slice(0, 200)}`);
    }
    return r;
  }

  private setSession(s: Session | null) { this.session = s; this.onSession(s); }

  private fromToken(j: { access_token: string; refresh_token: string; expires_in?: number; expires_at?: number; user?: { email?: string } }, email?: string): Session {
    return { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at ? j.expires_at * 1000 : Date.now() + (j.expires_in || 3600) * 1000, email: j.user?.email || email || '' };
  }

  // ---------- login por e-mail (link mágico ou código de 6 dígitos) ----------
  async sendLogin(email: string, redirectTo?: string) {
    await this.req('/auth/v1/otp' + (redirectTo ? `?redirect_to=${encodeURIComponent(redirectTo)}` : ''), { method: 'POST', body: JSON.stringify({ email, create_user: true }) }, false);
  }
  async verifyCode(email: string, token: string) {
    const j = await (await this.req('/auth/v1/verify', { method: 'POST', body: JSON.stringify({ type: 'email', email, token }) }, false)).json();
    this.setSession(this.fromToken(j, email));
    return this.session!;
  }
  /** Volta do link mágico: tokens no #hash da URL. */
  takeSessionFromHash(hash: string): boolean {
    const q = new URLSearchParams(hash.replace(/^#/, ''));
    const at = q.get('access_token'), rt = q.get('refresh_token');
    if (!at || !rt) return false;
    let email = '';
    try { email = JSON.parse(atob(at.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).email || ''; } catch { /* sem e-mail no token */ }
    this.setSession({ access_token: at, refresh_token: rt, expires_at: Number(q.get('expires_at') || 0) * 1000 || Date.now() + Number(q.get('expires_in') || 3600) * 1000, email });
    return true;
  }
  async ensureFresh() {
    const s = this.session;
    if (!s || s.expires_at - Date.now() > 60_000) return;
    try {
      const j = await (await this.req('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: s.refresh_token }) }, false)).json();
      this.setSession(this.fromToken(j, s.email));
    } catch { this.setSession(null); }
  }
  signOut() { this.setSession(null); }

  // ---------- login com senha (Meet Flare) ----------
  async signUp(email: string, password: string, data: Record<string, unknown> = {}, redirectTo?: string): Promise<'ok' | 'confirmar'> {
    const j = await (await this.req('/auth/v1/signup' + (redirectTo ? `?redirect_to=${encodeURIComponent(redirectTo)}` : ''), { method: 'POST', body: JSON.stringify({ email, password, data }) }, false)).json();
    if (j.access_token) { this.setSession(this.fromToken(j, email)); return 'ok'; }
    return 'confirmar'; // o projeto exige confirmar o e-mail antes
  }
  async signInPassword(email: string, password: string) {
    const j = await (await this.req('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email, password }) }, false)).json();
    this.setSession(this.fromToken(j, email));
  }
  async recover(email: string, redirectTo?: string) {
    await this.req('/auth/v1/recover' + (redirectTo ? `?redirect_to=${encodeURIComponent(redirectTo)}` : ''), { method: 'POST', body: JSON.stringify({ email }) }, false);
  }
  async getUser(): Promise<{ id: string; email: string; user_metadata: Record<string, unknown> }> {
    return (await this.req('/auth/v1/user')).json();
  }
  async updateUser(patch: { password?: string; data?: Record<string, unknown> }) {
    return (await this.req('/auth/v1/user', { method: 'PUT', body: JSON.stringify(patch) })).json();
  }
  /** Chama uma Edge Function do Supabase. */
  async fn<T = unknown>(name: string, body: unknown = {}): Promise<T> {
    return (await this.req(`/functions/v1/${name}`, { method: 'POST', body: JSON.stringify(body) }, this.signedIn)).json();
  }

  // ---------- dados ----------
  get url() { return this.cfg.url; }
  get key() { return this.cfg.key; }
  async select<T = Record<string, unknown>>(table: string, query = 'select=*'): Promise<T[]> {
    return (await this.req(`/rest/v1/${table}?${query}`)).json();
  }
  async insert(table: string, rows: unknown, opts: { upsert?: boolean; onConflict?: string; ignoreDuplicates?: boolean; returning?: boolean } = {}) {
    const prefer = [opts.returning ? 'return=representation' : 'return=minimal'];
    if (opts.upsert) prefer.push(opts.ignoreDuplicates ? 'resolution=ignore-duplicates' : 'resolution=merge-duplicates');
    const r = await this.req(`/rest/v1/${table}${opts.onConflict ? `?on_conflict=${opts.onConflict}` : ''}`, { method: 'POST', headers: { prefer: prefer.join(',') }, body: JSON.stringify(rows) });
    return opts.returning ? r.json() : null;
  }
  async update(table: string, filter: string, patch: unknown) {
    await this.req(`/rest/v1/${table}?${filter}`, { method: 'PATCH', headers: { prefer: 'return=minimal' }, body: JSON.stringify(patch) });
  }
  async rpc<T = unknown>(fn: string, args: unknown = {}): Promise<T> {
    return (await this.req(`/rest/v1/rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) })).json();
  }
  async remove(table: string, filter: string) {
    await this.req(`/rest/v1/${table}?${filter}`, { method: 'DELETE', headers: { prefer: 'return=minimal' } });
  }
  /** Link temporário para baixar um arquivo de um bucket privado. */
  async signedUrl(bucket: string, path: string, expiresIn = 3600): Promise<string> {
    const enc = path.split('/').map(encodeURIComponent).join('/');
    const j = await (await this.req(`/storage/v1/object/sign/${bucket}/${enc}`, { method: 'POST', body: JSON.stringify({ expiresIn }) })).json() as { signedURL?: string; signedUrl?: string };
    const u = j.signedURL || j.signedUrl || '';
    return /^https?:/.test(u) ? u : `${this.base()}/storage/v1${u.startsWith('/') ? '' : '/'}${u}`;
  }
}

/** Chave estável para não enviar o mesmo evento duas vezes. */
export function eventKey(e: { at: string; prompt: string }) {
  let h = 2166136261;
  const s = e.at + '|' + e.prompt;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return e.at + ':' + (h >>> 0).toString(36);
}
