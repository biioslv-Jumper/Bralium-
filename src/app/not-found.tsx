import Link from 'next/link';
import { buttonClasses } from '@/components/ui/Button';

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <p className="font-display text-7xl font-bold text-brand-500">404</p>
        <h1 className="mt-4 text-2xl font-semibold">Página não encontrada</h1>
        <p className="mt-2 text-zinc-400">O conteúdo que você procura não existe ou não está disponível.</p>
        <Link href="/" className={buttonClasses('primary', 'md', 'mt-8')}>
          Voltar ao início
        </Link>
      </div>
    </main>
  );
}
