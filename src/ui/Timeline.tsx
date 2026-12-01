import React, { useEffect, useRef, useState } from 'react';
import { allKeyTimes, findClip, moveClip, round3, sceneStarts, setSceneDuration, totalDuration, trimClip } from '../model/project';
import type { Clip, Project } from '../model/types';
import { addTrack, deleteSelection, duplicateSelection, seek, select, splitAtPlayhead, stop } from '../store/actions';
import { commit, endMerge, getState, setState, toast, useStore } from '../store/store';
import { IconButton } from './controls';
import { Icon } from './icons';

const HEADER_W = 168;
const STEPS = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60];

function snapTargets(p: Project, excludeId: string, time: number): number[] {
  const out = [time, ...sceneStarts(p), totalDuration(p)];
  const starts = sceneStarts(p);
  p.scenes.forEach((s, i) => s.clips.forEach((c) => {
    if (c.id !== excludeId) out.push(starts[i] + c.start, starts[i] + c.start + c.duration);
  }));
  return out;
}

function snap(v: number, targets: number[], pxPerSec: number) {
  let best = v, bestD = 8 / pxPerSec;
  for (const t of targets) { const d = Math.abs(t - v); if (d < bestD) { best = t; bestD = d; } }
  return best;
}

export function Timeline() {
  const project = useStore((s) => s.project);
  const time = useStore((s) => s.time);
  const zoom = useStore((s) => s.zoom);
  const selection = useStore((s) => s.selection);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [snapOn, setSnapOn] = useState(true);
  const total = totalDuration(project);
  const starts = sceneStarts(project);
  const contentW = Math.max(total * zoom + 240, 400);
  const fps = project.settings.fps;

  const step = STEPS.find((s) => s * zoom >= 70) || 60;
  const ticks: number[] = [];
  for (let t = 0; t <= total + step * 3; t += step) ticks.push(round3(t));

  // Ctrl + roda do mouse = zoom.
  useEffect(() => {
    const el = scrollRef.current!;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const z = getState().zoom;
      setState({ zoom: Math.min(400, Math.max(10, z * (e.deltaY < 0 ? 1.15 : 1 / 1.15))) });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Mantém o cursor visível durante a reprodução.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !getState().playing) return;
    const x = time * zoom + HEADER_W;
    if (x > el.scrollLeft + el.clientWidth - 40) el.scrollLeft = x - HEADER_W - 40;
  }, [time, zoom]);

  function xToTime(clientX: number) {
    const el = scrollRef.current!;
    const r = el.getBoundingClientRect();
    return Math.max(0, (clientX - r.left - HEADER_W + el.scrollLeft) / zoom);
  }

  function onRulerDown(e: React.PointerEvent) {
    stop();
    seek(xToTime(e.clientX));
    const move = (ev: PointerEvent) => seek(xToTime(ev.clientX));
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  function onClipDown(e: React.PointerEvent, clip: Clip, sceneStart: number, mode: 'move' | 'start' | 'end') {
    e.stopPropagation();
    if (e.button !== 0) return;
    stop();
    select({ clipId: clip.id });
    const track = project.tracks.find((t) => t.id === clip.trackId);
    if (track?.locked) { toast('Faixa bloqueada.'); return; }
    const x0 = e.clientX;
    const g0 = sceneStart + clip.start;
    const key = 'tl-' + mode + clip.id + Math.random();
    let moved = false;
    const targets = snapTargets(project, clip.id, getState().time);
    const move = (ev: PointerEvent) => {
      const dt = (ev.clientX - x0) / zoom;
      if (!moved && Math.abs(ev.clientX - x0) < 3) return;
      moved = true;
      if (mode === 'move') {
        let ns = Math.max(0, g0 + dt);
        if (snapOn) {
          const a = snap(ns, targets, zoom);
          const b = snap(ns + clip.duration, targets, zoom) - clip.duration;
          ns = Math.abs(a - ns) <= Math.abs(b - ns) ? a : b;
        }
        const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-track]') as HTMLElement | null;
        const trackId = el?.dataset.track;
        commit('Mover clipe', (p) => moveClip(p, clip.id, round3(ns), trackId), { merge: key });
      } else {
        let t = mode === 'end' ? g0 + clip.duration + dt : g0 + dt;
        if (snapOn) t = snap(t, targets, zoom);
        commit('Ajustar duração', (p) => trimClip(p, clip.id, mode, t), { merge: key });
      }
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); endMerge(); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  function onSceneEdgeDown(e: React.PointerEvent, sceneId: string, startT: number) {
    e.stopPropagation();
    const key = 'scene-dur' + Math.random();
    const move = (ev: PointerEvent) => {
      const d = Math.round((xToTime(ev.clientX) - startT) * fps) / fps;
      commit('Duração da cena', (p) => { const s = p.scenes.find((x) => x.id === sceneId); if (s) setSceneDuration(s, d); }, { merge: key });
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); endMerge(); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  const sel = findClip(project, selection.clipId);

  return (
    <div className="timeline">
      <div className="tl-toolbar">
        <span className="tl-title">Timeline</span>
        <IconButton icon="image" label="Faixa" tip="Nova faixa de imagem" onClick={() => addTrack('image')} />
        <IconButton icon="text" label="Faixa" tip="Nova faixa de texto" onClick={() => addTrack('text')} />
        <span className="sep" />
        <IconButton icon="scissors" tip="Cortar no cursor (Ctrl+B)" onClick={splitAtPlayhead} disabled={!sel} testId="btn-split" />
        <IconButton icon="copy" tip="Duplicar (Ctrl+D)" onClick={duplicateSelection} disabled={!sel} />
        <IconButton icon="trash" tip="Excluir (Delete)" onClick={deleteSelection} disabled={!sel} />
        <IconButton icon="magnet" tip="Ímã (alinha às bordas e ao cursor)" active={snapOn} onClick={() => setSnapOn(!snapOn)} />
        <span className="grow" />
        <IconButton icon="zoomOut" tip="Diminuir zoom (Ctrl + roda)" onClick={() => setState({ zoom: Math.max(10, zoom / 1.3) })} />
        <input className="zoomslider" type="range" min={10} max={400} value={zoom} onChange={(e) => setState({ zoom: Number(e.target.value) })} aria-label="Zoom da timeline" />
        <IconButton icon="zoomIn" tip="Aumentar zoom (Ctrl + roda)" onClick={() => setState({ zoom: Math.min(400, zoom * 1.3) })} />
      </div>
      <div className="tl-scroll" ref={scrollRef} data-testid="timeline">
        <div className="tl-inner" style={{ width: contentW + HEADER_W }}>
          <div className="tl-row tl-ruler">
            <div className="tl-head sticky">Tempo</div>
            <div className="tl-lane" onPointerDown={onRulerDown} data-testid="ruler">
              {ticks.map((t) => (
                <div key={t} className="tick" style={{ left: t * zoom }}><span>{t >= 60 ? `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}` : `${t}s`}</span></div>
              ))}
            </div>
          </div>
          <div className="tl-row tl-scenes">
            <div className="tl-head sticky"><Icon name="scenes" size={14} /> Cenas</div>
            <div className="tl-lane">
              {project.scenes.map((s, i) => (
                <div
                  key={s.id}
                  className={`scene-block ${selection.sceneId === s.id ? 'sel' : ''}`}
                  style={{ left: starts[i] * zoom, width: s.duration * zoom }}
                  onPointerDown={(e) => { e.stopPropagation(); stop(); select({ sceneId: s.id, clipId: null }); seek(starts[i]); }}
                >
                  <span>{i + 1}. {s.name}</span><em>{s.duration.toFixed(1)}s</em>
                  <div className="edge right" onPointerDown={(e) => onSceneEdgeDown(e, s.id, starts[i])} data-tip="Arraste para mudar a duração da cena" />
                </div>
              ))}
            </div>
          </div>
          {project.tracks.map((tr, ti) => (
            <div className={`tl-row track ${tr.hidden ? 'hidden' : ''}`} key={tr.id}>
              <TrackHeader trackId={tr.id} index={ti} />
              <div
                className="tl-lane"
                data-track={tr.id}
                data-testid={'track-' + tr.kind}
                onPointerDown={(e) => { stop(); select({ clipId: null }); seek(xToTime(e.clientX)); }}
              >
                {project.scenes.map((s, si) => s.clips.filter((c) => c.trackId === tr.id).map((c) => {
                  const keys = allKeyTimes(c);
                  return (
                    <div
                      key={c.id}
                      className={`clip ${c.type} ${selection.clipId === c.id ? 'sel' : ''}`}
                      style={{ left: (starts[si] + c.start) * zoom, width: Math.max(6, c.duration * zoom) }}
                      onPointerDown={(e) => onClipDown(e, c, starts[si], 'move')}
                      data-testid="clip"
                      data-clip={c.id}
                      title={`${c.name} — ${c.duration.toFixed(2)}s`}
                    >
                      <div className="edge left" onPointerDown={(e) => onClipDown(e, c, starts[si], 'start')} />
                      <span className="clipname"><Icon name={c.type === 'text' ? 'text' : 'image'} size={12} />{c.type === 'text' ? c.text.split('\n')[0] : c.name}</span>
                      {keys.map((k) => (
                        <span
                          key={k}
                          className="kf"
                          style={{ left: k * zoom - 5 }}
                          data-testid="kf-diamond"
                          title={`Keyframe em ${k.toFixed(2)}s`}
                          onPointerDown={(e) => { e.stopPropagation(); stop(); select({ clipId: c.id }); seek(starts[si] + c.start + k); }}
                        />
                      ))}
                      <div className="edge right" onPointerDown={(e) => onClipDown(e, c, starts[si], 'end')} />
                    </div>
                  );
                }))}
              </div>
            </div>
          ))}
          <div className="playhead" style={{ left: HEADER_W + time * zoom }} />
        </div>
      </div>
    </div>
  );
}

function TrackHeader({ trackId, index }: { trackId: string; index: number }) {
  const project = useStore((s) => s.project);
  const tr = project.tracks.find((t) => t.id === trackId)!;
  const [editing, setEditing] = useState(false);
  const count = project.scenes.reduce((n, s) => n + s.clips.filter((c) => c.trackId === trackId).length, 0);
  const upd = (label: string, fn: (t: typeof tr) => void) => commit(label, (p) => fn(p.tracks.find((t) => t.id === trackId)!));
  return (
    <div className="tl-head sticky trackhead">
      <Icon name={tr.kind === 'text' ? 'text' : 'image'} size={13} />
      {editing
        ? <input autoFocus defaultValue={tr.name} onBlur={(e) => { upd('Renomear faixa', (t) => { t.name = e.target.value || t.name; }); setEditing(false); }} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
        : <span className="tname" onDoubleClick={() => setEditing(true)} title="Clique duplo para renomear">{tr.name}</span>}
      <div className="tbtns">
        <button className="mini" data-tip="Subir camada" disabled={index === 0} onClick={() => commit('Ordem das faixas', (p) => { const [t] = p.tracks.splice(index, 1); p.tracks.splice(index - 1, 0, t); })}><Icon name="up" size={12} /></button>
        <button className="mini" data-tip="Descer camada" disabled={index === project.tracks.length - 1} onClick={() => commit('Ordem das faixas', (p) => { const [t] = p.tracks.splice(index, 1); p.tracks.splice(index + 1, 0, t); })}><Icon name="down" size={12} /></button>
        <button className="mini" data-tip={tr.hidden ? 'Mostrar' : 'Ocultar'} onClick={() => upd('Visibilidade', (t) => { t.hidden = !t.hidden; })}><Icon name={tr.hidden ? 'eyeOff' : 'eye'} size={12} /></button>
        <button className="mini" data-tip={tr.locked ? 'Desbloquear' : 'Bloquear'} onClick={() => upd('Bloqueio', (t) => { t.locked = !t.locked; })}><Icon name={tr.locked ? 'lock' : 'unlock'} size={12} /></button>
        <button className="mini" data-tip={count ? 'Esvazie a faixa para excluí-la' : 'Excluir faixa'} disabled={count > 0} onClick={() => commit('Excluir faixa', (p) => { p.tracks = p.tracks.filter((t) => t.id !== trackId); })}><Icon name="trash" size={12} /></button>
      </div>
    </div>
  );
}
