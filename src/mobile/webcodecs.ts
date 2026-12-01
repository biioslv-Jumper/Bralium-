// Exportação no navegador (celular): WebCodecs (codificador de vídeo do aparelho) → H.264 + AAC → MP4.
import { AudioTrackIn, muxMp4, VideoTrackIn } from './mp4mux';

const VIDEO_CODECS = ['avc1.640034', 'avc1.640033', 'avc1.64002A', 'avc1.4D4033', 'avc1.4D0028', 'avc1.42E033', 'avc1.42E01F'];

export async function webCodecsSupport() {
  const ok = typeof window !== 'undefined' && 'VideoEncoder' in window;
  let audio: false | 'AAC' | 'Opus' = false;
  if ('AudioEncoder' in window) {
    for (const [codec, name] of [['mp4a.40.2', 'AAC'], ['opus', 'Opus']] as const) {
      try { if ((await AudioEncoder.isConfigSupported({ codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 })).supported) { audio = name; break; } } catch { /* próximo */ }
    }
  }
  return { video: ok, audio };
}

export class BrowserEncoder {
  private enc!: VideoEncoder;
  private samples: VideoTrackIn['samples'] = [];
  private avcC: Uint8Array | null = null;
  private error: Error | null = null;
  private audio: AudioTrackIn | null = null;
  audioCodec: string | null = null;
  readonly timescale = 90000;

  constructor(readonly width: number, readonly height: number, readonly fps: number, readonly bitrate: number) {}

  async init() {
    if (!('VideoEncoder' in window)) throw new Error('Este navegador não tem WebCodecs (VideoEncoder). Use Chrome no Android ou Safari 16.4+ no iPhone.');
    let config: VideoEncoderConfig | null = null;
    for (const codec of VIDEO_CODECS) {
      const c: VideoEncoderConfig = { codec, width: this.width, height: this.height, bitrate: this.bitrate, framerate: this.fps, avc: { format: 'avc' }, latencyMode: 'quality' };
      try { if ((await VideoEncoder.isConfigSupported(c)).supported) { config = c; break; } } catch { /* próximo */ }
    }
    if (!config) throw new Error(`O aparelho não consegue codificar H.264 em ${this.width}×${this.height}. Tente a resolução "rascunho".`);
    this.enc = new VideoEncoder({
      output: (chunk, meta) => {
        const desc = meta?.decoderConfig?.description;
        if (desc && !this.avcC) this.avcC = new Uint8Array(desc instanceof ArrayBuffer ? desc : (desc as ArrayBufferView).buffer.slice((desc as ArrayBufferView).byteOffset, (desc as ArrayBufferView).byteOffset + (desc as ArrayBufferView).byteLength));
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        this.samples.push({ data, duration: Math.round(this.timescale / this.fps), key: chunk.type === 'key' });
      },
      error: (e) => { this.error = e as Error; },
    });
    this.enc.configure(config);
    return config.codec;
  }

  async addFrame(source: CanvasImageSource, index: number) {
    if (this.error) throw this.error;
    const frame = new VideoFrame(source, { timestamp: Math.round((index * 1e6) / this.fps), duration: Math.round(1e6 / this.fps) });
    this.enc.encode(frame, { keyFrame: index % (this.fps * 2) === 0 });
    frame.close();
    // Controle de fila: não deixa o codificador acumular quadros (memória do celular).
    while (this.enc.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 4));
  }

  /** Codifica a mixagem (PCM planar) em AAC. Sem suporte a AAC, o vídeo sai sem áudio. */
  async setAudio(channels: Float32Array[], sampleRate: number) {
    if (!('AudioEncoder' in window)) return false;
    // AAC é o padrão (celulares, Windows, Mac, Safari). Onde não houver AAC (ex.: Chrome no Linux), usa Opus no MP4.
    let codec: 'aac' | 'opus' = 'aac';
    let cfg: AudioEncoderConfig = { codec: 'mp4a.40.2', sampleRate, numberOfChannels: channels.length, bitrate: 160000 };
    const ok = async (c: AudioEncoderConfig) => { try { return !!(await AudioEncoder.isConfigSupported(c)).supported; } catch { return false; } };
    if (!(await ok(cfg))) {
      if (sampleRate !== 48000) return false;
      codec = 'opus'; cfg = { codec: 'opus', sampleRate, numberOfChannels: channels.length, bitrate: 160000 };
      if (!(await ok(cfg))) return false;
    }
    const samples: AudioTrackIn['samples'] = [];
    let asc: Uint8Array | null = null;
    let err: Error | null = null;
    const ae = new AudioEncoder({
      output: (chunk, meta) => {
        const d = meta?.decoderConfig?.description;
        if (d && !asc) asc = new Uint8Array(d instanceof ArrayBuffer ? d : (d as ArrayBufferView).buffer.slice((d as ArrayBufferView).byteOffset, (d as ArrayBufferView).byteOffset + (d as ArrayBufferView).byteLength));
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        samples.push({ data, duration: codec === 'opus' ? Math.round(((chunk.duration || 20000) / 1e6) * sampleRate) : 1024 });
      },
      error: (e) => { err = e as Error; },
    });
    ae.configure(cfg);
    const n = channels[0].length;
    const block = 1024 * 8;
    for (let i = 0; i < n; i += block) {
      const len = Math.min(block, n - i);
      const planar = new Float32Array(len * channels.length);
      channels.forEach((c, ch) => planar.set(c.subarray(i, i + len), ch * len));
      const ad = new AudioData({ format: 'f32-planar', sampleRate, numberOfFrames: len, numberOfChannels: channels.length, timestamp: Math.round((i / sampleRate) * 1e6), data: planar });
      ae.encode(ad);
      ad.close();
    }
    await ae.flush();
    ae.close();
    if (err) throw err;
    if (codec === 'opus') {
      // pre-skip vem do cabeçalho OpusHead (bytes 10–11, little-endian) quando o navegador o fornece
      const preSkip = asc && asc.length >= 12 && asc[0] === 0x4f ? asc[10] | (asc[11] << 8) : 312;
      this.audio = { codec, preSkip, sampleRate, channels: channels.length, asc: new Uint8Array(0), samples };
      this.audioCodec = 'Opus';
      return true;
    }
    if (!asc) { // AAC-LC estéreo 48 kHz, caso o navegador não forneça a configuração
      const idx = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000].indexOf(sampleRate);
      asc = new Uint8Array([(2 << 3) | (idx >> 1), ((idx & 1) << 7) | (channels.length << 3)]);
    }
    this.audio = { codec, sampleRate, channels: channels.length, asc, samples };
    this.audioCodec = 'AAC';
    return true;
  }

  async finish(): Promise<Blob> {
    await this.enc.flush();
    this.enc.close();
    if (this.error) throw this.error;
    if (!this.avcC) throw new Error('O codificador não retornou a configuração H.264.');
    return muxMp4({ width: this.width, height: this.height, timescale: this.timescale, avcC: this.avcC, samples: this.samples }, this.audio);
  }

  cancel() { try { this.enc.close(); } catch { /* já fechado */ } }
}

/** Lê um WAV PCM 16 bits (gerado pela mixagem) para canais Float32. */
export function parseWav(buf: ArrayBuffer): { channels: Float32Array[]; sampleRate: number } {
  const v = new DataView(buf);
  const ch = v.getUint16(22, true), sr = v.getUint32(24, true);
  let p = 12;
  while (p < v.byteLength - 8) { const id = String.fromCharCode(v.getUint8(p), v.getUint8(p + 1), v.getUint8(p + 2), v.getUint8(p + 3)); const size = v.getUint32(p + 4, true); if (id === 'data') { p += 8; break; } p += 8 + size; }
  const n = Math.floor((v.byteLength - p) / (2 * ch));
  const channels = Array.from({ length: ch }, () => new Float32Array(n));
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) channels[c][i] = v.getInt16(p + (i * ch + c) * 2, true) / 32768;
  return { channels, sampleRate: sr };
}
