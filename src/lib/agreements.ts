import { supabase } from './supabase';
import type { DepartmentKey } from '@/constants/departments';

import { extraFacts } from './agreementExtras';
import { addDaysIso as addDays, formatDateDa } from './dates';
import type { Agreement, AgreementStatus } from './types';

export const agreementStatusLabel: Record<AgreementStatus, string> = {
  proposed: 'Afventer svar',
  accepted: 'Aftalt',
  declined: 'Afvist',
  cancelled: 'Annulleret',
  completed: 'Gennemført',
};

async function rpc(fn: string, args: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data;
}

export type PaymentPlan = 'total' | 'per_lesson';

export function proposeAgreement(input: {
  conversationId: string;
  role: 'seller' | 'buyer';
  title: string;
  description: string;
  price: number | null;
  date: string | null;
  startTime?: string | null;
  endTime?: string | null;
  lessons?: number;
  plan?: PaymentPlan;
  customLessons?: CustomLesson[] | null;
}) {
  return rpc('propose_agreement', {
    conv: input.conversationId,
    my_role: input.role,
    title: input.title,
    description: input.description,
    price: input.price,
    on_date: input.date,
    from_time: input.startTime ?? null,
    to_time: input.endTime ?? null,
    lessons: input.lessons ?? 1,
    plan: input.plan ?? 'total',
    ...customArgs(input.customLessons),
  }) as Promise<string>;
}

export const respondAgreement = (id: string, accept: boolean) => rpc('respond_agreement', { agreement: id, accept });
export const markAgreementDone = (id: string) => rpc('mark_agreement_done', { agreement: id });
export const cancelAgreement = (id: string, reason: string) => rpc('cancel_agreement', { agreement: id, reason });
export const submitReview = (id: string, rating: number, body: string) => rpc('submit_review', { agreement: id, rating, body });

/** Fejl fra databasen (på dansk) eller en generisk besked */
export function agreementError(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? '';
  if (/[æøå]|aftale|anmeld|part|frist|samtale|tilbud|dato|lektion|forslag/i.test(msg)) return msg;
  if (msg.includes('duplicate key')) return 'Du har allerede anmeldt denne aftale.';
  return 'Det lykkedes ikke. Prøv igen.';
}

/** "Du underviser Jonathan" / "Jonathan spiller for dig" – hvem gør hvad, i afdelingens sprog */
export function roleLine(role: 'seller' | 'buyer', otherFirst: string, dept?: DepartmentKey | null): string {
  const o = otherFirst;
  switch (dept) {
    case 'undervisning':
      return role === 'seller' ? `Du underviser ${o}` : `${o} underviser dig`;
    case 'livemusik':
      return role === 'seller' ? `Du spiller for ${o}` : `${o} spiller for dig`;
    case 'produktion':
      return role === 'seller' ? `Du laver det for ${o}` : `${o} laver det for dig`;
    case 'band':
      return role === 'seller' ? `Du spiller med ${o}` : `${o} spiller med jer`;
    default:
      return role === 'seller' ? `Du udfører for ${o}` : `${o} udfører for dig`;
  }
}

const krFmt = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 0 });

/** Det, der kan sammenlignes mellem den nuværende aftale og et forslag */
export type AgreementLike = Pick<
  Agreement,
  'title' | 'description' | 'price' | 'payment_plan' | 'lesson_count' | 'date' | 'start_time' | 'end_time' | 'schedule' | 'lessons' | 'cancelled_dates' | 'extra'
>;

/** Ligger lektionerne samme tid hver uge? (også når de er gemt enkeltvis) */
export function isWeekly(x: SlotSource): boolean {
  if (x.schedule !== 'custom') return true;
  const s = lessonSlots(x);
  const hm = (t: string | null) => (t ? t.slice(0, 5) : '');
  return s.every((l, i) => i === 0 || (l.date === addDays(s[0]!.date, i * 7) && hm(l.start) === hm(s[0]!.start) && hm(l.end) === hm(s[0]!.end)));
}

/** "2 lektioner · én om ugen" / "4 lektioner · forskellige tider" */
export function lessonsText(x: SlotSource): string {
  return x.lesson_count > 1 ? `${x.lesson_count} lektioner · ${isWeekly(x) ? 'én om ugen' : 'forskellige tider'}` : '1 lektion';
}

export function priceText(x: Pick<Agreement, 'price' | 'payment_plan' | 'lesson_count'>): string {
  if (x.price == null) return 'aftales';
  return x.payment_plan === 'per_lesson' && x.lesson_count > 1
    ? `${krFmt.format(Math.round(x.price / x.lesson_count))} kr. pr. lektion`
    : `${krFmt.format(x.price)} kr.${x.lesson_count > 1 ? ' i alt' : ''}`;
}

export function whenText(x: Pick<Agreement, 'date' | 'start_time' | 'end_time'>): string {
  return x.date ? formatDateDa(x.date) + (x.start_time ? ' · ' + formatTimeRange(x.start_time, x.end_time) : '') : 'ikke sat';
}

/** Hvad er forskellen på den nuværende aftale og et forslag? */
export function describeChanges(old: AgreementLike, next: AgreementLike): { label: string; before: string; after: string }[] {
  const out: { label: string; before: string; after: string }[] = [];
  const add = (label: string, b: string, n: string) => {
    if (b !== n) out.push({ label, before: b, after: n });
  };
  add('Hvad', old.title, next.title);
  add('Pris', priceText(old), priceText(next));

  // Én lektion (eller én aftale): bare datoen
  if (old.lesson_count <= 1 && next.lesson_count <= 1) {
    add('Dato', whenText(old), whenText(next));
  } else {
    add('Antal lektioner', String(old.lesson_count), String(next.lesson_count));
    // Lektion for lektion – kun dem, der faktisk er flyttet
    const short = (x?: { date: string; start: string | null; end: string | null }) =>
      x ? formatDateDa(x.date).replace(/ \d{4}$/, '') + (x.start ? ' ' + formatTimeRange(x.start, x.end) : '') : '';
    const os = lessonSlots(old);
    const ns = lessonSlots(next);
    const moved: number[] = [];
    for (let i = 0; i < Math.min(os.length, ns.length); i++) if (short(os[i]) !== short(ns[i])) moved.push(i);
    const allMovedTogether = moved.length > 1 && moved.length === Math.min(os.length, ns.length) && isWeekly(next);
    if (allMovedTogether) {
      // Første lektion er flyttet, og resten følger med
      add('Første lektion', short(os[0]), short(ns[0]));
      out.push({ label: 'De andre', before: '', after: 'flytter med – samme tid hver uge' });
    } else {
      for (const i of moved.slice(0, 4)) add(`Lektion ${i + 1}`, short(os[i]), short(ns[i]));
      if (moved.length > 4) out.push({ label: '…', before: '', after: `og ${moved.length - 4} lektioner mere er flyttet` });
    }
    for (let i = os.length; i < ns.length; i++) out.push({ label: `Lektion ${i + 1}`, before: '', after: `ny – ${short(ns[i])}` });
    for (let i = ns.length; i < os.length; i++) out.push({ label: `Lektion ${i + 1}`, before: short(os[i]), after: 'fjernes' });
  }
  // Afdelingens felter (sted, spilletid, rettelser …)
  const facts = (x: AgreementLike) =>
    new Map((['livemusik', 'produktion', 'band'] as const).flatMap((d) => extraFacts(d, x.extra).map((f) => [f.label, f.value] as const)));
  const fo = facts(old);
  const fn = facts(next);
  for (const label of new Set([...fo.keys(), ...fn.keys()])) {
    const b = fo.get(label) ?? '';
    const n = fn.get(label) ?? '';
    if (b !== n) out.push({ label, before: b, after: n || 'fjernet' });
  }
  if ((old.description ?? '').trim() !== (next.description ?? '').trim()) out.push({ label: 'Detaljer', before: '', after: 'teksten er ændret' });
  return out;
}

export const REPLACED_REASON = 'Erstattet af en ændring';

const headLabel: Record<AgreementStatus, string> = {
  proposed: 'Forslag · venter på svar',
  accepted: 'Aftale på plads ✓',
  completed: 'Gennemført ✓',
  declined: 'Forslag afvist',
  cancelled: 'Aftale annulleret',
};

/** Kortets overskrift: "Aftale på plads ✓", "Ændringsforslag · venter på svar" … */
export function agreementHeadline(a: Agreement): string {
  if (a.status === 'proposed' && a.replaces) return 'Ændringsforslag · venter på svar';
  if (a.status === 'cancelled' && a.cancel_reason === REPLACED_REASON) return 'Erstattet af en ændring';
  return headLabel[a.status];
}

/** "Jonathans" / "Jens'" */
export const possessive = (name: string) => (/[sxz]$/i.test(name) ? `${name}’` : `${name}s`);

export function myRole(a: Agreement, me: string): 'buyer' | 'seller' {
  return a.buyer_id === me ? 'buyer' : 'seller';
}

/** "14:00" ud fra "14:00:00" */
export function hhmm(t: string | null | undefined): string {
  return t ? t.slice(0, 5) : '';
}

/** Længde mellem to tider: "30 min.", "1 t. 30 min." – sluttid før starttid er næste dag */
export function durationText(start: string | null, end: string | null): string {
  if (!start || !end) return '';
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  let d = m(end) - m(start);
  if (d <= 0) d += 24 * 60;
  const h = Math.floor(d / 60);
  const min = d % 60;
  return h ? `${h} t.${min ? ` ${min} min.` : ''}` : `${min} min.`;
}

export function formatTimeRange(start: string | null, end: string | null): string {
  if (!start) return '';
  if (!end) return `kl. ${hhmm(start)}`;
  // Sluttid før starttid = næste dag (fx 22:00–02:00)
  return `kl. ${hhmm(start)}–${hhmm(end)}${end.slice(0, 5) < start.slice(0, 5) ? ' (næste dag)' : ''} · ${durationText(start, end)}`;
}

/** Én lektion med egen dato og tid (forløb med egne datoer) */
export type CustomLesson = { date: string; startTime: string | null; endTime: string | null };

/** Arrays til databasen – null betyder "samme dag og tid hver uge" */
function customArgs(c?: CustomLesson[] | null) {
  if (!c?.length) return { dates: null, starts: null, ends: null };
  return { dates: c.map((l) => l.date), starts: c.map((l) => l.startTime), ends: c.map((l) => l.endTime) };
}

type AgreementFields = {
  title: string;
  description: string;
  price: number | null;
  date: string | null;
  startTime?: string | null;
  endTime?: string | null;
  lessons?: number;
  plan?: PaymentPlan;
  customLessons?: CustomLesson[] | null;
};

/** Ejeren af et søger-opslag accepterer et tilbud – aftalen er godkendt med det samme (migration 0019) */
export function acceptOffer(offerId: string, f: AgreementFields) {
  return rpc('accept_offer', {
    offer: offerId,
    title: f.title,
    description: f.description,
    price: f.price,
    on_date: f.date,
    from_time: f.startTime ?? null,
    to_time: f.endTime ?? null,
    lessons: f.lessons ?? 1,
    plan: f.plan ?? 'total',
    ...customArgs(f.customLessons),
  }) as Promise<string>;
}

/** Modtageren af et forslag foreslår en ændring – det gamle forslag erstattes */
export function counterAgreement(agreementId: string, f: AgreementFields) {
  return rpc('counter_agreement', {
    agreement: agreementId,
    title: f.title,
    description: f.description,
    price: f.price,
    on_date: f.date,
    from_time: f.startTime ?? null,
    to_time: f.endTime ?? null,
    lessons: f.lessons ?? 1,
    plan: f.plan ?? 'total',
    ...customArgs(f.customLessons),
  }) as Promise<string>;
}

/** Foreslå en ændring til en aftale, der er på plads – den gamle gælder, indtil den anden siger ja (migration 0028) */
export function proposeChange(agreementId: string, f: AgreementFields) {
  return rpc('propose_change', {
    agreement: agreementId,
    title: f.title,
    description: f.description,
    price: f.price,
    on_date: f.date,
    from_time: f.startTime ?? null,
    to_time: f.endTime ?? null,
    lessons: f.lessons ?? 1,
    plan: f.plan ?? 'total',
    ...customArgs(f.customLessons),
  }) as Promise<string>;
}

/** Aflys én lektion i en serie */
export const cancelLesson = (id: string, date: string, reason: string) => rpc('cancel_lesson', { agreement: id, lesson_date: date, reason });

type SlotSource = Pick<Agreement, 'date' | 'lesson_count' | 'cancelled_dates' | 'start_time' | 'end_time' | 'schedule' | 'lessons'>;

/** Alle lektioner med dato og tid (også aflyste) – samme dag hver uge eller egne datoer */
export function lessonSlots(a: SlotSource): { date: string; start: string | null; end: string | null }[] {
  if (a.schedule === 'custom' && a.lessons?.length) {
    return [...a.lessons]
      .sort((x, y) => x.lesson_no - y.lesson_no)
      .map((l) => ({ date: l.date, start: l.start_time, end: l.end_time }));
  }
  if (!a.date) return [];
  const [y, m, d] = a.date.split('-').map(Number);
  return Array.from({ length: a.lesson_count }, (_, i) => {
    const dt = new Date(y!, (m ?? 1) - 1, (d ?? 1) + i * 7);
    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    return { date: iso, start: a.start_time, end: a.end_time };
  });
}

/** Sidste dato i aftalen (sidste lektion i en serie) som YYYY-MM-DD */
export function lastDate(a: SlotSource): string | null {
  const all = lessonSlots(a).map((s) => s.date);
  return all.length ? all.reduce((x, y) => (y > x ? y : x)) : null;
}

/** Alle lektionsdatoer i en serie (uden de aflyste) */
export function lessonDates(a: SlotSource): string[] {
  return lessonSlots(a)
    .map((s) => s.date)
    .filter((d) => !(a.cancelled_dates ?? []).includes(d));
}
