import React, { useEffect, useRef, useState } from 'react';
import { endMerge } from '../store/store';
import { Icon } from './icons';

export function IconButton({ icon, tip, onClick, active, disabled, danger, size = 16, label, className, testId }: {
  icon: string; tip: string; onClick?: (e: React.MouseEvent) => void; active?: boolean; disabled?: boolean; danger?: boolean; size?: number; label?: string; className?: string; testId?: string;
}) {
  return (
    <button
      type="button"
      className={`ibtn ${active ? 'on' : ''} ${danger ? 'danger' : ''} ${label ? 'withlabel' : ''} ${className || ''}`}
      data-tip={tip}
      aria-label={tip}
      data-testid={testId}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon name={icon} size={size} />
      {label && <span>{label}</span>}
    </button>
  );
}

/** Campo numérico: digite, use as setas, ou arraste o rótulo para ajustar (como em softwares de motion). */
export function NumberField({ label, value, onChange, step = 1, min, max, unit, precision = 0, testId, width }: {
  label?: string; value: number; onChange: (v: number, mergeKey: string) => void; step?: number; min?: number; max?: number; unit?: string; precision?: number; testId?: string; width?: number;
}) {
  const [text, setText] = useState(fmt(value));
  const [editing, setEditing] = useState(false);
  const keyRef = useRef('');
  useEffect(() => { if (!editing) setText(fmt(value)); }, [value, editing]);

  function fmt(v: number) { return Number.isFinite(v) ? (precision ? v.toFixed(precision) : String(Math.round(v))) : '0'; }
  function clamp(v: number) {
    if (min !== undefined) v = Math.max(min, v);
    if (max !== undefined) v = Math.min(max, v);
    return precision ? Number(v.toFixed(precision)) : Math.round(v);
  }
  function commitText() {
    const v = parseFloat(text.replace(',', '.'));
    if (Number.isFinite(v) && clamp(v) !== value) onChange(clamp(v), 'type-' + Math.random());
    setEditing(false);
  }
  function onScrub(e: React.PointerEvent) {
    e.preventDefault();
    const x0 = e.clientX;
    const v0 = value;
    keyRef.current = 'scrub-' + Math.random();
    const move = (ev: PointerEvent) => {
      const mult = ev.shiftKey ? 10 : ev.altKey ? 0.1 : 1;
      onChange(clamp(v0 + (ev.clientX - x0) * step * mult), keyRef.current);
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); endMerge(); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }
  return (
    <label className="numfield" style={width ? { width } : undefined}>
      {label && <span className="scrub" onPointerDown={onScrub} data-tip="Arraste para ajustar (Shift = rápido, Alt = fino)">{label}</span>}
      <input
        data-testid={testId}
        value={text}
        onFocus={(e) => { setEditing(true); e.target.select(); }}
        onChange={(e) => setText(e.target.value)}
        onBlur={commitText}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { commitText(); (e.target as HTMLInputElement).blur(); }
          if (e.key === 'Escape') { setEditing(false); setText(fmt(value)); (e.target as HTMLInputElement).blur(); }
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const nv = clamp(value + (e.key === 'ArrowUp' ? 1 : -1) * step * (e.shiftKey ? 10 : 1));
            onChange(nv, 'arrow-' + label);
            setText(fmt(nv));
          }
        }}
      />
      {unit && <span className="unit">{unit}</span>}
    </label>
  );
}

export function ColorField({ value, onChange, testId }: { value: string; onChange: (v: string, key: string) => void; testId?: string }) {
  const key = useRef('color-' + Math.random());
  const hex = /^#[0-9a-f]{6}$/i.test(value) ? value : '#000000';
  return (
    <span className="colorfield">
      <input type="color" data-testid={testId} value={hex} onChange={(e) => onChange(e.target.value, key.current)} onBlur={() => { key.current = 'color-' + Math.random(); endMerge(); }} />
      <span className="hex">{hex.toUpperCase()}</span>
    </span>
  );
}

export function Select<T extends string | number>({ value, options, onChange, testId }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; testId?: string }) {
  return (
    <select className="select" data-testid={testId} value={String(value)} onChange={(e) => {
      const o = options.find((x) => String(x.value) === e.target.value);
      if (o) onChange(o.value);
    }}>
      {options.map((o) => <option key={String(o.value)} value={String(o.value)}>{o.label}</option>)}
    </select>
  );
}

export function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="row"><span className="rowlabel">{label}</span><div className="rowbody">{children}</div></div>;
}

export function Section({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="section">
      <header><h4>{title}</h4>{right}</header>
      <div className="sectionbody">{children}</div>
    </section>
  );
}

export function formatTime(t: number, fps: number) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const f = Math.floor(Math.round((t - Math.floor(t)) * fps * 1000) / 1000) % fps;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
}

export function formatBytes(n: number) {
  if (n < 1024) return n + ' B';
  if (n < 1048576) return (n / 1024).toFixed(0) + ' KB';
  return (n / 1048576).toFixed(1) + ' MB';
}
