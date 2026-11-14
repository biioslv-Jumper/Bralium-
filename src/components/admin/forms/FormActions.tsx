import Link from 'next/link';
import { Save } from 'lucide-react';
import { buttonClasses } from '@/components/ui/Button';
import { SubmitButton } from '@/components/ui/SubmitButton';

/** Barra de ações fixa no rodapé dos formulários (boa no celular). */
export function FormActions({ cancelHref, label = 'Salvar' }: { cancelHref?: string; label?: string }) {
  return (
    <div className="sticky bottom-0 z-20 -mx-4 mt-8 flex justify-end gap-2 border-t border-white/[0.06] bg-ink-950/90 px-4 py-4 backdrop-blur sm:-mx-6 sm:px-6 lg:mx-0 lg:rounded-2xl lg:border lg:px-5">
      {cancelHref && (
        <Link href={cancelHref} className={buttonClasses('secondary')}>
          Cancelar
        </Link>
      )}
      <SubmitButton>
        <Save className="h-4 w-4" /> {label}
      </SubmitButton>
    </div>
  );
}
