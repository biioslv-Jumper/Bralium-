import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { setPropAt, valueAt } from '../animation/props';
import { makeGetter, onAssetLoaded } from '../engine/assets';
import { allDrawn, setDrawn } from '../engine/drawnCache';
import { applyMatrix, DrawnItem, hitTest, invertPoint, renderFrame } from '../engine/render';
import { getVideoFrameGetter } from '../engine/media';
import { cameraOf, findClip, totalDuration, totalFrames } from '../model/project';
import { seek, select, stepFrames, stop, togglePlay } from '../store/actions';
import { commit, endMerge, getState, setState, useStore } from '../store/store';
import { formatTime, IconButton, Select } from './controls';
import { Icon } from './icons';
import { perf } from '../utils/perf';
import { dropAsset } from '../store/polish';

type Handle = { kind: 'scale' | 'sx' | 'sy' | 'rotate'; x: number; y: number };
type Guide = { axis: 'x' | 'y'; pos: number };

const QUALITY_SCALE = { high: 1, medium: 0.6, low: 0.35 } as const;

function corners(it: DrawnItem) {
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => applyMatrix(it.m, (x * it.w) / 2, (y * it.h) / 2));
}

function bbox(it: DrawnItem) {
  const c = corners(it);
  const xs = c.map((p) => p.x), ys = c.map((p) => p.y);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

/** Alças da caixa de seleção, em pixels do quadro. `u` = pixels do quadro por pixel de tela. */
function handlesOf(it: DrawnItem, u: number): Handle[] {
  const pt = (x: number, y: number) => applyMatrix(it.m, (x * it.w) / 2, (y * it.h) / 2);
  const hs: Handle[] = [];
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) hs.push({ kind: 'scale', ...pt(x, y) });
  hs.push({ kind: 'sx', ...pt(1, 0) }, { kind: 'sx', ...pt(-1, 0) }, { kind: 'sy', ...pt(0, 1) }, { kind: 'sy', ...pt(0, -1) });
  // Alça de rotação: acima do topo, a 28 px de tela.
  const top = pt(0, -1), center = pt(0, 0);
  const d = Math.hypot(top.x - center.x, top.y - center.y) || 1;
  hs.push({ kind: 'rotate', x: top.x + ((top.x - center.x) / d) * 28 * u, y: top.y + ((top.y - center.y) / d) * 28 * u });
  return hs;
}

export function Preview() {
  const project = useStore((s) => s.project);
  const time = useStore((s) => s.time);
  const playing = useStore((s) => s.playing);
  const assetsDir = useStore((s) => s.assetsDir);
  const selectedId = useStore((s) => s.selection.clipId);
  const cameraSel = useStore((s) => s.selection.cameraSceneId);
  const quality = useStore((s) => s.previewQuality);
  const refOverlay = useStore((s) => s.refOverlay);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState({ w: 300, h: 500 });
  const [tick, setTick] = useState(0);
  const [guides, setGuides] = useState(true);
  const [snapGuides, setSnapGuides] = useState<Guide[]>([]);
  const snapRef = useRef<Guide[]>([]);
  snapRef.current = snapGuides;
  const [renderMs, setRenderMs] = useState(0);
  const { width: W, height: H, fps } = project.settings;

  useEffect(() => onAssetLoaded(() => setTick((t) => t + 1)), []);

  useLayoutEffect(() => {
    const el = wrapRef.current!;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      const scale = Math.min((r.width - 40) / W, (r.height - 40) / H);
      setBox({ w: Math.max(40, Math.floor(W * scale)), h: Math.max(40, Math.floor(H * scale)) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [W, H]);

  // Renderiza na resolução da tela (ou menor, conforme a qualidade escolhida): mantém a prévia fluida.
  useEffect(() => {
    const cv = canvasRef.current!;
    const pf = perf();
    const dpr = Math.min(pf.dprCap, window.devicePixelRatio || 1);
    let q = quality === 'auto' ? (playing ? pf.playingScale : 1) : QUALITY_SCALE[quality];
    q = Math.min(q, pf.previewCap);
    // Piso de nitidez: nunca abaixo de ~1,25 px de canvas por px de tela (prévias pequenas, como no celular, ficavam borradas).
    const floor = box.w < 520 ? Math.min(1.25, window.devicePixelRatio || 1) : 0;
    const pw = Math.max(16, Math.round(box.w * Math.max(dpr * q, floor))), ph = Math.max(16, Math.round(box.h * Math.max(dpr * q, floor)));
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    const ctx = cv.getContext('2d')!;
    const k = pw / W;
    const t0 = performance.now();
    const items = renderFrame(ctx, project, time, {
      pixelScale: k, getImage: makeGetter(project.assets, assetsDir), getVideoFrame: getVideoFrameGetter(project.assets, assetsDir, playing),
      placeholders: true, lowQuality: quality === 'low' || (playing && pf.lowQualityPlaying),
    });
    setDrawn(items);
    setRenderMs(performance.now() - t0);
    drawOverlay(items);
  }, [project, time, assetsDir, box, tick, selectedId, playing, guides, W, snapGuides, quality, refOverlay]);

  /** Desenha caixa de seleção, alças e guias em uma camada que cobre todo o palco (as alças podem ficar fora do quadro). */
  function drawOverlay(items: DrawnItem[]) {
    const ov = overlayRef.current, cv = canvasRef.current, stage = wrapRef.current;
    if (!ov || !cv || !stage) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const sr = stage.getBoundingClientRect(), cr = cv.getBoundingClientRect();
    if (ov.width !== Math.round(sr.width * dpr) || ov.height !== Math.round(sr.height * dpr)) { ov.width = Math.round(sr.width * dpr); ov.height = Math.round(sr.height * dpr); }
    const o = ov.getContext('2d')!;
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.clearRect(0, 0, ov.width, ov.height);
    const sc = cr.width / W; // px de tela por px do quadro
    // Quadro → pixels do overlay.
    o.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * (cr.left - sr.left), dpr * (cr.top - sr.top));
    const u = 1 / sc;
    if (guides) {
      o.strokeStyle = 'rgba(255,255,255,0.14)';
      o.lineWidth = u;
      o.setLineDash([8 * u, 7 * u]);
      o.strokeRect(W * 0.05, H * 0.05, W * 0.9, H * 0.9);
      o.setLineDash([]);
    }
    for (const g of snapRef.current) {
      o.strokeStyle = '#ff4fd8';
      o.lineWidth = 1.2 * u;
      o.beginPath();
      if (g.axis === 'x') { o.moveTo(g.pos, -20 * u); o.lineTo(g.pos, H + 20 * u); } else { o.moveTo(-20 * u, g.pos); o.lineTo(W + 20 * u, g.pos); }
      o.stroke();
    }
    const ref = getState().refOverlay;
    if (ref) {
      const st = getState();
      const img = makeGetter(st.project.assets, st.assetsDir)(ref.assetId);
      if (img) {
        const f = Math.min(W / img.width, H / img.height);
        o.globalAlpha = ref.opacity / 100;
        o.drawImage(img, (W - img.width * f) / 2, (H - img.height * f) / 2, img.width * f, img.height * f);
        o.globalAlpha = 1;
      }
    }
    const it = items.find((d) => d.clipId === getState().selection.clipId);
    if (!it || getState().playing) return;
    const cs = corners(it);
    o.strokeStyle = '#7c5cff';
    o.lineWidth = 1.5 * u;
    o.beginPath();
    cs.forEach((p, i) => (i ? o.lineTo(p.x, p.y) : o.moveTo(p.x, p.y)));
    o.closePath();
    o.stroke();
    const hs = handlesOf(it, u);
    const top = applyMatrix(it.m, 0, -it.h / 2);
    const rot = hs[hs.length - 1];
    o.beginPath(); o.moveTo(top.x, top.y); o.lineTo(rot.x, rot.y); o.stroke();
    for (const hh of hs) {
      o.fillStyle = hh.kind === 'rotate' ? '#2ee6d6' : '#fff';
      o.beginPath();
      if (hh.kind === 'rotate') o.arc(hh.x, hh.y, 5 * u, 0, Math.PI * 2);
      else o.rect(hh.x - 4.5 * u, hh.y - 4.5 * u, 9 * u, 9 * u);
      o.fill(); o.stroke();
    }
  }

  function toFrame(clientX: number, clientY: number) {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * W, y: ((clientY - r.top) / r.height) * H };
  }

  function drag(e: React.PointerEvent, onMove: (p: { x: number; y: number }, ev: PointerEvent) => void, onUp?: () => void) {
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => onMove(toFrame(ev.clientX, ev.clientY), ev);
    const up = () => { target.removeEventListener('pointermove', move); target.removeEventListener('pointerup', up); endMerge(); onUp?.(); };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', up);
  }

  function onPointerDown(e: React.PointerEvent) {
    if (e.button !== 0) return;
    stop();
    const pt = toFrame(e.clientX, e.clientY);
    const u = W / box.w;
    const st = getState();
    const drawn = allDrawn();
    // 1) Alças do item selecionado.
    const selItem = drawn.find((d) => d.clipId === st.selection.clipId);
    if (selItem) {
      // Dedo: alças com área maior, mas tocar DENTRO do elemento move (exceto bem em cima da alça).
      const touch = e.pointerType === 'touch';
      const inside = touch && hitTest([selItem], pt.x, pt.y) === selItem.clipId;
      const hit = (touch ? (inside ? 8 : 22) : 9) * u;
      const h = handlesOf(selItem, u).map((hh) => ({ hh, d: Math.hypot(hh.x - pt.x, hh.y - pt.y) })).filter((x) => x.d <= hit).sort((a, b) => a.d - b.d)[0]?.hh;
      if (h) return startTransform(e, selItem, h, pt);
    }
    // 2) Clique em um elemento.
    const id = hitTest(drawn, pt.x, pt.y);
    if (!id && st.selection.cameraSceneId) return startCameraPan(e, pt);
    select({ clipId: id });
    if (!id) return;
    const f = findClip(st.project, id);
    const track = f && st.project.tracks.find((t) => t.id === f.clip.trackId);
    if (!f || track?.locked) return;
    startMove(e, drawn.find((d) => d.clipId === id)!, pt);
  }

  function clipCtx(id: string) {
    const st = getState();
    const f = findClip(st.project, id)!;
    return { f, lt: st.time - f.sceneStart - f.clip.start };
  }

  function startMove(e: React.PointerEvent, it: DrawnItem, p0: { x: number; y: number }) {
    const { f, lt } = clipCtx(it.clipId);
    const v0x = valueAt(f.clip, 'x', lt), v0y = valueAt(f.clip, 'y', lt);
    const b0 = bbox(it);
    const u = W / box.w;
    const others = allDrawn().filter((d) => d.clipId !== it.clipId).map(bbox);
    const xs = [0, W / 2, W, ...others.flatMap((o) => [o.minX, (o.minX + o.maxX) / 2, o.maxX])];
    const ys = [0, H / 2, H, ...others.flatMap((o) => [o.minY, (o.minY + o.maxY) / 2, o.maxY])];
    const key = 'drag-' + it.clipId + Math.random();
    drag(e, (p, ev) => {
      let dx = p.x - p0.x, dy = p.y - p0.y;
      const g: Guide[] = [];
      if (!ev.altKey) {
        // Ímã: bordas e centro do elemento contra bordas/centro do quadro e de outros elementos.
        const cand = (vals: number[], edges: number[]) => {
          let best: { d: number; at: number } | null = null;
          for (const e2 of edges) for (const v of vals) { const d = v - e2; if (Math.abs(d) < 7 * u && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, at: v }; }
          return best;
        };
        const bx = cand(xs, [b0.minX + dx, (b0.minX + b0.maxX) / 2 + dx, b0.maxX + dx]);
        const by = cand(ys, [b0.minY + dy, (b0.minY + b0.maxY) / 2 + dy, b0.maxY + dy]);
        if (bx) { dx += bx.d; g.push({ axis: 'x', pos: bx.at }); }
        if (by) { dy += by.d; g.push({ axis: 'y', pos: by.at }); }
      }
      if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
      setSnapGuides(g);
      // Desloca no mundo (desfaz a câmera).
      const w = invertPoint(it.pm, it.pm[4] + dx, it.pm[5] + dy);
      commit('Mover', (pr) => {
        const c = findClip(pr, it.clipId)!.clip;
        setPropAt(c, 'x', lt, Math.round(v0x + w.x), pr.settings.fps);
        setPropAt(c, 'y', lt, Math.round(v0y + w.y), pr.settings.fps);
      }, { merge: key });
    }, () => setSnapGuides([]));
  }

  function startTransform(e: React.PointerEvent, it: DrawnItem, h: Handle, p0: { x: number; y: number }) {
    const { f, lt } = clipCtx(it.clipId);
    const c0 = applyMatrix(it.m, 0, 0);
    const s0 = valueAt(f.clip, 'scale', lt), sx0 = valueAt(f.clip, 'scaleX', lt), sy0 = valueAt(f.clip, 'scaleY', lt), r0 = valueAt(f.clip, 'rotation', lt);
    const l0 = invertPoint(it.m, p0.x, p0.y);
    const d0 = Math.hypot(p0.x - c0.x, p0.y - c0.y) || 1;
    const a0 = Math.atan2(p0.y - c0.y, p0.x - c0.x);
    const key = 'xf-' + it.clipId + Math.random();
    drag(e, (p, ev) => {
      commit(h.kind === 'rotate' ? 'Girar' : 'Redimensionar', (pr) => {
        const c = findClip(pr, it.clipId)!.clip;
        const fpsP = pr.settings.fps;
        if (h.kind === 'scale') {
          let s = s0 * (Math.hypot(p.x - c0.x, p.y - c0.y) / d0);
          if (ev.shiftKey) s = Math.round(s / 5) * 5;
          setPropAt(c, 'scale', lt, Math.max(1, Math.round(s * 10) / 10), fpsP);
        } else if (h.kind === 'sx' || h.kind === 'sy') {
          const l = invertPoint(it.m, p.x, p.y);
          const ratio = h.kind === 'sx' ? Math.abs(l.x) / (Math.abs(l0.x) || 1) : Math.abs(l.y) / (Math.abs(l0.y) || 1);
          const base = h.kind === 'sx' ? sx0 : sy0;
          setPropAt(c, h.kind === 'sx' ? 'scaleX' : 'scaleY', lt, Math.max(1, Math.round(base * ratio * 10) / 10), fpsP);
        } else {
          let r = r0 + ((Math.atan2(p.y - c0.y, p.x - c0.x) - a0) * 180) / Math.PI;
          if (ev.shiftKey) r = Math.round(r / 15) * 15;
          setPropAt(c, 'rotation', lt, Math.round(r * 10) / 10, fpsP);
        }
      }, { merge: key });
    });
  }

  function startCameraPan(e: React.PointerEvent, p0: { x: number; y: number }) {
    const st = getState();
    const sceneId = st.selection.cameraSceneId!;
    const idx = st.project.scenes.findIndex((s) => s.id === sceneId);
    const starts = st.project.scenes.slice(0, idx).reduce((a, s) => a + s.duration, 0);
    const lt = Math.min(st.project.scenes[idx].duration, Math.max(0, st.time - starts));
    const cam = cameraOf(st.project.scenes[idx]);
    const x0 = valueAt(cam, 'x', lt), y0 = valueAt(cam, 'y', lt), z = valueAt(cam, 'zoom', lt) / 100;
    const key = 'campan' + Math.random();
    drag(e, (p) => {
      commit('Mover câmera', (pr) => {
        const sc = pr.scenes.find((s) => s.id === sceneId)!;
        const c = cameraOf(sc);
        setPropAt(c, 'x', lt, Math.round(x0 - (p.x - p0.x) / z), pr.settings.fps);
        setPropAt(c, 'y', lt, Math.round(y0 - (p.y - p0.y) / z), pr.settings.fps);
      }, { merge: key });
    });
  }

  const total = totalDuration(project);
  const frame = Math.min(totalFrames(project), Math.round(time * fps));

  return (
    <div className="preview">
      <div className={`stage ${cameraSel ? 'campan' : ''}`} ref={wrapRef} onPointerDown={onPointerDown} data-testid="stage"
        onDragOver={(e) => { if (e.dataTransfer.types.includes('application/x-rafa-asset')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }}
        onDrop={(e) => { const id = e.dataTransfer.getData('application/x-rafa-asset'); if (!id) return; e.preventDefault(); e.stopPropagation(); dropAsset(id); }}>
        <canvas ref={canvasRef} data-testid="preview-canvas" style={{ width: box.w, height: box.h }} />
        <canvas ref={overlayRef} className="overlay" />
        {cameraSel && <div className="stagebadge">Câmera selecionada · arraste para mover a câmera</div>}
      </div>
      <div className="transport">
        <div className="tgroup">
          <IconButton icon="toStart" tip="Início (Home)" onClick={() => { stop(); seek(0); }} testId="btn-start" />
          <IconButton icon="left" tip="Quadro anterior (←)" onClick={() => stepFrames(-1)} />
          <IconButton icon={playing ? 'pause' : 'play'} tip="Play/Pause (Espaço)" onClick={togglePlay} className="playbtn" size={18} testId="btn-play" />
          <IconButton icon="right" tip="Próximo quadro (→)" onClick={() => stepFrames(1)} />
          <IconButton icon="toEnd" tip="Final (End)" onClick={() => { stop(); seek(total); }} testId="btn-end" />
        </div>
        <input className="scrubber" type="range" min={0} max={total} step={1 / fps} value={time} data-testid="time-slider"
          onChange={(e) => { stop(); seek(parseFloat(e.target.value)); }} />
        <div className="timecode" data-testid="timecode">
          <b>{formatTime(time, fps)}</b><span> / {formatTime(total, fps)}</span>
          <em data-testid="frame-counter">Quadro {frame} / {totalFrames(project)}</em>
        </div>
        <span className="rendertime" data-tip="Tempo para desenhar o quadro atual">{renderMs.toFixed(0)} ms</span>
        <Select value={quality} options={[{ value: 'auto', label: 'Prévia: auto' }, { value: 'high', label: 'Prévia: alta' }, { value: 'medium', label: 'Prévia: média' }, { value: 'low', label: 'Prévia: baixa' }]} onChange={(v) => setState({ previewQuality: v })} />
        {refOverlay && <span className="refctl" data-testid="ref-overlay-ctl">Ref.<input type="range" min={5} max={90} value={refOverlay.opacity} onChange={(e) => setState({ refOverlay: { ...refOverlay, opacity: Number(e.target.value) } })} /><button className="mini" onClick={() => setState({ refOverlay: null })} data-tip="Ocultar referência"><Icon name="close" size={11} /></button></span>}
        <IconButton icon="layers" tip="Guias de área segura" active={guides} onClick={() => setGuides(!guides)} />
      </div>
    </div>
  );
}
