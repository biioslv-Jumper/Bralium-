import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function Table({ head, children }: { head: ReactNode[]; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-ink-900/70">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-white/[0.07] bg-white/[0.02] text-xs uppercase tracking-wider text-zinc-500">
            <tr>
              {head.map((h, i) => (
                <th key={i} scope="col" className={cn('px-4 py-3 font-medium', i === head.length - 1 && 'text-right')}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05]">{children}</tbody>
        </table>
      </div>
    </div>
  );
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cn('px-4 py-3 align-middle', className)}>{children}</td>;
}
