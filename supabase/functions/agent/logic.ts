// Lógica da Edge Function "agent" (separada do Supabase para ser testada localmente).
// O agente de cada PC fala só com esta função, usando um token próprio — nunca recebe a chave de serviço.

export interface Device { id: string; name: string; roles: string[]; specs: Record<string, unknown> }
export interface Job { id: string; kind: string; status: string; device_id: string | null; needs_confirmation: boolean; confirmed_at: string | null; claimed_by: string | null; payload: Record<string, unknown> }
export interface Store {
  pairingByHash(hash: string): Promise<{ id: string; expires_at: string; used_at: string | null; created_by: string | null } | null>;
  usePairing(id: string, deviceId: string): Promise<boolean>; // true só se ainda não tinha sido usado
  deviceById(id: string): Promise<Device | null>;
  upsertDevice(d: Device & { kind: string; status: string; last_seen: string; owner_email: string | null }): Promise<void>;
  setToken(deviceId: string, hash: string): Promise<void>;
  deviceByTokenHash(hash: string): Promise<Device | null>;
  touchDevice(id: string, patch: Record<string, unknown>): Promise<void>;
  candidateJobs(): Promise<Job[]>; // status 'pendente', mais antigas primeiro
  claimJob(id: string, deviceId: string, now: string): Promise<Job | null>; // só se ainda 'pendente'
  jobById(id: string): Promise<Job | null>;
  updateJob(id: string, patch: Record<string, unknown>): Promise<void>;
  signedUpload(path: string, contentType: string): Promise<{ url: string; path: string }>;
  addChange(row: { kind: string; title: string; details?: string; author?: string }): Promise<void>;
  insertTraining(row: Record<string, unknown>): Promise<{ id: string }>;
  updateTraining(id: string, deviceId: string, patch: Record<string, unknown>): Promise<boolean>;
  dataset(limit: number): Promise<{ events: Record<string, unknown>[]; rules: Record<string, unknown>[] }>;
}

/** Tarefas que o agente sabe executar com segurança (não há comandos livres no sistema). */
export const SAFE_KINDS = ['3d.modelo', '3d.personagem', '3d.cenario', 'treino', 'ping'];

export async function sha256(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
export const normCode = (c: unknown) => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'pc';
const str = (v: unknown, n = 200) => (typeof v === 'string' ? v.slice(0, n) : '');
const randToken = () => { const b = new Uint8Array(32); crypto.getRandomValues(b); return Array.from(b).map((x) => x.toString(16).padStart(2, '0')).join(''); };
function cleanSpecs(s: unknown): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  if (s && typeof s === 'object') for (const [k, v] of Object.entries(s as Record<string, unknown>).slice(0, 20)) {
    if (typeof v === 'string') o[k.slice(0, 30)] = v.slice(0, 120);
    else if (typeof v === 'number' && isFinite(v)) o[k.slice(0, 30)] = v;
    else if (typeof v === 'boolean') o[k.slice(0, 30)] = v;
  }
  return o;
}
const cleanRoles = (r: unknown) => (Array.isArray(r) ? r.filter((x) => typeof x === 'string').map((x) => x.slice(0, 20)).slice(0, 10) : []);

export class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }

/** Esta tarefa pode ir para este PC? */
export function jobFits(j: Job, d: Device, kinds: string[]): boolean {
  if (j.status !== 'pendente') return false;
  if (j.needs_confirmation && !j.confirmed_at) return false;
  if (!SAFE_KINDS.includes(j.kind) || !kinds.includes(j.kind)) return false;
  if (!j.device_id) return true;
  const want = slug(j.device_id);
  return want === d.id || want === slug(d.name) || d.id.startsWith(want + '-');
}

export async function handle(store: Store, body: Record<string, unknown>, token: string | null, now = new Date()): Promise<unknown> {
  const action = str(body.action, 20);
  const iso = now.toISOString();

  if (action === 'pair') {
    const code = normCode(body.code);
    if (code.length < 8) throw new HttpError(400, 'Código inválido.');
    const p = await store.pairingByHash(await sha256(code));
    if (!p || p.used_at || Date.parse(p.expires_at) < now.getTime()) throw new HttpError(403, 'Código inválido ou vencido. Gere outro no painel (PCs e tarefas → Conectar um PC).');
    const name = str(body.name, 40).trim() || 'PC';
    let id = slug(name);
    const existing = await store.deviceById(id);
    if (existing && body.replace !== true) id = `${id}-${(await sha256(code + iso)).slice(0, 4)}`;
    if (!(await store.usePairing(p.id, id))) throw new HttpError(403, 'Esse código já foi usado.');
    const roles = cleanRoles(body.roles);
    await store.upsertDevice({ id, name, kind: 'pc', roles: roles.length ? roles : ['3d'], specs: cleanSpecs(body.specs), status: 'online', last_seen: iso, owner_email: p.created_by });
    const tok = randToken();
    await store.setToken(id, await sha256(tok));
    await store.addChange({ kind: 'pc', title: `PC conectado: ${name}`, details: `id ${id}`, author: p.created_by || undefined });
    return { device_id: id, token: tok };
  }

  if (!token) throw new HttpError(401, 'Falta o token do PC.');
  const dev = await store.deviceByTokenHash(await sha256(token));
  if (!dev) throw new HttpError(401, 'Token do PC inválido ou revogado. Pareie de novo.');

  if (action === 'heartbeat') {
    const patch: Record<string, unknown> = { last_seen: iso, status: str(body.status, 20) || 'online' };
    if (body.specs) patch.specs = cleanSpecs(body.specs);
    if (body.roles) patch.roles = cleanRoles(body.roles);
    await store.touchDevice(dev.id, patch);
    return { ok: true, device_id: dev.id };
  }

  if (action === 'next') {
    await store.touchDevice(dev.id, { last_seen: iso, status: 'online' });
    const kinds = Array.isArray(body.kinds) ? (body.kinds as unknown[]).map((k) => String(k)) : SAFE_KINDS;
    for (const j of await store.candidateJobs()) {
      if (!jobFits(j, dev, kinds)) continue;
      const got = await store.claimJob(j.id, dev.id, iso);
      if (got) return { job: { id: got.id, kind: got.kind, payload: got.payload } };
    }
    return { job: null };
  }

  if (action === 'update' || action === 'upload') {
    const j = await store.jobById(str(body.job_id, 60));
    if (!j || j.claimed_by !== dev.id) throw new HttpError(404, 'Tarefa não encontrada para este PC.');
    if (action === 'upload') {
      const name = str(body.name, 80).replace(/[^\w.\-]/g, '_').replace(/\.{2,}/g, '.').replace(/^[._]+/, '');
      if (!/\.(glb|png|mp4|json|webm|gif)$/i.test(name)) throw new HttpError(400, 'Tipo de arquivo não permitido.');
      return store.signedUpload(`${j.id}/${name}`, str(body.content_type, 60) || 'application/octet-stream');
    }
    if (j.status !== 'executando') throw new HttpError(409, 'A tarefa não está mais executando (pode ter sido cancelada).');
    const patch: Record<string, unknown> = { updated_at: iso };
    if (typeof body.progress === 'number') patch.progress = Math.max(0, Math.min(100, Math.round(body.progress)));
    if (typeof body.log === 'string') patch.log = body.log.slice(-4000);
    if (body.result && typeof body.result === 'object') patch.result = body.result;
    const st = str(body.status, 20);
    if (st === 'feito' || st === 'erro') { patch.status = st; patch.finished_at = iso; if (st === 'feito') patch.progress = 100; }
    await store.updateJob(j.id, patch);
    return { ok: true };
  }

  if (action === 'dataset') {
    // Dados para treinar: avaliações (👍/👎, motivos, correções) e preferências aprendidas. Só para PCs de treino.
    if (!(dev.roles || []).includes('treino')) throw new HttpError(403, 'Este PC não tem o papel "treino". Ligue o agente com --papeis 3d,treino.');
    const lim = Math.max(1, Math.min(5000, Number(body.limit) || 3000));
    return store.dataset(lim);
  }

  if (action === 'training') {
    // Treinos (etapa 4): o PC abre e fecha um registro — o painel mostra quanto tempo ficou aprendendo.
    const id = str(body.id, 60);
    const row: Record<string, unknown> = {};
    if (typeof body.model === 'string') row.model = body.model.slice(0, 80);
    if (typeof body.kind === 'string') row.kind = body.kind.slice(0, 40);
    if (typeof body.dataset_size === 'number') row.dataset_size = Math.round(body.dataset_size);
    if (body.metrics && typeof body.metrics === 'object') row.metrics = cleanSpecs(body.metrics);
    if (typeof body.notes === 'string') row.notes = body.notes.slice(0, 1000);
    const st = str(body.status, 20);
    if (['executando', 'concluido', 'erro', 'cancelado'].includes(st)) row.status = st;
    if (st && st !== 'executando') row.finished_at = iso;
    if (!id) {
      const r = await store.insertTraining({ model: 'desconhecido', ...row, device_id: dev.id, status: row.status || 'executando', started_at: iso });
      return { id: r.id };
    }
    if (!(await store.updateTraining(id, dev.id, row))) throw new HttpError(404, 'Treino não encontrado para este PC.');
    if (st === 'concluido') await store.addChange({ kind: 'treino', title: `Treino concluído no ${dev.name}: ${row.model || 'modelo'}`, details: typeof row.notes === 'string' ? row.notes : undefined });
    return { ok: true };
  }

  throw new HttpError(400, 'Ação desconhecida.');
}
