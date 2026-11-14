import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { whatsappLink } from '@/lib/utils';
import type { SiteSettings } from '@/types';

export function ContactInfo({ settings }: { settings: SiteSettings }) {
  const wa = whatsappLink(settings.whatsapp);
  const items = [
    settings.whatsapp && wa && { icon: MessageCircle, label: 'WhatsApp', value: settings.whatsapp, href: wa },
    settings.email && { icon: Mail, label: 'E-mail', value: settings.email, href: `mailto:${settings.email}` },
    settings.phone && { icon: Phone, label: 'Telefone', value: settings.phone, href: `tel:${settings.phone.replace(/[^\d+]/g, '')}` },
    (settings.address || settings.city) && { icon: MapPin, label: 'Endereço', value: [settings.address, settings.city].filter(Boolean).join(' — ') },
    settings.business_hours && { icon: Clock, label: 'Atendimento', value: settings.business_hours },
  ].filter(Boolean) as { icon: typeof Mail; label: string; value: string; href?: string }[];

  if (!items.length) return null;
  return (
    <ul className="space-y-3">
      {items.map(({ icon: Icon, label, value, href }) => (
        <li key={label} className="card flex items-center gap-4 p-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-500/15 text-brand-300">
            <Icon className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs uppercase tracking-wider text-zinc-500">{label}</span>
            {href ? (
              <a href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer" className="block break-words font-medium text-white hover:text-brand-200">
                {value}
              </a>
            ) : (
              <span className="block break-words font-medium text-white">{value}</span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
