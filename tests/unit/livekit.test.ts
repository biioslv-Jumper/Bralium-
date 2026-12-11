import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { handle, signJwt, type Deps, type RoomRow } from '../../supabase/functions/livekit-token/logic';

const SECRET = 'segredo-de-teste-123';
const verify = (jwt: string) => {
  const [h, p, s] = jwt.split('.');
  const good = createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url');
  assert.equal(s, good, 'assinatura HS256 válida');
  return JSON.parse(Buffer.from(p, 'base64url').toString());
};
function deps(room: Partial<RoomRow> | null, over: Partial<Deps> = {}) {
  const calls: [string, Record<string, unknown>, string][] = [];
  const patches: Partial<RoomRow>[] = [];
  const d: Deps = {
    env: { url: 'wss://teste.livekit.cloud', key: 'APIkey', secret: SECRET },
    room: async (id) => (room ? ({ id, name: 'Sala', owner_id: 'dono', locked: false, ended: false, blocked: [], settings: { maxParticipants: 6 }, ...room } as RoomRow) : null),
    user: async (jwt) => (jwt === 'jwt.do.dono' ? { id: 'dono', email: 'd@x', name: 'Dono' } : jwt === 'jwt.do.ana' ? { id: 'ana', email: 'a@x', name: 'Ana' } : null),
    setRoom: async (_id, p) => { patches.push(p); },
    lk: async (m, b, t) => { calls.push([m, b, t]); if (m === 'ListParticipants') return { participants: [{ identity: 'g_1', tracks: [{ sid: 'TR_a', type: 'AUDIO', muted: false }, { sid: 'TR_v', type: 'VIDEO' }] }, { identity: 'u_dono_abcd', tracks: [{ sid: 'TR_b', type: 'AUDIO' }] }] }; return {}; },
    now: () => 1_800_000_000_000, rand: () => 'abcd123456',
    ...over,
  };
  return { d, calls, patches };
}
const ID = 'ABCD-1234-EFGH';

test('convidado recebe ingresso assinado com as permissões da sala', async () => {
  const { d, calls } = deps({ settings: { maxParticipants: 6, allowScreen: false } });
  const r = await handle(d, { room: ID, name: '  Bia <b> ' }, null) as { token: string; identity: string; owner: boolean; url: string };
  const p = verify(r.token);
  assert.equal(p.iss, 'APIkey'); assert.equal(p.sub, 'g_abcd123456'); assert.equal(p.name, 'Bia b');
  assert.equal(p.exp - p.nbf, 6 * 3600 + 10);
  assert.deepEqual(p.video.canPublishSources, ['camera', 'microphone']);
  assert.equal(p.video.room, ID); assert.equal(p.video.roomAdmin, false); assert.equal(r.owner, false); assert.equal(r.url, 'wss://teste.livekit.cloud');
  assert.equal(calls[0][0], 'CreateRoom'); assert.equal(calls[0][1].max_participants, 6);
  assert.equal(verify(calls[0][2]).video.roomCreate, true);
});
test('organizador vira admin e pode tudo; usuário logado usa o nome do perfil', async () => {
  const { d } = deps({ locked: true, settings: { allowScreen: false } });
  const r = await handle(d, { room: ID }, 'jwt.do.dono') as { token: string; owner: boolean; identity: string };
  const p = verify(r.token);
  assert.equal(r.owner, true); assert.equal(p.video.roomAdmin, true); assert.equal(p.name, 'Dono'); assert.match(r.identity, /^u_dono_abcd$/);
  assert.ok(p.video.canPublishSources.includes('screen_share'));
  assert.equal(JSON.parse(p.metadata).owner, true);
});
test('bloqueios: sala inexistente, encerrada, trancada, removido, sem nome, código ruim, sem LiveKit', async () => {
  await assert.rejects(handle(deps(null).d, { room: ID, name: 'x' }, null), /não existe/);
  await assert.rejects(handle(deps({ ended: true }).d, { room: ID, name: 'x' }, null), /encerrada/);
  await assert.rejects(handle(deps({ locked: true }).d, { room: ID, name: 'x' }, null), /trancada/);
  await assert.rejects(handle(deps({ blocked: ['ana'] }).d, { room: ID }, 'jwt.do.ana'), /removido/);
  await assert.rejects(handle(deps({}).d, { room: ID, name: '   ' }, null), /nome/);
  await assert.rejects(handle(deps({}).d, { room: '../x', name: 'a' }, null), /inválido/);
  await assert.rejects(handle(deps({}, { env: {} }).d, { room: ID, name: 'a' }, null), /não foi configurado/);
});
test('moderação só para o organizador', async () => {
  const { d, calls, patches } = deps({});
  await assert.rejects(handle(d, { room: ID, action: 'remove', identity: 'g_1' }, 'jwt.do.ana'), /Só o organizador/);
  await assert.rejects(handle(d, { room: ID, action: 'end' }, null), /Só o organizador/);
  await handle(d, { room: ID, action: 'remove', identity: 'u_ana_x1y2' }, 'jwt.do.dono');
  assert.deepEqual(calls.at(-1)!.slice(0, 2), ['RemoveParticipant', { room: ID, identity: 'u_ana_x1y2' }]);
  assert.deepEqual(patches.at(-1), { blocked: ['ana'] });
  await handle(d, { room: ID, action: 'mute', identity: 'g_1', track: 'TR_a' }, 'jwt.do.dono');
  assert.deepEqual(calls.at(-1)!.slice(0, 2), ['MutePublishedTrack', { room: ID, identity: 'g_1', track_sid: 'TR_a', muted: true }]);
  const m = await handle(d, { room: ID, action: 'mute_all', except: 'u_dono_abcd' }, 'jwt.do.dono') as { muted: number };
  assert.equal(m.muted, 1);
  await handle(d, { room: ID, action: 'lock' }, 'jwt.do.dono'); assert.deepEqual(patches.at(-1), { locked: true });
  await handle(d, { room: ID, action: 'end' }, 'jwt.do.dono'); assert.deepEqual(patches.at(-1), { ended: true }); assert.equal(calls.at(-1)![0], 'DeleteRoom');
});
test('JWT é o formato padrão', async () => {
  const t = await signJwt({ a: 1 }, SECRET);
  assert.equal(JSON.parse(Buffer.from(t.split('.')[0], 'base64url').toString()).alg, 'HS256');
  verify(t);
});
