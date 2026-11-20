import { supabase } from './supabase';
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

export function myRole(a: Agreement, me: string): 'buyer' | 'seller' {
  return a.buyer_id === me ? 'buyer' : 'seller';
}

/** "14:00" ud fra "14:00:00" */
export function hhmm(t: string | null | undefined): string {
  return t ? t.slice(0, 5) : '';
}

export function formatTimeRange(start: string | null, end: string | null): string {
  if (!start) return '';
  if (!end) return `kl. ${hhmm(start)}`;
  // Sluttid før starttid = næste dag (fx 22:00–02:00)
  return `kl. ${hhmm(start)}–${hhmm(end)}${end.slice(0, 5) < start.slice(0, 5) ? ' (næste dag)' : ''}`;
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
  }) as Promise<string>;
}

/** Aflys én lektion i en serie */
export const cancelLesson = (id: string, date: string, reason: string) => rpc('cancel_lesson', { agreement: id, lesson_date: date, reason });

/** Sidste dato i aftalen (sidste lektion i en serie) som YYYY-MM-DD */
export function lastDate(a: Pick<Agreement, 'date' | 'lesson_count'>): string | null {
  if (!a.date) return null;
  const [y, m, d] = a.date.split('-').map(Number);
  const dt = new Date(y!, (m ?? 1) - 1, (d ?? 1) + (a.lesson_count - 1) * 7);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

/** Alle lektionsdatoer i en serie (uden de aflyste) */
export function lessonDates(a: Pick<Agreement, 'date' | 'lesson_count' | 'cancelled_dates'>): string[] {
  if (!a.date) return [];
  const out: string[] = [];
  const [y, m, d] = a.date.split('-').map(Number);
  for (let i = 0; i < a.lesson_count; i++) {
    const dt = new Date(y!, (m ?? 1) - 1, (d ?? 1) + i * 7);
    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    if (!(a.cancelled_dates ?? []).includes(iso)) out.push(iso);
  }
  return out;
}
