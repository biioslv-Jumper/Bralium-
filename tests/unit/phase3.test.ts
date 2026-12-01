import { test } from 'node:test';
import assert from 'node:assert/strict';
import { audioEvents } from '../../src/audio/mix';
import { currentWordIndex, distributeWords } from '../../src/engine/captions';
import { createAudioClip, createProject, createSubtitleClip, createVideoClip } from '../../src/model/defaults';
import { addScene, clipLimit, findClip, moveClip, splitClip, trimClip } from '../../src/model/project';
import { exportSrt, parseSrt } from '../../src/subtitles/srt';
import { chunkWords, timeWords } from '../../src/subtitles/timing';
import { addKeyframe } from '../../src/animation/props';
import type { Asset } from '../../src/model/types';

const music: Asset = { id: 'm', name: 'musica.mp3', file: 'm.mp3', kind: 'audio', mime: 'audio/mpeg', size: 1, folder: '', duration: 30 };
const vid: Asset = { id: 'v', name: 'v.mp4', file: 'v.mp4', kind: 'video', mime: 'video/mp4', size: 1, folder: '', duration: 10, width: 1280, height: 720 };

function setup() {
  const p = createProject('tiktok', 30);
  p.assets.push(music, vid);
  addScene(p, 0); addScene(p, 1); // 3 cenas de 4s = 12s
  const at = p.tracks.find((t) => t.kind === 'audio' && t.role === 'music')!;
  const a = createAudioClip(at.id, music, 0, 12);
  p.scenes[0].clips.push(a);
  return { p, a };
}

test('música pode atravessar várias cenas', () => {
  const { p, a } = setup();
  assert.equal(clipLimit(p, 0, a), 12);
  trimClip(p, a.id, 'end', 11);
  assert.equal(a.duration, 11);
  moveClip(p, a.id, 0.5);
  assert.equal(findClip(p, a.id)!.clip.start, 0.5);
});

test('mixagem: volume com keyframes, fades e faixa silenciada', () => {
  const { p, a } = setup();
  a.fadeIn = 1; a.fadeOut = 2; a.volume = 100;
  addKeyframe(a, 'volume', 4, 100, 'linear');
  addKeyframe(a, 'volume', 6, 50, 'linear');
  const [ev] = audioEvents(p);
  assert.equal(ev.globalStart, 0);
  assert.equal(ev.gain(0.5), 0.5);
  assert.equal(ev.gain(5), 0.75);
  assert.equal(ev.gain(11), 0.25);
  p.tracks.find((t) => t.id === a.trackId)!.muted = true;
  assert.equal(audioEvents(p).length, 0);
});

test('vídeo: som segue velocidade; reverso e mudo não entram na mixagem', () => {
  const { p } = setup();
  const vt = p.tracks.find((t) => t.kind === 'video')!;
  const v = createVideoClip(vt.id, vid, 1, 3);
  v.speed = 2; v.trimIn = 1;
  p.scenes[1].clips.push(v);
  const ev = audioEvents(p).find((e) => e.clipId === v.id)!;
  assert.equal(ev.globalStart, 5);
  assert.equal(ev.rate, 2);
  v.reverse = true;
  assert.equal(audioEvents(p).find((e) => e.clipId === v.id), undefined);
});

test('cortar vídeo avança o início no arquivo (considerando a velocidade)', () => {
  const { p } = setup();
  const vt = p.tracks.find((t) => t.kind === 'video')!;
  const v = createVideoClip(vt.id, vid, 0, 4);
  v.speed = 1.5; v.trimIn = 2;
  p.scenes[0].clips.push(v);
  const id = splitClip(p, v.id, 2)!;
  const b = findClip(p, id)!.clip as typeof v;
  assert.equal(b.trimIn, 5);
});

test('palavras distribuídas nos trechos de fala, sem cair no silêncio', () => {
  const words = 'um dois três quatro cinco seis'.split(' ');
  const t = timeWords(words, [{ start: 0, end: 1.5 }, { start: 3, end: 4.5 }]);
  assert.equal(t.length, 6);
  for (const w of t) assert.ok(!(w.start > 1.5 + 1e-6 && w.start < 3 - 1e-6), `palavra ${w.text} começou no silêncio (${w.start})`);
  assert.ok(t[5].end <= 4.5 + 1e-6);
  const chunks = chunkWords(t, 4);
  assert.deepEqual(chunks.map((c) => c.length), [4, 2]);
  assert.deepEqual(chunkWords(timeWords(['Olá.', 'Tudo', 'bem?', 'Sim'], [{ start: 0, end: 2 }]), 5).map((c) => c.length), [1, 2, 1]);
});

test('destaque da palavra atual', () => {
  const w = distributeWords('a bb ccc', 3);
  assert.equal(currentWordIndex(w, 0.01), 0);
  assert.equal(currentWordIndex(w, 2.9), 2);
});

test('SRT: ler e gravar', () => {
  const srt = '1\n00:00:01,000 --> 00:00:02,500\nOlá <i>mundo</i>\n\n2\n00:00:05,200 --> 00:00:07,000\nSegunda linha\n';
  const items = parseSrt(srt);
  assert.deepEqual(items.map((i) => [i.start, i.end, i.text]), [[1, 2.5, 'Olá mundo'], [5.2, 7, 'Segunda linha']]);
  const { p } = setup();
  const st = p.tracks.find((t) => t.kind === 'subtitle')!;
  p.scenes[1].clips.push(createSubtitleClip(st.id, 0.5, 1.25, 'Na cena dois'));
  assert.match(exportSrt(p), /^1\n00:00:04,500 --> 00:00:05,750\nNa cena dois/);
});
