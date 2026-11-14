'use client';

import { ArrowDown, ArrowUp, ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { uploadImage, removeImages } from '@/lib/storage';
import { ALLOWED_IMAGE_TYPES } from '@/lib/constants';
import { useToast } from './Toast';

export interface GalleryItem {
  image_url: string;
  caption: string | null;
}

/** Galeria com múltiplos uploads, legenda e reordenação. Valor enviado como JSON. */
export function GalleryUpload({ name, defaultValue = [] }: { name: string; defaultValue?: GalleryItem[] }) {
  const [items, setItems] = useState<GalleryItem[]>(defaultValue);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const originals = new Set(defaultValue.map((i) => i.image_url));

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    const supabase = createClient();
    const added: GalleryItem[] = [];
    for (const file of Array.from(files).slice(0, 30 - items.length)) {
      try {
        added.push({ image_url: await uploadImage(supabase, file, 'gallery'), caption: null });
      } catch (e) {
        toast(`${file.name}: ${e instanceof Error ? e.message : 'falha no upload'}`, 'error');
      }
    }
    setItems((list) => [...list, ...added]);
    if (added.length) toast(`${added.length} imagem(ns) adicionada(s). Lembre-se de salvar.`);
    setBusy(false);
    if (inputRef.current) inputRef.current.value = '';
  }

  function move(index: number, dir: -1 | 1) {
    setItems((list) => {
      const next = [...list];
      const target = index + dir;
      if (target < 0 || target >= next.length) return list;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function remove(index: number) {
    const item = items[index];
    if (item && !originals.has(item.image_url)) await removeImages(createClient(), [item.image_url]);
    setItems((list) => list.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-3">
      <input type="hidden" name={name} value={JSON.stringify(items)} />
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ALLOWED_IMAGE_TYPES.join(',')}
        className="sr-only"
        aria-label="Adicionar imagens à galeria"
        onChange={(e) => handleFiles(e.target.files)}
      />
      {items.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, i) => (
            <li key={item.image_url} className="overflow-hidden rounded-xl border border-white/10 bg-ink-900">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.image_url} alt={item.caption ?? `Imagem ${i + 1}`} className="aspect-video w-full object-cover" />
              <div className="space-y-2 p-2">
                <input
                  value={item.caption ?? ''}
                  onChange={(e) =>
                    setItems((list) => list.map((it, idx) => (idx === i ? { ...it, caption: e.target.value || null } : it)))
                  }
                  placeholder="Legenda (opcional)"
                  maxLength={200}
                  className="input-base py-1.5 text-xs"
                />
                <div className="flex justify-between">
                  <div className="flex gap-1">
                    <button type="button" onClick={() => move(i, -1)} className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white" aria-label="Mover para trás">
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => move(i, 1)} className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white" aria-label="Mover para frente">
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>
                  <button type="button" onClick={() => remove(i)} className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/10" aria-label="Remover imagem">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy || items.length >= 30}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-ink-900/60 p-5 text-sm text-zinc-400 transition hover:border-brand-500/60 hover:text-white disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-5 w-5 animate-spin text-brand-400" /> : <ImagePlus className="h-5 w-5 text-brand-400" />}
        {busy ? 'Enviando...' : 'Adicionar imagens à galeria'}
      </button>
      <p className="text-xs text-zinc-500">Até 30 imagens, 5 MB cada. As imagens removidas são apagadas do Storage ao salvar.</p>
    </div>
  );
}
