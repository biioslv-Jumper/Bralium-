import { cn } from '@/lib/utils';

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = 'center',
  as: Tag = 'h2',
  className,
}: {
  eyebrow?: string;
  title?: string | null;
  subtitle?: string | null;
  align?: 'center' | 'left';
  as?: 'h1' | 'h2';
  className?: string;
}) {
  return (
    <div className={cn('max-w-3xl', align === 'center' && 'mx-auto text-center', className)}>
      {eyebrow && <p className={cn('eyebrow mb-4', align === 'center' && 'justify-center')}>{eyebrow}</p>}
      {title && (
        <Tag className={cn('text-balance font-bold', Tag === 'h1' ? 'text-4xl sm:text-5xl lg:text-6xl' : 'text-3xl sm:text-4xl lg:text-[2.75rem] lg:leading-tight')}>
          {title}
        </Tag>
      )}
      {subtitle && <p className="mt-4 text-pretty text-base leading-relaxed text-zinc-400 sm:text-lg">{subtitle}</p>}
    </div>
  );
}
