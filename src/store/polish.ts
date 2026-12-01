// Ações da Fase 10/11: marcadores, arrastar assets para a timeline/prévia, notificações,
// confirmação de operações externas da IA e "voltar até aqui".
import { round3, sceneAt, sceneStarts } from '../model/project';
import { uid } from '../model/defaults';
import { addImageToTimeline, select, seek } from './actions';
import { addMediaToTimeline } from './media';
import { commit, getState, setState, undoTo } from './store';

export function addMarker(label?: string) {
  const s = getState();
  const t = round3(s.time);
  if (s.project.markers.some((m) => Math.abs(m.t - t) < 0.5 / s.project.settings.fps)) return;
  commit('Marcador', (p) => { p.markers.push({ id: uid('mk_'), t, label: label || `M${p.markers.length + 1}`, color: '#ff4fd8' }); p.markers.sort((a, b) => a.t - b.t); });
}

export function removeMarker(id: string) { commit('Remover marcador', (p) => { p.markers = p.markers.filter((m) => m.id !== id); }); }
export function renameMarker(id: string, label: string) { commit('Renomear marcador', (p) => { const m = p.markers.find((x) => x.id === id); if (m) m.label = label; }, { merge: 'mk' + id }); }

/** Solta um asset arrastado do painel: na timeline (tempo/faixa do ponto) ou na prévia (cursor). */
export function dropAsset(assetId: string, at?: { time?: number; trackId?: string }) {
  const s = getState();
  const a = s.project.assets.find((x) => x.id === assetId);
  if (!a) return null;
  if (at?.time != null) seek(at.time);
  if (a.kind === 'image') {
    addImageToTimeline(a.id);
    const id = getState().selection.clipId;
    const tr = at?.trackId ? getState().project.tracks.find((t) => t.id === at.trackId) : null;
    if (id && tr && tr.kind === 'image') commit('Mover para faixa', (p) => { const c = p.scenes.flatMap((x) => x.clips).find((x) => x.id === id); if (c) c.trackId = tr.id; }, { merge: 'drop' + id });
    return id;
  }
  const tr = at?.trackId ? s.project.tracks.find((t) => t.id === at.trackId) : null;
  return addMediaToTimeline(a.id, tr?.kind === 'audio' && tr.role ? tr.role : 'music');
}

export function markNotificationsRead() { setState({ notifications: getState().notifications.map((n) => ({ ...n, read: true })) }); }
export function clearNotifications() { setState({ notifications: [] }); }

/** Volta o projeto ao estado anterior a uma ação (desfaz ela e tudo que veio depois). */
export function revertTo(depthBefore: number) {
  const later = getState().historyDepth - depthBefore;
  if (later <= 0) return 0;
  return undoTo(depthBefore);
}

/** Pede confirmação antes de uma operação externa (ex.: a IA exportar um arquivo). */
export function confirmExternal(title: string, message: string, onConfirm: () => void) {
  if (getState().settings?.general?.confirmExternal === false) { onConfirm(); return; }
  setState({ modal: { kind: 'confirm', title, message, confirmLabel: 'Confirmar', onConfirm } });
}

export function jumpToMarker(dir: 1 | -1) {
  const s = getState();
  const ms = s.project.markers.map((m) => m.t);
  const t = dir > 0 ? ms.find((x) => x > s.time + 1e-3) : [...ms].reverse().find((x) => x < s.time - 1e-3);
  if (t != null) seek(t);
}

export { sceneAt, sceneStarts, select };
