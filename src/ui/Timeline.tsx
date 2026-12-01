import React, { useEffect, useRef, useState } from 'react';
import { allKeyTimes, cameraOf, findClip, moveClip, round3, sceneStarts, setSceneDuration, totalDuration, trimClip } from '../model/project';
import { duplicateTrack, moveKeys, selectKey } from '../store/motion';
import { Waveform } from './Waveform';
import { dropAsset, removeMarker } from '../store/polish';
import type { Clip, Project } from '../model/types';
import { addTrack, deleteSelection, duplicateSelection, seek, select, splitAtPlayhead, stop } from '../store/actions';
import { commit, endMerge, getState, setState, toast, useStore } from '../store/store';
import { IconButton } from './controls';
import { Icon } from './icons';

const HEADER_DESKTOP = 168;
const HEADER_MOBILE = 92;
export function useCompact() {
  const q = '(max-width: 820px), (pointer: coarse) and (max-height: 520px)';
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => { const mq = window.matchMedia(q); const on = () => setM(mq.matches); mq.addEventListener('change', on); return () => mq.removeEventListener('change', on); }, []);
  return m;
}
const ICON: Record<string, string> = { text: 'text', particles: 'particles', image: 'image', video: 'video', audio: 'audio', subtitle: 'captions' };
const STEPS = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60];

function snapTargets(p: Project, excludeId: string, time: number): number[] {
  const out = [time, ...sceneStarts(p), totalDuration(p), ...p.markers.map((m) => m.t)];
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
  const compact = useCompact();
  const HEADER_W = compact ? HEADER_MOBILE : HEADER_DESKTOP;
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

  // Pinça com dois dedos = zoom (celular/tablet).
  useEffect(() => {
    const el = scrollRef.current!;
    let d0 = 0, z0 = 0;
    const dist = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    const start = (e: TouchEvent) => { if (e.touches.length === 2) { d0 = dist(e); z0 = getState().zoom; } };
    const move = (e: TouchEvent) => { if (e.touches.length === 2 && d0) { e.preventDefault(); setState({ zoom: Math.min(400, Math.max(10, z0 * (dist(e) / d0))) }); } };
    const end = () => { d0 = 0; };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end);
    return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); };
  }, []);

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

  function onKeyDown(e: React.PointerEvent, owner: string, t: number) {
    e.stopPropagation();
    if (e.button !== 0) return;
    stop();
    selectKey(owner, t);
    const x0 = e.clientX;
    const key = 'kfmove' + Math.random();
    let cur = t;
    const move = (ev: PointerEvent) => {
      if (Math.abs(ev.clientX - x0) < 3) return;
      const to = Math.max(0, t + (ev.clientX - x0) / zoom);
      moveKeys(owner, cur, to, key);
      cur = Math.round(to * fps) / fps;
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
        <IconButton icon="particles" label="Faixa" tip="Nova faixa de partículas" onClick={() => addTrack('particles')} />
        <IconButton icon="video" label="Faixa" tip="Nova faixa de vídeo" onClick={() => addTrack('video')} />
        <IconButton icon="captions" label="Faixa" tip="Nova faixa de legendas" onClick={() => addTrack('subtitle')} />
        <IconButton icon="audio" label="Faixa" tip="Nova faixa de áudio" onClick={() => addTrack('audio')} />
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
            <div className="tl-head sticky" style={{ width: HEADER_W }}>Tempo</div>
            <div className="tl-lane" onPointerDown={onRulerDown} data-testid="ruler">
              {project.markers.map((m) => (
                <span key={m.id} className="marker" style={{ left: m.t * zoom }} data-testid="marker" title={`${m.label} — ${m.t.toFixed(2)}s (duplo clique remove)`}
                  onPointerDown={(e) => { e.stopPropagation(); stop(); seek(m.t); }} onDoubleClick={(e) => { e.stopPropagation(); removeMarker(m.id); }}>
                  <Icon name="marker" size={10} /><em>{m.label}</em>
                </span>
              ))}
              {ticks.map((t) => (
                <div key={t} className="tick" style={{ left: t * zoom }}><span>{t >= 60 ? `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}` : `${t}s`}</span></div>
              ))}
            </div>
          </div>
          <div className="tl-row tl-scenes">
            <div className="tl-head sticky" style={{ width: HEADER_W }}><Icon name="scenes" size={14} /> Cenas</div>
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
          <div className="tl-row tl-camera">
            <div className="tl-head sticky" style={{ width: HEADER_W }}><Icon name="camera" size={14} /> Câmera</div>
            <div className="tl-lane">
              {project.scenes.map((s, i) => {
                const cam = cameraOf(s);
                const keys = allKeyTimes(cam);
                const animated = keys.length > 0 || s.camera.transform.zoom !== 100 || s.camera.transform.shake > 0 || s.camera.transform.x !== 0 || s.camera.transform.y !== 0 || s.camera.transform.rotation !== 0;
                return (
                  <div key={s.id} className={`cam-block ${selection.cameraSceneId === s.id ? 'sel' : ''} ${animated ? 'active' : ''}`}
                    style={{ left: starts[i] * zoom, width: s.duration * zoom }} data-testid="cam-block"
                    onPointerDown={(e) => { e.stopPropagation(); stop(); select({ cameraSceneId: s.id }); if (time < starts[i] || time > starts[i] + s.duration) seek(starts[i]); }}>
                    <span className="clipname">{animated ? 'Câmera animada' : 'Câmera fixa'}</span>
                    {keys.map((k) => (
                      <span key={k} className={`kf ${selection.key?.owner === 'cam:' + s.id && Math.abs(selection.key.t - k) < 0.5 / fps ? 'sel' : ''}`} style={{ left: k * zoom - 5 }} data-testid="cam-kf"
                        onPointerDown={(e) => onKeyDown(e, 'cam:' + s.id, k)} />
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
          {project.tracks.map((tr, ti) => (
            <div className={`tl-row track ${tr.hidden || tr.muted ? 'hidden' : ''} ${tr.kind === 'audio' ? 'audiorow' : ''}`} key={tr.id}>
              <TrackHeader trackId={tr.id} index={ti} width={HEADER_W} />
              <div
                className="tl-lane"
                data-track={tr.id}
                data-testid={'track-' + tr.kind}
                onPointerDown={(e) => { stop(); select({ clipId: null }); seek(xToTime(e.clientX)); }}
                onDragOver={(e) => { if (e.dataTransfer.types.includes('application/x-rafa-asset')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }}
                onDrop={(e) => { const id = e.dataTransfer.getData('application/x-rafa-asset'); if (!id) return; e.preventDefault(); e.stopPropagation(); dropAsset(id, { time: xToTime(e.clientX), trackId: tr.id }); }}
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
                      {c.type === 'audio' && <Waveform clip={c} width={Math.max(6, c.duration * zoom)} />}
                      <span className="clipname"><Icon name={ICON[c.type]} size={12} />{c.type === 'text' || c.type === 'subtitle' ? c.text.split('\n')[0] : c.name}{c.effects?.length ? <em className="fxbadge">fx</em> : null}{(c.type === 'audio' || c.type === 'video') && c.muted ? <em className="fxbadge">mudo</em> : null}{c.type === 'video' && c.speed !== 1 ? <em className="fxbadge">{c.speed}×</em> : null}</span>
                      {keys.map((k) => (
                        <span
                          key={k}
                          className={`kf ${selection.key?.owner === 'clip:' + c.id && Math.abs(selection.key.t - k) < 0.5 / fps ? 'sel' : ''}`}
                          style={{ left: k * zoom - 5 }}
                          data-testid="kf-diamond"
                          title={`Keyframe em ${k.toFixed(2)}s — arraste para mover`}
                          onPointerDown={(e) => onKeyDown(e, 'clip:' + c.id, k)}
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

function TrackHeader({ trackId, index, width }: { trackId: string; index: number; width: number }) {
  const project = useStore((s) => s.project);
  const tr = project.tracks.find((t) => t.id === trackId)!;
  const [editing, setEditing] = useState(false);
  const count = project.scenes.reduce((n, s) => n + s.clips.filter((c) => c.trackId === trackId).length, 0);
  const upd = (label: string, fn: (t: typeof tr) => void) => commit(label, (p) => fn(p.tracks.find((t) => t.id === trackId)!));
  const selected = useStore((s) => s.selection.trackId === trackId);
  return (
    <div style={{ width }} className={`tl-head sticky trackhead ${selected ? 'sel' : ''}`} onPointerDown={(e) => { if ((e.target as HTMLElement).closest('button,input')) return; select({ trackId }); }} data-testid={'trackhead-' + tr.kind}>
      <Icon name={ICON[tr.kind]} size={13} />
      {editing
        ? <input autoFocus defaultValue={tr.name} onBlur={(e) => { upd('Renomear faixa', (t) => { t.name = e.target.value || t.name; }); setEditing(false); }} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
        : <span className="tname" onDoubleClick={() => setEditing(true)} title="Clique duplo para renomear">{tr.name}</span>}
      <div className="tbtns">
        <button className="mini" data-tip="Subir camada" disabled={index === 0} onClick={() => commit('Ordem das faixas', (p) => { const [t] = p.tracks.splice(index, 1); p.tracks.splice(index - 1, 0, t); })}><Icon name="up" size={12} /></button>
        <button className="mini" data-tip="Descer camada" disabled={index === project.tracks.length - 1} onClick={() => commit('Ordem das faixas', (p) => { const [t] = p.tracks.splice(index, 1); p.tracks.splice(index + 1, 0, t); })}><Icon name="down" size={12} /></button>
        {tr.kind === 'audio'
          ? <button className="mini" data-tip={tr.muted ? 'Ativar som' : 'Silenciar faixa'} onClick={() => upd('Silenciar faixa', (t) => { t.muted = !t.muted; })} data-testid="track-mute"><Icon name={tr.muted ? 'mute' : 'audio'} size={12} /></button>
          : <button className="mini" data-tip={tr.hidden ? 'Mostrar' : 'Ocultar'} onClick={() => upd('Visibilidade', (t) => { t.hidden = !t.hidden; })}><Icon name={tr.hidden ? 'eyeOff' : 'eye'} size={12} /></button>}
        <button className="mini" data-tip={tr.locked ? 'Desbloquear' : 'Bloquear'} onClick={() => upd('Bloqueio', (t) => { t.locked = !t.locked; })}><Icon name={tr.locked ? 'lock' : 'unlock'} size={12} /></button>
        <button className="mini" data-tip="Duplicar camada" onClick={() => duplicateTrack(trackId)}><Icon name="copy" size={12} /></button>
        <button className="mini" data-tip={count ? 'Esvazie a faixa para excluí-la' : 'Excluir faixa'} disabled={count > 0} onClick={() => commit('Excluir faixa', (p) => { p.tracks = p.tracks.filter((t) => t.id !== trackId); })}><Icon name="trash" size={12} /></button>
      </div>
    </div>
  );
}
