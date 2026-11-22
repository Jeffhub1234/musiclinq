import type { DepartmentKey } from '@/constants/departments';

import { supabase } from './supabase';

/** De felter, der hører til hver afdeling (gemmes i agreements.extra, migration 0031) */
export type AgreementExtra = {
  // Livemusik
  venue?: string;
  arrival?: string;
  playtime?: string;
  included?: string[];
  deposit?: number;
  cancel?: string;
  wishes?: string;
  contact?: string;
  dress?: string;
  // Produktion
  tracks?: number;
  /** Antal rettelser inkluderet – null/undefined = ikke aftalt, -1 = ubegrænset */
  revisions?: number;
  paySplit?: 'full' | 'half';
  credit?: string;
  // Band
  trial?: boolean;
  bandPay?: 'per_gig' | 'fixed' | 'none';
};

export type Delivery = { id: string; agreement_id: string; no: number; label: string; due: string | null; delivered_at: string | null; link: string | null };
export type ChecklistItem = { id: string; agreement_id: string; no: number; label: string; done_at: string | null; done_by: string | null };

/** En levering i formularen, før den er gemt */
export type DeliveryDraft = { label: string; due: string };

async function rpc(fn: string, args: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data;
}

export const setAgreementExtras = (id: string, extra: AgreementExtra, deliveries: DeliveryDraft[], checklist: string[]) =>
  rpc('set_agreement_extras', {
    agreement: id,
    extra,
    deliveries: deliveries.map((d) => ({ label: d.label, due: d.due || null })),
    checklist,
  });
export const markDelivered = (id: string, link: string) => rpc('mark_delivered', { delivery: id, link });
export const requestRevision = (id: string, note: string) => rpc('request_revision', { agreement: id, note });
export const toggleChecklist = (id: string) => rpc('toggle_checklist', { item: id });
export const addChecklistItem = (id: string, label: string) => rpc('add_checklist_item', { agreement: id, label });

/** Tjekliste, der passer til afdelingen – kan rettes i formularen */
export function defaultChecklist(dept: DepartmentKey | null | undefined): string[] {
  switch (dept) {
    case 'livemusik':
      return ['Depositum betalt', 'Sangønsker sendt', 'Sted og ankomst bekræftet'];
    case 'produktion':
      return ['Filer/stems modtaget', 'Reference-numre sendt', 'Betaling modtaget'];
    case 'band':
      return ['Prøveøvning holdt', 'Setliste aftalt'];
    case 'undervisning':
      return ['Første lektion bekræftet'];
    default:
      return [];
  }
}

/** Leveringer, der passer til produktion */
export const defaultDeliveries = (): DeliveryDraft[] => [
  { label: 'Første udkast', due: '' },
  { label: 'Endelig levering', due: '' },
];

/** Ord for én enhed i et forløb: lektion i undervisning, øvegang i band */
export function seriesWords(dept: DepartmentKey | null | undefined) {
  return dept === 'band'
    ? { one: 'øvegang', many: 'øvegange', One: 'Øvegang', Many: 'Øvegange' }
    : { one: 'lektion', many: 'lektioner', One: 'Lektion', Many: 'Lektioner' };
}

export const cancelOptions = ['Gratis aflysning indtil 30 dage før', 'Halv pris ved aflysning under 14 dage før', 'Fuld pris ved aflysning under 7 dage før'];
export const includedOptions = ['Lydanlæg', 'Lys', 'DJ mellem sættene', 'Mikrofon til taler'];
export const playtimeOptions = ['2 × 45 min.', '3 × 45 min.', '4 × 45 min.', '1 time', '2 timer', '3 timer'];

/** Linjer til visning af felterne på aftalen – kun dem, der er udfyldt */
export function extraFacts(dept: DepartmentKey | null | undefined, x: AgreementExtra | undefined): { label: string; value: string }[] {
  if (!x) return [];
  const out: { label: string; value: string }[] = [];
  const add = (label: string, v: string | undefined | null | false) => {
    if (v) out.push({ label, value: v });
  };
  if (dept === 'livemusik' || x.venue || x.playtime) {
    add('Sted', x.venue);
    add('Ankomst', x.arrival ? `kl. ${x.arrival}` : '');
    add('Spilletid', x.playtime);
    add('Med i prisen', x.included?.length ? x.included.join(', ') : '');
    add('Depositum', x.deposit ? `${x.deposit} % før – resten efter` : '');
    add('Aflysning', x.cancel);
    add('Ønsker', x.wishes);
    add('Kontakt på dagen', x.contact);
    add('Påklædning', x.dress);
  }
  if (dept === 'produktion' || x.tracks || x.revisions != null) {
    add('Antal', x.tracks && x.tracks > 1 ? `${x.tracks} numre` : '');
    add('Rettelser', x.revisions == null ? '' : x.revisions < 0 ? 'Ubegrænset' : x.revisions === 0 ? 'Ingen inkluderet' : `${x.revisions} inkluderet`);
    add('Betaling', x.paySplit === 'half' ? 'Halvdelen nu, resten ved levering' : x.paySplit === 'full' ? 'Alt ved levering' : '');
    add('Kreditering', x.credit);
  }
  if (dept === 'band' || x.trial || x.bandPay) {
    add('Start', x.trial ? 'Uforpligtende prøveøvning først' : '');
    add('Betaling', x.bandPay === 'per_gig' ? 'Pr. job' : x.bandPay === 'fixed' ? 'Fast honorar' : x.bandPay === 'none' ? 'Ingen betaling' : '');
  }
  return out;
}
