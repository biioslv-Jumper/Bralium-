import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { makeGetter, onAssetLoaded } from '../engine/assets';
import { DrawnItem, hitTest, renderFrame } from '../engine/render';
import { findClip, setPropAt, totalDuration, totalFrames, valueAt } from '../model/project';
import { seek, select, stepFrames, stop, togglePlay } from '../store/actions';
import { commit, endMerge, getState, useStore } from '../store/store';
import { formatTime, IconButton } from './controls';

export function Preview() {
  const project = useStore((s) => s.project);
  const time = useStore((s) => s.time);
  const playing = useStore((s) => s.playing);
  const assetsDir = useStore((s) => s.assetsDir);
  const selectedId = useStore((s) => s.selection.clipId);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawnRef = useRef<DrawnItem[]>([]);
  const [box, setBox] = useState({ w: 300, h: 500 });
  const [tick, setTick] = useState(0);
  const [guides, setGuides] = useState(true);
  const { width: W, height: H, fps } = project.settings;

  useEffect(() => onAssetLoaded(() => setTick((t) => t + 1)), []);

  useLayoutEffect(() => {
    const el = wrapRef.current!;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      const scale = Math.min((r.width - 32) / W, (r.height - 32) / H);
      setBox({ w: Math.max(40, Math.floor(W * scale)), h: Math.max(40, Math.floor(H * scale)) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [W, H]);

  // Renderiza em resolução reduzida (tamanho da tela), o que mantém a prévia fluida.
  useEffect(() => {
    const cv = canvasRef.current!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.round(box.w * dpr), ph = Math.round(box.h * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    const ctx = cv.getContext('2d')!;
    const k = pw / W;
    drawnRef.current = renderFrame(ctx, project, time, { pixelScale: k, getImage: makeGetter(project.assets, assetsDir), placeholders: true });
    // Sobreposições de edição (não aparecem na exportação).
    ctx.save();
    ctx.setTransform(k, 0, 0, k, 0, 0);
    if (guides) {
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 2 / k;
      ctx.setLineDash([12 / k, 10 / k]);
      ctx.strokeRect(W * 0.05, H * 0.05, W * 0.9, H * 0.9);
      ctx.setLineDash([]);
    }
    const it = drawnRef.current.find((d) => d.clipId === selectedId);
    if (it && !playing) {
      ctx.translate(it.cx, it.cy);
      ctx.rotate((it.rotation * Math.PI) / 180);
      ctx.strokeStyle = '#7c5cff';
      ctx.lineWidth = 3 / k;
      ctx.strokeRect(-it.w / 2, -it.h / 2, it.w, it.h);
      ctx.fillStyle = '#7c5cff';
      const hs = 10 / k;
      for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ctx.fillRect((x * it.w) / 2 - hs / 2, (y * it.h) / 2 - hs / 2, hs, hs);
    }
    ctx.restore();
  }, [project, time, assetsDir, box, tick, selectedId, playing, guides, W]);

  function toProject(e: React.PointerEvent) {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }

  function onPointerDown(e: React.PointerEvent) {
    if (e.button !== 0) return;
    stop();
    const pt = toProject(e);
    const id = hitTest(drawnRef.current, pt.x, pt.y);
    select({ clipId: id });
    if (!id) return;
    const st = getState();
    const f = findClip(st.project, id);
    if (!f) return;
    const track = st.project.tracks.find((t) => t.id === f.clip.trackId);
    if (track?.locked) return;
    const lt = st.time - f.sceneStart - f.clip.start;
    const v0x = valueAt(f.clip, 'x', lt), v0y = valueAt(f.clip, 'y', lt);
    const key = 'drag-' + id + Math.random();
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const r = canvasRef.current!.getBoundingClientRect();
      let nx = v0x + ((ev.clientX - r.left) / r.width) * W - pt.x;
      let ny = v0y + ((ev.clientY - r.top) / r.height) * H - pt.y;
      // Ímã para o centro.
      if (Math.abs(nx) < W * 0.012) nx = 0;
      if (Math.abs(ny) < H * 0.008) ny = 0;
      commit('Mover', (p) => {
        const c = findClip(p, id)!.clip;
        setPropAt(c, 'x', lt, Math.round(nx), p.settings.fps);
        setPropAt(c, 'y', lt, Math.round(ny), p.settings.fps);
      }, { merge: key });
    };
    const up = () => { target.removeEventListener('pointermove', move); target.removeEventListener('pointerup', up); endMerge(); };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', up);
  }

  const total = totalDuration(project);
  const frame = Math.min(totalFrames(project), Math.round(time * fps));

  return (
    <div className="preview">
      <div className="stage" ref={wrapRef}>
        <canvas
          ref={canvasRef}
          data-testid="preview-canvas"
          style={{ width: box.w, height: box.h }}
          onPointerDown={onPointerDown}
        />
      </div>
      <div className="transport">
        <div className="tgroup">
          <IconButton icon="toStart" tip="Início (Home)" onClick={() => { stop(); seek(0); }} testId="btn-start" />
          <IconButton icon="left" tip="Quadro anterior (←)" onClick={() => stepFrames(-1)} />
          <IconButton icon={playing ? 'pause' : 'play'} tip="Play/Pause (Espaço)" onClick={togglePlay} className="playbtn" size={18} testId="btn-play" />
          <IconButton icon="right" tip="Próximo quadro (→)" onClick={() => stepFrames(1)} />
          <IconButton icon="toEnd" tip="Final (End)" onClick={() => { stop(); seek(total); }} testId="btn-end" />
        </div>
        <input
          className="scrubber"
          type="range"
          min={0}
          max={total}
          step={1 / fps}
          value={time}
          data-testid="time-slider"
          onChange={(e) => { stop(); seek(parseFloat(e.target.value)); }}
        />
        <div className="timecode" data-testid="timecode">
          <b>{formatTime(time, fps)}</b><span> / {formatTime(total, fps)}</span>
          <em data-testid="frame-counter">Quadro {frame} / {totalFrames(project)}</em>
        </div>
        <IconButton icon="layers" tip="Guias de área segura" active={guides} onClick={() => setGuides(!guides)} />
      </div>
    </div>
  );
}
