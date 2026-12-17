// Voz do chat, com o que o próprio navegador oferece (grátis, sem servidor):
//   • ouvir: reconhecimento de fala (Chrome/Edge/Safari) em português;
//   • falar: síntese de voz do sistema (voz pt-BR quando houver).
// Limite honesto: no Chrome o reconhecimento passa pelo serviço de voz do Google; o Firefox não tem.

/* eslint-disable @typescript-eslint/no-explicit-any */
type Rec = { lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number; start(): void; stop(): void; abort(): void; onresult: ((e: any) => void) | null; onerror: ((e: any) => void) | null; onend: (() => void) | null };
const RecCtor = (): (new () => Rec) | null => (typeof window !== 'undefined' && ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)) || null;

export const canListen = () => !!RecCtor();
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Escuta uma frase. onText recebe o texto parcial (enquanto fala) e o final. Devolve uma função para parar. */
export function listen(on: { text: (t: string, final: boolean) => void; end: (finalText: string) => void; error: (msg: string) => void }): () => void {
  const C = RecCtor();
  if (!C) { on.error('Este navegador não reconhece fala. Use o Chrome ou o Edge.'); return () => {}; }
  const r = new C();
  r.lang = 'pt-BR'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
  let finalText = '';
  r.onresult = (e: any) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) finalText += t; else interim += t;
    }
    on.text((finalText + interim).trim(), !interim);
  };
  r.onerror = (e: any) => on.error(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'O microfone foi bloqueado. Libere no cadeado ao lado do endereço do site.'
    : e.error === 'no-speech' ? 'Não ouvi nada. Tente de novo falando perto do microfone.' : e.error === 'network' ? 'O reconhecimento de voz precisa de internet.' : e.error === 'aborted' ? '' : 'Erro no microfone: ' + e.error);
  r.onend = () => on.end(finalText.trim());
  try { r.start(); } catch (e) { on.error((e as Error).message); }
  return () => { try { r.stop(); } catch { /* já parou */ } };
}

/** Texto limpo para falar (sem Markdown, código e links). */
export function speakable(md: string) {
  return md.replace(/```[\s\S]*?```/g, ' (trecho de código) ').replace(/`([^`]+)`/g, '$1').replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, 'link').replace(/[*_#>|]/g, '').replace(/^\s*[-+]\s+/gm, '')
    .replace(/\n{2,}/g, '. ').replace(/\s+/g, ' ').trim().slice(0, 4000);
}

let current: SpeechSynthesisUtterance | null = null;
/** Fala o texto em português. Interrompe o que estiver falando antes. */
export function speak(md: string, onEnd?: () => void) {
  if (!canSpeak()) return;
  stopSpeaking();
  const u = new SpeechSynthesisUtterance(speakable(md));
  u.lang = 'pt-BR'; u.rate = 1.05;
  const v = speechSynthesis.getVoices().filter((x) => /^pt(-|_)BR/i.test(x.lang));
  u.voice = v.find((x) => /natural|online|neural|google/i.test(x.name)) || v[0] || null;
  u.onend = () => { if (current === u) current = null; onEnd?.(); };
  u.onerror = u.onend;
  current = u;
  speechSynthesis.speak(u);
}
export function stopSpeaking() { if (canSpeak()) { current = null; speechSynthesis.cancel(); } }
export const isSpeaking = () => canSpeak() && speechSynthesis.speaking;
