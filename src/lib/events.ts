import type { DepartmentKey } from '@/constants/departments';

import { supabase } from './supabase';

type EventName = 'listing_view' | 'search' | 'contact_click' | 'signup' | 'listing_created';

/**
 * Anonym statistik til Power BI (migration 0016). Gemmer ingen navne, mails eller bruger-id'er.
 * Fejler stille – statistik må aldrig gøre siden langsommere eller få den til at fejle.
 */
export function logEvent(event: EventName, props: { department?: DepartmentKey | null; listingId?: string | null; query?: string | null; results?: number | null } = {}) {
  supabase
    .rpc('log_event', {
      p_event: event,
      p_department: props.department ?? null,
      p_listing: props.listingId ?? null,
      p_query: props.query ?? null,
      p_results: props.results ?? null,
    })
    .then(
      () => {},
      () => {},
    );
}
