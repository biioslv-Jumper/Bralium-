// Último resultado da prévia: posições/tamanhos dos clipes desenhados (usado por alinhamento, W/H e handles).
import type { DrawnItem } from './render';

let items: DrawnItem[] = [];
export function setDrawn(list: DrawnItem[]) { items = list; }
export function getDrawn(id: string | null | undefined) { return id ? items.find((i) => i.clipId === id) || null : null; }
export function allDrawn() { return items; }
