// Sincroniza o aprendizado deste aparelho com o Supabase (painel de administração).
import { Cloud, CloudConfig, eventKey, Session } from '../cloud/cloud';
import { activeRules, describe, ruleValue } from '../learning/learning';
import { host } from '../host/host';
import { saveSettings } from './ai';
import { learning } from './learn';
import { getState, setState } from './store';

declare const __SUPABASE_URL__: string;
declare const __SUPABASE_KEY__: string;
export const DEFAULT_CLOUD: CloudConfig = {
  url: typeof __SUPABASE_URL__ !== 'undefined' ? __SUPABASE_URL__ : '',
  key: typeof __SUPABASE_KEY__ !== 'undefined' ? __SUPABASE_KEY__ : '',
};

interface CloudSettings { url?: string; key?: string; session?: Session | null; deviceId?: string; lastSync?: string; enabled?: boolean; deviceName?: string; sentActive?: string[] }
export function cloudSettings(): CloudSettings { return (getState().settings?.cloud as CloudSettings) || {}; }

let cached: Cloud | null = null;
export function cloud(): Cloud {
  const c = cloudSettings();
  const cfg = { url: c.url || DEFAULT_CLOUD.url, key: c.key || DEFAULT_CLOUD.key };
  if (cached && cached.cfg.url === cfg.url && cached.cfg.key === cfg.key && cached.session?.access_token === c.session?.access_token) return cached;
  cached = new Cloud(cfg, c.session || null, (s) => { saveSettings({ cloud: { session: s } }).catch(() => {}); });
  return cached;
}

function deviceId() {
  const c = cloudSettings();
  if (c.deviceId) return c.deviceId;
  const id = 'dev_' + Math.random().toString(36).slice(2, 10);
  saveSettings({ cloud: { deviceId: id } }).catch(() => {});
  return id;
}

let timer: ReturnType<typeof setTimeout> | null = null;
export function scheduleSync(delay = 2500) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { syncNow().catch(() => {}); }, delay);
}

export async function syncNow(): Promise<{ events: number; rules: number } | null> {
  const c = cloud();
  if (!c.ready || !c.signedIn || cloudSettings().enabled === false) return null;
  setState({ cloudStatus: 'sincronizando' } as never);
  try {
    const L = learning();
    const sys = await host.systemInfo().catch(() => null);
    const dev = deviceId();
    await c.insert('devices', [{ id: dev, name: cloudSettings().deviceName || defaultName(), kind: host.kind === 'browser' ? (matchMedia('(pointer: coarse)').matches ? 'celular' : 'navegador') : 'pc', roles: ['rafa-studio'], specs: sys ? { cpu: sys.cpu, ramMB: sys.ramTotalMB, gpu: sys.gpu, platform: sys.platform } : {}, status: 'online', last_seen: new Date().toISOString() }], { upsert: true, onConflict: 'id' });
    // últimos eventos (com notas que podem ter chegado depois)
    const evs = L.events.slice(-80).map((e) => ({ local_key: eventKey(e), device_id: dev, at: e.at, mode: e.mode, prompt: e.prompt.slice(0, 4000), summary: (e.summary || '').slice(0, 4000), rating: e.rating ?? null, tags: e.tags || [], note: e.note || null, corrections: e.corrections || [] }));
    if (evs.length) await c.insert('learning_events', evs, { upsert: true, onConflict: 'local_key' });
    // só regras que valem agora, ou que já valeram e deixaram de valer (o painel mostra "esqueceu")
    const act = new Set(activeRules(L).map((r) => r.key));
    const sent = new Set(cloudSettings().sentActive || []);
    const keys = new Set([...act, ...sent]);
    const rules = [...keys].map((key) => {
      const r = L.rules[key];
      return r && act.has(key)
        ? { key, label: describe(key, ruleValue(key, r)), value: ruleValue(key, r), n: r.n, explicit: !!r.explicit, active: true, updated_at: r.at || new Date().toISOString() }
        : { key, label: r ? describe(key, ruleValue(key, r)) : describe(key, key.endsWith('.removed') ? 1 : 1.0001), value: r ? ruleValue(key, r) : 1, n: r?.n || 0, explicit: !!r?.explicit, active: false, updated_at: new Date().toISOString() };
    });
    if (rules.length) await c.insert('learned_rules', rules, { upsert: true, onConflict: 'user_email,key' });
    const at = new Date().toISOString();
    await saveSettings({ cloud: { lastSync: at, sentActive: [...act] } });
    setState({ cloudStatus: 'ok' } as never);
    return { events: evs.length, rules: rules.length };
  } catch (e) {
    setState({ cloudStatus: 'erro: ' + (e as Error).message } as never);
    throw e;
  }
}

function defaultName() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return 'iPhone'; if (/Android/.test(ua)) return 'Android';
  if (/Windows/.test(ua)) return 'PC Windows'; if (/Mac/.test(ua)) return 'Mac'; return 'Linux';
}

/** Volta do link mágico (versão web/celular): guarda a sessão e limpa a URL. */
export function captureLoginFromUrl() {
  if (typeof location === 'undefined' || !location.hash.includes('access_token')) return false;
  const ok = cloud().takeSessionFromHash(location.hash);
  history.replaceState(null, '', location.pathname + location.search);
  if (ok) setTimeout(() => syncNow().catch(() => {}), 1500);
  return ok;
}
