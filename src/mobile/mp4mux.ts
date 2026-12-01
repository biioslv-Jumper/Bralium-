// Muxer MP4 mínimo (ISO BMFF, não fragmentado, "faststart": moov antes de mdat) para H.264 + AAC
// produzidos pelo WebCodecs no navegador. Uma amostra por chunk; sem B-frames (sem ctts).

export interface VideoTrackIn { width: number; height: number; timescale: number; avcC: Uint8Array; samples: { data: Uint8Array; duration: number; key: boolean }[] }
export interface AudioTrackIn { codec?: 'aac' | 'opus'; preSkip?: number; sampleRate: number; channels: number; asc: Uint8Array; samples: { data: Uint8Array; duration: number }[] }

class W {
  parts: Uint8Array[] = [];
  len = 0;
  u8(v: number) { this.push(new Uint8Array([v & 255])); }
  u16(v: number) { const b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, v); this.push(b); }
  u24(v: number) { this.push(new Uint8Array([(v >> 16) & 255, (v >> 8) & 255, v & 255])); }
  u32(v: number) { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v >>> 0); this.push(b); }
  str(s: string) { this.push(new TextEncoder().encode(s)); }
  bytes(b: Uint8Array) { this.push(b); }
  zeros(n: number) { this.push(new Uint8Array(n)); }
  push(b: Uint8Array) { this.parts.push(b); this.len += b.length; }
  out() { const o = new Uint8Array(this.len); let p = 0; for (const b of this.parts) { o.set(b, p); p += b.length; } return o; }
}

function box(type: string, ...content: Uint8Array[]): Uint8Array {
  const w = new W();
  const size = 8 + content.reduce((a, b) => a + b.length, 0);
  w.u32(size); w.str(type);
  for (const c of content) w.bytes(c);
  return w.out();
}

function full(type: string, version: number, flags: number, body: (w: W) => void, ...children: Uint8Array[]) {
  const w = new W();
  w.u8(version); w.u24(flags);
  body(w);
  return box(type, w.out(), ...children);
}

const MATRIX = [0x00010000, 0, 0, 0, 0x00010000, 0, 0, 0, 0x40000000];

function mvhd(durationMs: number, nextId: number) {
  return full('mvhd', 0, 0, (w) => {
    w.u32(0); w.u32(0); w.u32(1000); w.u32(Math.round(durationMs));
    w.u32(0x00010000); w.u16(0x0100); w.zeros(10);
    for (const m of MATRIX) w.u32(m);
    w.zeros(24); w.u32(nextId);
  });
}

function tkhd(id: number, durationMs: number, width: number, height: number, audio: boolean) {
  return full('tkhd', 0, 3, (w) => {
    w.u32(0); w.u32(0); w.u32(id); w.u32(0); w.u32(Math.round(durationMs));
    w.zeros(8); w.u16(0); w.u16(audio ? 1 : 0); w.u16(audio ? 0x0100 : 0); w.u16(0);
    for (const m of MATRIX) w.u32(m);
    w.u32(width * 65536); w.u32(height * 65536);
  });
}

function mdhd(timescale: number, duration: number) {
  return full('mdhd', 0, 0, (w) => { w.u32(0); w.u32(0); w.u32(timescale); w.u32(duration); w.u16(0x55c4); w.u16(0); });
}

function hdlr(audio: boolean) {
  return full('hdlr', 0, 0, (w) => { w.u32(0); w.str(audio ? 'soun' : 'vide'); w.zeros(12); w.str(audio ? 'SoundHandler' : 'VideoHandler'); w.u8(0); });
}

function dinf() {
  return box('dinf', full('dref', 0, 0, (w) => w.u32(1), full('url ', 0, 1, () => {})));
}

function stts(durations: number[]) {
  const runs: [number, number][] = [];
  for (const d of durations) { const l = runs[runs.length - 1]; if (l && l[1] === d) l[0]++; else runs.push([1, d]); }
  return full('stts', 0, 0, (w) => { w.u32(runs.length); for (const [c, d] of runs) { w.u32(c); w.u32(d); } });
}

function stbl(entry: Uint8Array, sizes: number[], durations: number[], offsets: number[], sync?: number[]) {
  return box('stbl',
    full('stsd', 0, 0, (w) => w.u32(1), entry),
    stts(durations),
    ...(sync ? [full('stss', 0, 0, (w) => { w.u32(sync.length); for (const s of sync) w.u32(s); })] : []),
    full('stsc', 0, 0, (w) => { w.u32(1); w.u32(1); w.u32(1); w.u32(1); }),
    full('stsz', 0, 0, (w) => { w.u32(0); w.u32(sizes.length); for (const s of sizes) w.u32(s); }),
    full('stco', 0, 0, (w) => { w.u32(offsets.length); for (const o of offsets) w.u32(o); }),
  );
}

function avc1(v: VideoTrackIn) {
  const w = new W();
  w.zeros(6); w.u16(1); w.zeros(16); w.u16(v.width); w.u16(v.height);
  w.u32(0x00480000); w.u32(0x00480000); w.u32(0); w.u16(1);
  w.zeros(32); w.u16(0x0018); w.u16(0xffff);
  return box('avc1', w.out(), box('avcC', v.avcC));
}

function descr(tag: number, body: Uint8Array) {
  const w = new W();
  w.u8(tag);
  // Tamanho em 4 bytes (formato "expandido"), aceito por todos os players.
  const n = body.length;
  w.u8(0x80 | ((n >> 21) & 0x7f)); w.u8(0x80 | ((n >> 14) & 0x7f)); w.u8(0x80 | ((n >> 7) & 0x7f)); w.u8(n & 0x7f);
  w.bytes(body);
  return w.out();
}

function mp4a(a: AudioTrackIn) {
  const w = new W();
  w.zeros(6); w.u16(1); w.zeros(8); w.u16(a.channels); w.u16(16); w.u16(0); w.u16(0); w.u32(a.sampleRate * 65536);
  const dsi = descr(0x05, a.asc);
  const dcd = new W(); dcd.u8(0x40); dcd.u8(0x15); dcd.u24(0); dcd.u32(128000); dcd.u32(128000); dcd.bytes(dsi);
  const es = new W(); es.u16(1); es.u8(0); es.bytes(descr(0x04, dcd.out())); es.bytes(descr(0x06, new Uint8Array([0x02])));
  const esds = full('esds', 0, 0, (x) => x.bytes(descr(0x03, es.out())));
  return box('mp4a', w.out(), esds);
}

/** Opus em MP4 (ISO/IEC 14496-12 + especificação "Opus in ISOBMFF"): entrada 'Opus' + caixa 'dOps'. */
function opusEntry(a: AudioTrackIn) {
  const w = new W();
  w.zeros(6); w.u16(1); w.zeros(8); w.u16(a.channels); w.u16(16); w.u16(0); w.u16(0); w.u32(48000 * 65536);
  const d = new W(); d.u8(0); d.u8(a.channels); d.u16(a.preSkip ?? 312); d.u32(a.sampleRate); d.u16(0); d.u8(0);
  return box('Opus', w.out(), box('dOps', d.out()));
}

function buildMoov(v: VideoTrackIn, a: AudioTrackIn | null, base: number) {
  let off = base;
  const vOffsets = v.samples.map((s) => { const o = off; off += s.data.length; return o; });
  const aOffsets = a ? a.samples.map((s) => { const o = off; off += s.data.length; return o; }) : [];
  const vDur = v.samples.reduce((x, s) => x + s.duration, 0);
  const vMs = (vDur / v.timescale) * 1000;
  const aDur = a ? a.samples.reduce((x, s) => x + s.duration, 0) : 0;
  const aMs = a ? (aDur / a.sampleRate) * 1000 : 0;
  const vTrak = box('trak', tkhd(1, vMs, v.width, v.height, false),
    box('mdia', mdhd(v.timescale, vDur), hdlr(false),
      box('minf', full('vmhd', 0, 1, (w) => w.zeros(8)), dinf(),
        stbl(avc1(v), v.samples.map((s) => s.data.length), v.samples.map((s) => s.duration), vOffsets, v.samples.map((s, i) => (s.key ? i + 1 : 0)).filter(Boolean)))));
  const traks = [vTrak];
  if (a) {
    traks.push(box('trak', tkhd(2, aMs, 0, 0, true),
      box('mdia', mdhd(a.sampleRate, aDur), hdlr(true),
        box('minf', full('smhd', 0, 0, (w) => w.u32(0)), dinf(),
          stbl(a.codec === 'opus' ? opusEntry(a) : mp4a(a), a.samples.map((s) => s.data.length), a.samples.map((s) => s.duration), aOffsets)))));
  }
  return box('moov', mvhd(Math.max(vMs, aMs), a ? 3 : 2), ...traks);
}

/** Gera o arquivo MP4 completo. */
export function muxMp4(v: VideoTrackIn, a: AudioTrackIn | null): Blob {
  const ftyp = box('ftyp', new TextEncoder().encode('isom'), new Uint8Array([0, 0, 2, 0]), new TextEncoder().encode('isomiso2avc1mp41'));
  const probe = buildMoov(v, a, 0);
  const mdatSize = v.samples.reduce((x, s) => x + s.data.length, 0) + (a ? a.samples.reduce((x, s) => x + s.data.length, 0) : 0);
  const moov = buildMoov(v, a, ftyp.length + probe.length + 8);
  const head = new W(); head.u32(8 + mdatSize); head.str('mdat');
  const parts = [ftyp, moov, head.out()] as unknown as BlobPart[];
  for (const s of v.samples) parts.push(s.data as unknown as BlobPart);
  if (a) for (const s of a.samples) parts.push(s.data as unknown as BlobPart);
  return new Blob(parts, { type: 'video/mp4' });
}
