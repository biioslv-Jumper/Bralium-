import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export function Logo({
  name,
  logoUrl,
  markUrl,
  className,
}: {
  name: string;
  logoUrl?: string | null;
  markUrl?: string | null;
  className?: string;
}) {
  return (
    <Link href="/" className={cn('group inline-flex items-center gap-2.5', className)} aria-label={`${name} — página inicial`}>
      {logoUrl ? (
        <Image src={logoUrl} alt={name} width={180} height={48} className="h-9 w-auto object-contain" priority />
      ) : (
        <>
          <Image
            src={markUrl || '/brand/mark.png'}
            alt=""
            width={40}
            height={40}
            className="h-9 w-9 rounded-lg object-cover ring-1 ring-white/10"
            priority
          />
          <span className="font-display text-lg font-bold tracking-[0.12em] text-white">
            <span className="bg-gradient-to-r from-zinc-100 via-zinc-200 to-brand-400 bg-clip-text text-transparent">{name}</span>
          </span>
        </>
      )}
    </Link>
  );
}
