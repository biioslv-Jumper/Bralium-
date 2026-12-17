import { useEffect, useRef, useState } from 'react';
import { mountViewer, type ViewerHandle } from './viewer';

/** Mostra um .glb (de um link ou de bytes) com animação; arraste para girar, pinça/roda para zoom. */
export function Viewer3D({ url, bytes, name = 'modelo.glb', height = 320 }: { url?: string; bytes?: Uint8Array; name?: string; height?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const h = useRef<ViewerHandle | null>(null);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState<ViewerHandle['info'] | null>(null);
  const [playing, setPlaying] = useState(true);
  const [spin, setSpin] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<Uint8Array | null>(bytes || null);

  useEffect(() => {
    if (bytes) { setData(bytes); return; }
    if (!url) return;
    let alive = true;
    fetch(url).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then((b) => alive && setData(new Uint8Array(b))).catch((e) => alive && setErr('Não deu para baixar o modelo: ' + e.message));
    return () => { alive = false; };
  }, [url, bytes]);

  useEffect(() => {
    if (!data || !ref.current) return;
    try { h.current = mountViewer(ref.current, data); setInfo(h.current.info); setErr(''); } catch (e) { setErr((e as Error).message); }
    return () => { h.current?.dispose(); h.current = null; };
  }, [data]);

  const download = () => {
    if (!data) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: 'model/gltf-binary' }));
    a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  return (
    <div className="viewer3d" data-testid="viewer3d" ref={box}>
      <canvas ref={ref} style={{ width: '100%', height, display: 'block', borderRadius: 10, background: '#1b2130' }} data-testid="viewer3d-canvas" />
      {err && <p className="muted small" style={{ color: '#f88' }}>{err}</p>}
      {!data && !err && <p className="muted small">Carregando o modelo 3D…</p>}
      <div className="viewer3d-bar" style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6, flexWrap: 'wrap' }}>
        {info?.anim && <button type="button" className="b small ghost" onClick={() => { h.current?.setPlaying(!playing); setPlaying(!playing); }}>{playing ? 'Pausar' : 'Animar'}</button>}
        {info && !info.anim && <button type="button" className="b small ghost" onClick={() => { h.current?.setSpin(!spin); setSpin(!spin); }} data-testid="viewer3d-spin">{spin ? 'Parar giro' : 'Girar sozinho'}</button>}
        <button type="button" className="b small ghost" onClick={() => { const el = box.current?.querySelector('canvas'); if (document.fullscreenElement) document.exitFullscreen(); else el?.requestFullscreen?.().catch(() => {}); }} data-testid="viewer3d-full">Tela cheia</button>
        <button type="button" className="b small ghost" onClick={download} disabled={!data} data-testid="viewer3d-download">Baixar .glb</button>
        {info && <span className="muted small" data-testid="viewer3d-info">{Math.round(info.tris).toLocaleString('pt-BR')} triângulos{info.anim ? ` · animação "${info.anim}"` : ''} · arraste para girar, roda/pinça para zoom</span>}
      </div>
    </div>
  );
}
