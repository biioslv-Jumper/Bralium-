// Estado simples compartilhado da interface (avisos e tema).
import { useEffect, useState } from 'react';
type Toast = { id: number; text: string; kind: 'info' | 'ok' | 'erro'; until: number };
let toasts: Toast[] = [];
const subs = new Set<() => void>();
let seq = 0;
export function toast(text: string, kind: Toast['kind'] = 'info', ms = 4500) {
  toasts = [...toasts.filter((t) => t.text !== text), { id: ++seq, text, kind, until: Date.now() + ms }].slice(-4);
  subs.forEach((f) => f());
  setTimeout(() => { toasts = toasts.filter((t) => t.until > Date.now()); subs.forEach((f) => f()); }, ms + 50);
}
export function useToasts() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set((x) => x + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return toasts;
}
export function initTheme() {
  let t = 'auto';
  try { t = localStorage.getItem('rafa-meet-theme') || 'auto'; } catch { /* */ }
  applyTheme(t as 'auto' | 'dark' | 'light');
}
export function applyTheme(t: 'auto' | 'dark' | 'light') {
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  try { localStorage.setItem('rafa-meet-theme', t); } catch { /* */ }
}
export function initials(name: string) { return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?'; }
export function hue(s: string) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
