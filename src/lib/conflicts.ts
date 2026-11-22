import { formatDateDa } from './dates';
import { supabase } from './supabase';

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/**
 * Tjekker om datoerne rammer en anden aftale i min kalender.
 * Giver en liste af advarsler – tom liste = ingen problemer. Det er advarsler, ikke forbud.
 */
export async function findConflicts(opts: {
  me: string;
  otherId?: string | null;
  dates: string[];
  start?: string | null;
  end?: string | null;
  /** Aftalen selv (og den aftale, et ændringsforslag erstatter) tæller ikke som en konflikt */
  ignoreAgreementId?: string;
  ignoreAlso?: string | null;
}): Promise<string[]> {
  const { dates, start, end, ignoreAgreementId, ignoreAlso } = opts;
  if (!dates.length) return [];
  const warnings: string[] = [];

  const schedule = await supabase
    .from('my_schedule')
    .select('id, date, title, start_time, end_time, status')
    .in('date', dates)
    .in('status', ['proposed', 'accepted']);

  // Slut i minutter efter midnat – før starttid betyder næste dag
  const endMin = (s: string, e: string | null) => {
    if (!e) return toMin(s) + 60;
    const v = toMin(e);
    return v <= toMin(s) ? v + 24 * 60 : v;
  };

  type Row = { id: string; date: string; title: string; start_time: string | null; end_time: string | null };
  for (const r of ((schedule.data as Row[]) ?? []).filter((x) => x.id !== ignoreAgreementId && x.id !== ignoreAlso)) {
    // Uden tidspunkter tæller samme dag som en mulig dobbeltbooking
    const overlaps =
      !start || !r.start_time
        ? true
        : toMin(start) < endMin(r.start_time, r.end_time) && toMin(r.start_time) < endMin(start, end ?? null);
    if (overlaps) warnings.push(`Du har allerede “${r.title}” ${formatDateDa(r.date)}${r.start_time ? ` kl. ${r.start_time.slice(0, 5)}` : ''}.`);
  }
  return warnings;
}
