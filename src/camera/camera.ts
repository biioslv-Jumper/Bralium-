// Câmera virtual: posição, zoom, rotação e tremor por cena, animáveis por keyframes.
import { addKeyframe, valueAt } from '../animation/props';
import { cameraOf } from '../model/project';
import type { Easing, Project, Scene } from '../model/types';

export interface CameraState { x: number; y: number; zoom: number; rotation: number; shakeX: number; shakeY: number; shakeRot: number }

/** Ruído suave e determinístico (mesmo resultado na prévia e na exportação). */
export function smoothNoise(t: number, seed: number) {
  return (Math.sin(t * 1.0 + seed) * 0.5 + Math.sin(t * 2.3 + seed * 1.7) * 0.3 + Math.sin(t * 5.1 + seed * 0.3) * 0.2);
}

export function resolveCamera(scene: Scene, lt: number): CameraState {
  const cam = cameraOf(scene);
  const shake = valueAt(cam, 'shake', lt);
  const f = scene.camera.shakeSpeed || 10;
  return {
    x: valueAt(cam, 'x', lt),
    y: valueAt(cam, 'y', lt),
    zoom: Math.max(0.05, valueAt(cam, 'zoom', lt) / 100),
    rotation: valueAt(cam, 'rotation', lt),
    shakeX: shake ? smoothNoise(lt * f, 1.3) * shake : 0,
    shakeY: shake ? smoothNoise(lt * f, 7.9) * shake : 0,
    shakeRot: shake ? smoothNoise(lt * f, 4.2) * shake * 0.02 : 0,
  };
}

/** Aplica a câmera ao contexto: o mundo é visto pela câmera (zoom/rotação em torno do centro do quadro). */
export function applyCamera(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, cam: CameraState, W: number, H: number) {
  ctx.translate(W / 2, H / 2);
  ctx.rotate((-(cam.rotation + cam.shakeRot) * Math.PI) / 180);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-W / 2 - cam.x - cam.shakeX, -H / 2 - cam.y - cam.shakeY);
}

export type CameraPresetId = 'pan' | 'zoomIn' | 'zoomOut' | 'dolly' | 'shake' | 'rotate' | 'cinematic' | 'reveal' | 'closeUp';

export const CAMERA_PRESETS: { id: CameraPresetId; label: string; hint: string }[] = [
  { id: 'pan', label: 'Pan', hint: 'Desliza da esquerda para a direita' },
  { id: 'zoomIn', label: 'Zoom In', hint: 'Aproxima suavemente' },
  { id: 'zoomOut', label: 'Zoom Out', hint: 'Afasta suavemente' },
  { id: 'dolly', label: 'Dolly', hint: 'Avança com leve subida' },
  { id: 'shake', label: 'Shake', hint: 'Tremor constante (impacto, terremoto)' },
  { id: 'rotate', label: 'Rotate', hint: 'Gira levemente com zoom' },
  { id: 'cinematic', label: 'Cinematic', hint: 'Movimento lento, deriva e zoom' },
  { id: 'reveal', label: 'Revelar', hint: 'Começa bem perto do foco e se afasta' },
  { id: 'closeUp', label: 'Close', hint: 'Fica bem perto do foco (ex.: um olho), aproximando devagar' },
];

/**
 * Gera keyframes de câmera para a cena. `focus` (opcional) é um ponto do quadro para onde a câmera olha
 * no início (ex.: o olho do dragão) — usado por Zoom In/Out e Revelar.
 */
export function applyCameraPreset(p: Project, scene: Scene, preset: CameraPresetId, focus?: { x: number; y: number }, intensity = 1) {
  const cam = cameraOf(scene);
  const D = scene.duration;
  const W = p.settings.width;
  scene.camera.keyframes = {};
  // Os keyframes são recriados; o objeto-ponte precisa apontar para o mapa novo.
  cam.keyframes = scene.camera.keyframes;
  Object.assign(scene.camera.transform, { x: 0, y: 0, zoom: 100, rotation: 0, shake: 0 });
  const k = (path: string, t: number, v: number, e: Easing = 'easeInOut') => addKeyframe(cam, path, t, v, e);
  const fx = focus?.x ?? 0, fy = focus?.y ?? 0;
  switch (preset) {
    case 'pan':
      k('x', 0, -W * 0.18 * intensity); k('x', D, W * 0.18 * intensity);
      scene.camera.transform.zoom = 100 + 25 * intensity;
      break;
    case 'zoomIn':
      k('zoom', 0, 100); k('zoom', D, 100 + 35 * intensity);
      if (focus) { k('x', 0, 0); k('x', D, fx); k('y', 0, 0); k('y', D, fy); }
      break;
    case 'zoomOut':
      k('zoom', 0, 100 + 45 * intensity); k('zoom', D, 100);
      if (focus) { k('x', 0, fx); k('x', D, 0); k('y', 0, fy); k('y', D, 0); }
      break;
    case 'dolly':
      k('zoom', 0, 100, 'cubic'); k('zoom', D, 100 + 22 * intensity, 'cubic');
      k('y', 0, 40 * intensity); k('y', D, -40 * intensity);
      break;
    case 'shake':
      scene.camera.transform.shake = 18 * intensity;
      scene.camera.transform.zoom = 106;
      scene.camera.shakeSpeed = 14;
      break;
    case 'rotate':
      k('rotation', 0, -4 * intensity); k('rotation', D, 4 * intensity);
      scene.camera.transform.zoom = 112;
      break;
    case 'cinematic':
      k('zoom', 0, 106, 'easeInOut'); k('zoom', D, 106 + 14 * intensity, 'easeInOut');
      k('x', 0, -30 * intensity); k('x', D, 30 * intensity);
      k('rotation', 0, -0.8 * intensity); k('rotation', D, 0.8 * intensity);
      scene.camera.transform.shake = 2;
      scene.camera.shakeSpeed = 1.5;
      break;
    case 'closeUp':
      k('zoom', 0, 100 + 380 * intensity, 'easeInOut'); k('zoom', D, 100 + 440 * intensity, 'easeInOut');
      scene.camera.transform.x = fx; scene.camera.transform.y = fy;
      break;
    case 'reveal':
      k('zoom', 0, 100 + 400 * intensity, 'easeInOut'); k('zoom', D * 0.85, 100, 'easeInOut');
      k('x', 0, fx); k('x', D * 0.85, 0);
      k('y', 0, fy); k('y', D * 0.85, 0);
      break;
  }
}
