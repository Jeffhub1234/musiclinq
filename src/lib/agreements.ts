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
  }) as Promise<string>;
}

export const respondAgreement = (id: string, accept: boolean) => rpc('respond_agreement', { agreement: id, accept });
export const markAgreementDone = (id: string) => rpc('mark_agreement_done', { agreement: id });
export const cancelAgreement = (id: string, reason: string) => rpc('cancel_agreement', { agreement: id, reason });
export const submitReview = (id: string, rating: number, body: string) => rpc('submit_review', { agreement: id, rating, body });

/** Fejl fra databasen (på dansk) eller en generisk besked */
export function agreementError(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? '';
  if (/[æøå]|aftale|anmeld|part|frist|samtale/i.test(msg)) return msg;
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
  return end ? `kl. ${hhmm(start)}–${hhmm(end)}` : `kl. ${hhmm(start)}`;
}
