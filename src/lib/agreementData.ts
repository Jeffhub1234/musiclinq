import { useCallback, useState } from 'react';

import type { AgreementDefaults, ListingContext } from '@/components/AgreementForm';

import { lessonSlots } from './agreements';
import type { ChecklistItem, Delivery } from './agreementExtras';
import { addDaysIso, todayIso } from './dates';
import { formatPrice } from './listings';
import { supabase } from './supabase';
import type { Agreement, FeedListing, LessonSlot } from './types';

/** Alle aftaler i en samtale (med lektioner ved egne datoer) + hvad jeg har anmeldt */
export function useConversationAgreements(conversationId: string | undefined, me: string | undefined) {
  const [agreements, setAgreements] = useState<Record<string, Agreement>>({});
  const [reviewed, setReviewed] = useState<Set<string>>(new Set());
  // Har jeg anmeldt den anden før (fra en tidligere aftale)? Så erstatter en ny anmeldelse den gamle
  const [reviewedBefore, setReviewedBefore] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    if (!conversationId) return;
    const { data } = await supabase.from('agreements').select('*').eq('conversation_id', conversationId);
    let list = (data as Agreement[]) ?? [];
    // Forløb med egne datoer: hent lektionerne og læg dem på aftalen
    const custom = list.filter((a) => a.schedule === 'custom').map((a) => a.id);
    if (custom.length) {
      const { data: ls } = await supabase.from('agreement_lessons').select('*').in('agreement_id', custom).order('lesson_no');
      const slots = (ls as LessonSlot[]) ?? [];
      list = list.map((a) => (a.schedule === 'custom' ? { ...a, lessons: slots.filter((x) => x.agreement_id === a.id) } : a));
    }
    // Leveringer og tjekliste (migration 0031) – fejler stille, hvis tabellerne ikke findes endnu
    if (list.length) {
      const ids = list.map((a) => a.id);
      const [{ data: dl }, { data: cl }] = await Promise.all([
        supabase.from('agreement_deliveries').select('*').in('agreement_id', ids).order('no'),
        supabase.from('agreement_checklist').select('*').in('agreement_id', ids).order('no'),
      ]);
      const ds = (dl as Delivery[]) ?? [];
      const cs = (cl as ChecklistItem[]) ?? [];
      list = list.map((a) => ({ ...a, deliveries: ds.filter((d) => d.agreement_id === a.id), checklist: cs.filter((c) => c.agreement_id === a.id) }));
    }
    setAgreements(Object.fromEntries(list.map((a) => [a.id, a])));
    if (list.length && me) {
      const { data: r } = await supabase.from('reviews').select('agreement_id').eq('from_profile_id', me).in('agreement_id', list.map((a) => a.id));
      setReviewed(new Set(((r as { agreement_id: string }[]) ?? []).map((x) => x.agreement_id)));
      const sellerIds = [...new Set(list.filter((a) => a.buyer_id === me).map((a) => a.seller_id))];
      if (sellerIds.length) {
        const { count } = await supabase.from('reviews').select('id', { count: 'exact', head: true }).eq('from_profile_id', me).in('to_profile_id', sellerIds);
        setReviewedBefore((count ?? 0) > 0);
      }
    }
    setLoaded(true);
  }, [conversationId, me]);

  return { agreements, reviewed, reviewedBefore, reload, loaded };
}

/** Ubesvaret ændringsforslag til en aftale */
export function pendingChangeFor(all: Record<string, Agreement>, id: string): Agreement | null {
  return Object.values(all).find((x) => x.replaces === id && x.status === 'proposed') ?? null;
}

/** Den aftale, der har erstattet denne (når en ændring er accepteret) */
export function replacedByFor(all: Record<string, Agreement>, id: string): Agreement | null {
  return Object.values(all).find((x) => x.replaces === id && (x.status === 'accepted' || x.status === 'completed')) ?? null;
}

// Det fra opslaget, der hører med i en aftale – så begge kan se, hvad prisen dækker
function listingDetails(l: FeedListing): string {
  const parts: string[] = [];
  if (l.lesson_minutes && l.department === 'undervisning') parts.push(`Lektioner á ${l.lesson_minutes} min.`);
  if (l.price_note) parts.push(l.price_note);
  if (l.department === 'livemusik' && l.own_gear) parts.push(l.type === 'offer' ? 'Medbringer eget lydanlæg.' : 'Musikerne medbringer selv lydanlæg.');
  if (l.department === 'livemusik' && l.gear_needs) parts.push((l.type === 'offer' ? 'Behov på stedet: ' : 'På stedet: ') + l.gear_needs);
  return parts.join('\n');
}

/** Rolle og pris i aftaleformularen følger opslaget */
export function listingContextFor(listing: FeedListing | null, me: string | undefined): ListingContext | null {
  if (!listing) return null;
  return {
    priceText: formatPrice(listing).replace(/^Budget: /, ''),
    unitPrice: listing.price,
    unit: listing.price_unit,
    department: listing.department,
    details: listingDetails(listing),
    myRole: (listing.profile_id === me) === (listing.type === 'offer') ? 'seller' : 'buyer',
  };
}

/** "Book flere lektioner": samme tid, pris og betalingsform – starter ugen efter sidste lektion */
export function continueSeries(ag: Agreement): AgreementDefaults {
  const today = todayIso();
  const last = lessonSlots(ag).at(-1);
  let next = last ? addDaysIso(last.date, 7) : null;
  while (next && next < today) next = addDaysIso(next, 7);
  return {
    title: ag.title,
    price: ag.price,
    date: next,
    startTime: last?.start ?? ag.start_time,
    endTime: last?.end ?? ag.end_time,
    lessons: ag.lesson_count,
    plan: ag.payment_plan,
    description: ag.description,
    extra: ag.extra,
    checklist: ag.checklist?.map((c) => c.label),
    mode: { kind: 'new' },
  };
}

/** Formularens udgangspunkt ud fra en eksisterende aftale (modforslag og ændringer) */
export function fromAgreement(ag: Agreement, mode: NonNullable<AgreementDefaults['mode']>): AgreementDefaults {
  return {
    title: ag.title,
    price: ag.price,
    date: ag.date,
    startTime: ag.start_time,
    endTime: ag.end_time,
    lessons: ag.lesson_count,
    plan: ag.payment_plan,
    // Alle lektioner som rækker – så afholdte kan låses, og hver kan rettes for sig
    customLessons: ag.lesson_count > 1 ? lessonSlots(ag).map((x) => ({ date: x.date, startTime: x.start?.slice(0, 5) ?? null, endTime: x.end?.slice(0, 5) ?? null })) : null,
    description: ag.description,
    extra: ag.extra,
    deliveries: ag.deliveries?.map((d) => ({ label: d.label, due: d.due ?? '' })),
    checklist: ag.checklist?.map((c) => c.label),
    mode,
  };
}
