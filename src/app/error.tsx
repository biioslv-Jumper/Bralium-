'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/Button';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <h1 className="text-2xl font-semibold">Algo deu errado</h1>
        <p className="mt-2 text-zinc-400">Não foi possível carregar esta página. Tente novamente.</p>
        <Button onClick={reset} className="mt-6">
          Tentar novamente
        </Button>
      </div>
    </main>
  );
}
