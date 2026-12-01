// Aparência: tema (escuro, OLED, claro), cor de destaque, escala da interface e redução de animações.
export interface Appearance { theme: 'dark' | 'oled' | 'light'; accent: string; uiScale: number; reduceMotion: boolean }

export function applyAppearance(a: Partial<Appearance> | undefined) {
  if (!a) return;
  const root = document.documentElement;
  root.dataset.theme = a.theme || 'dark';
  if (a.accent && /^#[0-9a-f]{6}$/i.test(a.accent)) {
    root.style.setProperty('--acc', a.accent);
    const n = parseInt(a.accent.slice(1), 16);
    root.style.setProperty('--accbg', `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},.16)`);
  }
  const scale = Math.max(75, Math.min(150, a.uiScale || 100)) / 100;
  (document.body.style as CSSStyleDeclaration & { zoom: string }).zoom = String(scale);
  root.classList.toggle('reduce-motion', !!a.reduceMotion);
}
