// Carrega o SDK do LiveKit (livekit-client). Em produção ele vem do próprio site (/vendor, copiado no build);
// se faltar, usa a mesma versão fixa da CDN jsDelivr. Nos testes locais, um SDK falso pode ser posto em window.LivekitClient.
export const LK_VERSION = '2.26.3';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type LK = any;
let loading: Promise<LK> | null = null;

function script(src: string, integrity?: string) {
  return new Promise<void>((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.async = true; s.crossOrigin = 'anonymous';
    if (integrity) s.integrity = integrity;
    s.onload = () => res(); s.onerror = () => rej(new Error('falha ao baixar ' + src));
    document.head.appendChild(s);
  });
}
export function loadLiveKit(): Promise<LK> {
  const w = window as unknown as { LivekitClient?: LK };
  if (w.LivekitClient) return Promise.resolve(w.LivekitClient);
  loading ??= (async () => {
    try { await script('/vendor/livekit-client.umd.js'); }
    catch { await script(`https://cdn.jsdelivr.net/npm/livekit-client@${LK_VERSION}/dist/livekit-client.umd.js`); }
    if (!w.LivekitClient) throw new Error('O módulo de vídeo não carregou. Verifique a internet e recarregue a página.');
    return w.LivekitClient;
  })();
  loading.catch(() => { loading = null; });
  return loading;
}
