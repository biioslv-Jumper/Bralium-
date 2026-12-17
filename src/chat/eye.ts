// "Olho" embutido: um modelo de visão que roda DENTRO do navegador (Transformers.js + Florence-2).
// Não precisa de login, do PC ligado com Ollama, nem de chave. Usa a placa de vídeo (WebGPU) quando dá;
// senão roda no processador (WASM, mais lento). Baixa ~250 MB na 1ª vez; depois fica guardado no navegador.
// O Florence-2 descreve em inglês: o cérebro recebe a descrição e responde em português.

export const EYE_LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3';
export const EYE_MODEL = 'onnx-community/Florence-2-base-ft';

type Progress = (pct: number | null, what: string) => void;
interface Loaded { see(image: string): Promise<{ caption: string; ocr: string }>; device: string }
// deno-lint-ignore no-explicit-any
type TF = any;

let loading: Promise<Loaded> | null = null;
let listeners: Progress[] = [];

export const eyeSupported = () => typeof WebAssembly === 'object';
export const eyeHasGpu = () => typeof navigator !== 'undefined' && 'gpu' in navigator;

async function hasGpu(): Promise<boolean> {
  try { return eyeHasGpu() && !!(await (navigator as unknown as { gpu: { requestAdapter(): Promise<unknown> } }).gpu.requestAdapter()); } catch { return false; }
}

function load(): Promise<Loaded> {
  return (loading ||= (async () => {
    const tf: TF = await import(/* @vite-ignore */ EYE_LIB);
    const gpu = await hasGpu();
    const files = new Map<string, [number, number]>();
    const progress_callback = (p: { status: string; file?: string; loaded?: number; total?: number }) => {
      if (p.status !== 'progress' || !p.file || !p.total) return;
      files.set(p.file, [p.loaded || 0, p.total]);
      let a = 0, b = 0; for (const [l, t] of files.values()) { a += l; b += t; }
      for (const f of listeners) f(b ? Math.round((a / b) * 100) : null, 'baixando o olho da IA (só na 1ª vez)');
    };
    const opts = gpu
      ? { device: 'webgpu', dtype: { embed_tokens: 'fp16', vision_encoder: 'fp16', encoder_model: 'q4', decoder_model_merged: 'q4' }, progress_callback }
      : { device: 'wasm', dtype: 'q8', progress_callback };
    const [model, processor, tokenizer] = await Promise.all([
      tf.Florence2ForConditionalGeneration.from_pretrained(EYE_MODEL, opts),
      tf.AutoProcessor.from_pretrained(EYE_MODEL, { progress_callback }),
      tf.AutoTokenizer.from_pretrained(EYE_MODEL, { progress_callback }),
    ]);
    const run = async (image: TF, task: string, max: number) => {
      const text = tokenizer(processor.construct_prompts(task));
      const vis = await processor(image);
      const ids = await model.generate({ ...text, ...vis, max_new_tokens: max });
      const raw = tokenizer.batch_decode(ids, { skip_special_tokens: false })[0];
      const out = processor.post_process_generation(raw, task, image.size);
      return String(out?.[task] ?? '').replace(/<\/?s>|<pad>/g, '').trim();
    };
    return {
      device: gpu ? 'placa de vídeo (WebGPU)' : 'processador (WASM)',
      async see(src: string) {
        const image = await tf.RawImage.fromURL(src);
        const caption = await run(image, '<MORE_DETAILED_CAPTION>', 160);
        const ocr = await run(image, '<OCR>', 120);
        return { caption, ocr };
      },
    };
  })().catch((e) => { loading = null; throw e; }));
}

/** Descreve a imagem no próprio navegador. Lança erro em português se não der. */
export async function describeImageLocal(image: string, onProgress?: Progress, signal?: AbortSignal): Promise<string> {
  if (!eyeSupported()) throw new Error('este navegador não roda o olho embutido');
  if (onProgress) listeners.push(onProgress);
  try {
    let eye: Loaded;
    try { eye = await load(); }
    catch (e) { throw new Error(`não consegui carregar o olho embutido (${(e as Error).message || 'sem internet?'})`); }
    if (signal?.aborted) throw Object.assign(new Error('cancelado'), { name: 'AbortError' });
    onProgress?.(null, `olhando (${eye.device})`);
    const { caption, ocr } = await eye.see(image);
    if (signal?.aborted) throw Object.assign(new Error('cancelado'), { name: 'AbortError' });
    if (!caption && !ocr) throw new Error('o olho embutido não descreveu nada');
    const txt = ocr && ocr.replace(/\s+/g, '').length > 2 ? `\nTexto visível (OCR): ${ocr.slice(0, 1500)}` : '';
    return `(Descrição automática em inglês, feita no navegador pelo Florence-2 — responda em português.)\n${caption}${txt}`.slice(0, 4000);
  } finally {
    if (onProgress) listeners = listeners.filter((f) => f !== onProgress);
  }
}
