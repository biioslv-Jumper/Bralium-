// Fase 7.2 — base para rigging 2D: ossos com hierarquia, cinemática direta (FK) e inversa de 2 ossos (IK).
// Ainda não há desenho de personagens recortados por osso; esta é a matemática que o renderizador usará.
export interface Bone { id: string; parent: string | null; x: number; y: number; rotation: number; length: number }
export interface WorldBone { id: string; x: number; y: number; angle: number; tipX: number; tipY: number }

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** FK: posições/ângulos no mundo a partir das rotações locais (graus). */
export function solveFK(bones: Bone[]): Map<string, WorldBone> {
  const out = new Map<string, WorldBone>();
  const byId = new Map(bones.map((b) => [b.id, b]));
  const visit = (b: Bone): WorldBone => {
    const done = out.get(b.id);
    if (done) return done;
    let x = b.x, y = b.y, angle = b.rotation;
    if (b.parent) {
      const p = visit(byId.get(b.parent)!);
      const a = rad(p.angle);
      x = p.tipX + Math.cos(a) * b.x - Math.sin(a) * b.y;
      y = p.tipY + Math.sin(a) * b.x + Math.cos(a) * b.y;
      angle = p.angle + b.rotation;
    }
    const w = { id: b.id, x, y, angle, tipX: x + Math.cos(rad(angle)) * b.length, tipY: y + Math.sin(rad(angle)) * b.length };
    out.set(b.id, w);
    return w;
  };
  bones.forEach(visit);
  return out;
}

/**
 * IK analítica de 2 ossos (ex.: coxa + canela). Retorna as rotações (graus) para a ponta alcançar o alvo.
 * `bendPositive` escolhe para que lado o "joelho" dobra.
 */
export function solveTwoBoneIK(rootX: number, rootY: number, l1: number, l2: number, tx: number, ty: number, bendPositive = true) {
  const dx = tx - rootX, dy = ty - rootY;
  const d = Math.min(l1 + l2 - 1e-6, Math.max(Math.abs(l1 - l2) + 1e-6, Math.hypot(dx, dy)));
  const cos2 = (d * d - l1 * l1 - l2 * l2) / (2 * l1 * l2);
  const a2 = Math.acos(Math.max(-1, Math.min(1, cos2))) * (bendPositive ? 1 : -1);
  const a1 = Math.atan2(dy, dx) - Math.atan2(l2 * Math.sin(a2), l1 + l2 * Math.cos(a2));
  return { upper: deg(a1), lower: deg(a2), reachable: Math.hypot(dx, dy) <= l1 + l2 };
}
