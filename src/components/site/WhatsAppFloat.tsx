import { MessageCircle } from 'lucide-react';
import { whatsappLink } from '@/lib/utils';

export function WhatsAppFloat({ number, companyName }: { number: string | null; companyName: string }) {
  const href = whatsappLink(number, `Olá! Vim pelo site da ${companyName} e gostaria de mais informações.`);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Conversar no WhatsApp"
      className="fixed bottom-5 right-5 z-40 grid h-14 w-14 place-items-center rounded-full bg-emerald-500 text-white shadow-[0_10px_30px_-5px_rgba(16,185,129,0.6)] transition hover:scale-105"
    >
      <MessageCircle className="h-6 w-6" />
    </a>
  );
}
