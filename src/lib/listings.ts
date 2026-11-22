import { priceUnitLabel } from '@/constants/departments';

import type { Listing, ListingStatus } from './types';

const kr = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 0 });

/** "Fra 450 kr. pr. lektion", "Budget: 15.000 kr.", "Pris aftales", "Ingen betaling" */
/** "Klaver" eller "Klaver +2" (kort) / "Klaver · Sang · Guitar" (langt) */
export function categoriesText(l: { subcategory: string; subcategories?: string[] }, long = false): string {
  const all = l.subcategories?.length ? l.subcategories : [l.subcategory];
  if (long) return all.join(' · ');
  return all.length > 1 ? `${all[0]} +${all.length - 1}` : (all[0] ?? '');
}

/** Band: "Fast medlem" / "Til et enkelt job" / "Fast eller enkelt job" */
export const commitmentLabel: Record<'fast' | 'job' | 'begge', string> = {
  fast: 'Fast medlem',
  job: 'Til et enkelt job',
  begge: 'Fast eller enkelt job',
};

export function formatPrice(
  l: Pick<Listing, 'type' | 'price' | 'price_unit' | 'price_from' | 'department'> & { lesson_minutes?: number | null; price_unit_label?: string | null },
): string {
  if (l.department === 'band' && l.price_unit === 'none') return 'Ingen betaling';
  if (l.price === null) return l.type === 'request' ? 'Budget aftales' : 'Pris aftales';
  const amount = `${kr.format(l.price)} kr.`;
  const unit =
    l.price_unit === 'none' || l.price_unit === 'fixed'
      ? ''
      : l.price_unit === 'custom'
        ? l.price_unit_label
          ? ` pr. ${l.price_unit_label}`
          : ''
      : ` ${priceUnitLabel[l.price_unit]}${l.price_unit === 'lesson' && l.lesson_minutes ? ` (${l.lesson_minutes} min.)` : ''}`;
  if (l.type === 'request') return `Budget: ${amount}${unit}`;
  return `${l.price_from ? 'Fra ' : ''}${amount}${unit}`;
}

export function formatPlace(l: Pick<Listing, 'city' | 'region' | 'online'>): string {
  const where = l.city ?? l.region;
  if (where && l.online) return `${where} · også online`;
  if (where) return where;
  if (l.online) return 'Online';
  return 'Hele landet';
}

export const typeLabel = { offer: 'Tilbyder', request: 'Søger' } as const;

export const statusLabel: Record<ListingStatus, string> = {
  active: 'Aktiv',
  paused: 'På pause',
  closed: 'Lukket',
  filled: 'Fundet',
};

export function timeAgo(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 3600) return 'Lige nu';
  if (diff < 86400) return `${Math.floor(diff / 3600)} t. siden`;
  const days = Math.floor(diff / 86400);
  if (days === 1) return 'I går';
  if (days < 30) return `${days} dage siden`;
  return new Date(iso).toLocaleDateString('da-DK', { day: 'numeric', month: 'short' });
}

export function isExpired(l: Pick<Listing, 'expires_at'>): boolean {
  return !!l.expires_at && new Date(l.expires_at).getTime() <= Date.now();
}
