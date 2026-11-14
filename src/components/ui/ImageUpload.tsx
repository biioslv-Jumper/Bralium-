'use client';

import { ImagePlus, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { uploadImage, removeImages } from '@/lib/storage';
import { ALLOWED_IMAGE_TYPES, type MediaFolder } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { useToast } from './Toast';
import { useFieldError } from './ActionForm';

/**
 * Upload de imagem para o Supabase Storage com preview.
 * O valor (URL pública) vai num <input hidden name={name}> enviado com o formulário.
 * A imagem antiga é removida do Storage pela Server Action ao salvar.
 */
export function ImageUpload({
  name,
  folder,
  label,
  defaultValue,
  hint = 'JPG, PNG, WEBP ou GIF — até 5 MB.',
  aspect = 'aspect-video',
  className,
}: {
  name: string;
  folder: MediaFolder;
  label?: string;
  defaultValue?: string | null;
  hint?: string;
  aspect?: string;
  className?: string;
}) {
  const [url, setUrl] = useState(defaultValue ?? '');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const error = useFieldError(name);
  const original = defaultValue ?? '';

  async function handleFile(file?: File | null) {
    if (!file) return;
    setBusy(true);
    try {
      const supabase = createClient();
      const newUrl = await uploadImage(supabase, file, folder);
      // Se substituir uma imagem enviada nesta mesma edição (não salva), apaga a provisória.
      if (url && url !== original) await removeImages(supabase, [url]);
      setUrl(newUrl);
      toast('Imagem enviada. Lembre-se de salvar.');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Falha no upload.', 'error');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function handleRemove() {
    if (url && url !== original) await removeImages(createClient(), [url]);
    setUrl('');
  }

  return (
    <div className={cn('space-y-1.5', className)}>
      {label && <span className="block text-sm font-medium text-zinc-200">{label}</span>}
      <input type="hidden" name={name} value={url} />
      <input
        ref={inputRef}
        type="file"
        accept={ALLOWED_IMAGE_TYPES.join(',')}
        className="sr-only"
        aria-label={label ?? 'Enviar imagem'}
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      {url ? (
        <div className={cn('group relative overflow-hidden rounded-xl border border-white/10 bg-ink-900', aspect)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="Pré-visualização" className="h-full w-full object-contain" />
          <div className="absolute inset-x-0 bottom-0 flex justify-end gap-2 bg-gradient-to-t from-black/80 to-transparent p-3">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-white backdrop-blur hover:bg-white/20"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Substituir
            </button>
            <button
              type="button"
              onClick={handleRemove}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600/80 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" /> Remover
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className={cn(
            'flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-ink-900/60 p-6 text-sm text-zinc-400 transition hover:border-brand-500/60 hover:text-white',
            aspect,
            error && 'border-rose-500/70',
          )}
        >
          {busy ? <Loader2 className="h-6 w-6 animate-spin text-brand-400" /> : <ImagePlus className="h-6 w-6 text-brand-400" />}
          <span>{busy ? 'Enviando...' : 'Clique ou arraste uma imagem'}</span>
        </button>
      )}
      {error ? <p className="text-xs text-rose-400">{error}</p> : <p className="text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}
