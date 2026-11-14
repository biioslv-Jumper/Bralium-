import { ALLOWED_IMAGE_TYPES, MAX_UPLOAD_BYTES, MEDIA_BUCKET, type MediaFolder } from '@/lib/constants';
import type { SupabaseClient } from '@supabase/supabase-js';

const EXT_BY_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
};

/** Validação no cliente (o bucket também valida tipo e tamanho no servidor). */
export function validateImageFile(file: File): string | null {
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return 'Formato não permitido. Use JPG, PNG, WEBP, GIF, AVIF ou ICO.';
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return `Arquivo muito grande. Máximo de ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB.`;
  }
  return null;
}

/** Envia uma imagem para media/<pasta>/<ano>/<uuid>.<ext> e retorna a URL pública. */
export async function uploadImage(supabase: SupabaseClient, file: File, folder: MediaFolder) {
  const problem = validateImageFile(file);
  if (problem) throw new Error(problem);
  const ext = EXT_BY_TYPE[file.type] ?? 'bin';
  const path = `${folder}/${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, file, {
    cacheControl: '31536000',
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new Error(`Falha no upload: ${error.message}`);
  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

/** Extrai o caminho do objeto a partir da URL pública do bucket "media". */
export function pathFromPublicUrl(url: string | null | undefined) {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${MEDIA_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(url.slice(idx + marker.length).split('?')[0]);
}

/** Remove do Storage arquivos que pertencem ao bucket (ignora URLs externas). */
export async function removeImages(supabase: SupabaseClient, urls: (string | null | undefined)[]) {
  const paths = urls.map(pathFromPublicUrl).filter((p): p is string => Boolean(p));
  if (!paths.length) return;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).remove(paths);
  if (error) console.error('[storage.remove]', error.message);
}
