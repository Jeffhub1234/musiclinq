export const monthNames = [
  'januar',
  'februar',
  'marts',
  'april',
  'maj',
  'juni',
  'juli',
  'august',
  'september',
  'oktober',
  'november',
  'december',
];

export const weekdayShort = ['M', 'T', 'O', 'T', 'F', 'L', 'S'];

/** Lokal dato som YYYY-MM-DD (ikke UTC, så dagen ikke skrider om natten) */
export function isoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayIso(): string {
  return isoDate(new Date());
}

export function formatDateDa(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d}. ${monthNames[(m ?? 1) - 1]} ${y}`;
}

/** Læg et antal dage til en YYYY-MM-DD-dato */
export function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return isoDate(new Date(y!, (m ?? 1) - 1, (d ?? 1) + days));
}
