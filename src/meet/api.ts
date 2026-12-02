// Salas do Rafa Meet no Supabase (tabela meet_rooms + função meet_get_room) e login.
import { Cloud, Session } from '../cloud/cloud';

declare const __SUPABASE_URL__: string;
declare const __SUPABASE_KEY__: string;

export interface RoomSettings { maxParticipants: number; requireName: boolean; allowScreen: boolean; allowMic: boolean; allowCam: boolean }
export const DEFAULT_SETTINGS: RoomSettings = { maxParticipants: 8, requireName: true, allowScreen: true, allowMic: true, allowCam: true };
export interface Room { id: string; name: string; owner_id: string; settings: RoomSettings; locked: boolean; ended: boolean; blocked: string[]; created_at: string }

const LS = 'rafa-meet';
type Stored = { url: string; key: string; session: Session | null; recent: { id: string; name: string; at: string }[]; prefs: Record<string, unknown> };
export function stored(): Stored {
  let j: Partial<Stored> = {};
  try { j = JSON.parse(localStorage.getItem(LS) || '{}'); } catch { /* sem armazenamento */ }
  // config pode vir do build (Vercel) ou de ?sb=url&k=chave (servidor local)
  const q = new URLSearchParams(location.search);
  return { url: q.get('sb') || j.url || __SUPABASE_URL__ || (location.port ? location.origin : ''), key: q.get('k') || j.key || __SUPABASE_KEY__ || 'local', session: j.session || null, recent: j.recent || [], prefs: j.prefs || {} };
}
export function save(p: Partial<Stored>) { try { localStorage.setItem(LS, JSON.stringify({ ...stored(), ...p })); } catch { /* sem armazenamento */ } }

export function makeCloud(onSession: (s: Session | null) => void) {
  const s = stored();
  return new Cloud({ url: s.url, key: s.key }, s.session, (ses) => { save({ session: ses }); onSession(ses); });
}

/** ID difícil de adivinhar: 12 caracteres (60 bits) sem letras confusas, ex.: K7QX-M2PA-9TRE. */
export function newRoomId() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const b = crypto.getRandomValues(new Uint8Array(12));
  const c = [...b].map((x) => A[x & 31]).join('');
  return `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8, 12)}`;
}
export const ROOM_RE = /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
export function parseRoom(input: string): string | null {
  const m = input.toUpperCase().match(/[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}/);
  return m ? m[0] : null;
}

export async function createRoom(c: Cloud, name: string, settings: RoomSettings): Promise<Room> {
  const s = { ...DEFAULT_SETTINGS, ...settings, maxParticipants: Math.max(2, Math.min(50, Math.round(settings.maxParticipants || 8))) };
  const n = name.trim().slice(0, 80) || 'Reunião';
  for (let i = 0; i < 3; i++) {
    try {
      const [r] = await c.insert('meet_rooms', [{ id: newRoomId(), name: n, settings: s }], { returning: true }) as Room[];
      return r;
    } catch (e) { if (!/duplicate|23505/.test((e as Error).message)) throw e; }
  }
  throw new Error('Não consegui criar a sala, tente de novo.');
}
export async function getRoom(c: Cloud, id: string): Promise<Room | null> {
  const r = await c.rpc<Room[] | Room | null>('meet_get_room', { p_id: id });
  return Array.isArray(r) ? r[0] || null : r;
}
export async function updateRoom(c: Cloud, id: string, patch: Partial<Pick<Room, 'name' | 'settings' | 'locked' | 'ended' | 'blocked'>>) {
  await c.update('meet_rooms', `id=eq.${encodeURIComponent(id)}`, patch);
}
export async function iceServers(c: Cloud): Promise<RTCIceServer[]> {
  try {
    const j = await c.fn<{ iceServers: RTCIceServer[] }>('ice-servers');
    if (j?.iceServers?.length) return j.iceServers;
  } catch { /* sem função: só STUN */ }
  return [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
}
export function remember(id: string, name: string) {
  const r = stored().recent.filter((x) => x.id !== id);
  save({ recent: [{ id, name, at: new Date().toISOString() }, ...r].slice(0, 12) });
}
