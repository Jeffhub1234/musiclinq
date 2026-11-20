import { formatDateDa } from './dates';
import { supabase } from './supabase';

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/**
 * Tjekker om datoerne rammer en optaget dag (min egen eller den andens) eller en anden aftale i min kalender.
 * Giver en liste af advarsler – tom liste = ingen problemer. Det er advarsler, ikke forbud.
 */
export async function findConflicts(opts: {
  me: string;
  otherId?: string | null;
  dates: string[];
  start?: string | null;
  end?: string | null;
  /** Aftalen selv tæller ikke som en konflikt */
  ignoreAgreementId?: string;
}): Promise<string[]> {
  const { me, otherId, dates, start, end, ignoreAgreementId } = opts;
  if (!dates.length) return [];
  const warnings: string[] = [];

  const [mine, theirs, schedule] = await Promise.all([
    supabase.from('availability_blocks').select('date').eq('profile_id', me).in('date', dates),
    otherId ? supabase.from('availability_blocks').select('date').eq('profile_id', otherId).in('date', dates) : Promise.resolve({ data: [] }),
    supabase.from('my_schedule').select('id, date, title, start_time, end_time, status').in('date', dates).in('status', ['proposed', 'accepted']),
  ]);

  const myBlocked = ((mine.data as { date: string }[]) ?? []).map((b) => b.date);
  if (myBlocked.length) warnings.push(`Du har markeret ${myBlocked.map(formatDateDa).join(', ')} som optaget.`);

  const theirBlocked = ((theirs.data as { date: string }[]) ?? []).map((b) => b.date);
  if (theirBlocked.length) warnings.push(`Den anden har markeret ${theirBlocked.map(formatDateDa).join(', ')} som optaget.`);

  // Slut i minutter efter midnat – før starttid betyder næste dag
  const endMin = (s: string, e: string | null) => {
    if (!e) return toMin(s) + 60;
    const v = toMin(e);
    return v <= toMin(s) ? v + 24 * 60 : v;
  };

  type Row = { id: string; date: string; title: string; start_time: string | null; end_time: string | null };
  for (const r of ((schedule.data as Row[]) ?? []).filter((x) => x.id !== ignoreAgreementId)) {
    // Uden tidspunkter tæller samme dag som en mulig dobbeltbooking
    const overlaps =
      !start || !r.start_time
        ? true
        : toMin(start) < endMin(r.start_time, r.end_time) && toMin(r.start_time) < endMin(start, end ?? null);
    if (overlaps) warnings.push(`Du har allerede “${r.title}” ${formatDateDa(r.date)}${r.start_time ? ` kl. ${r.start_time.slice(0, 5)}` : ''}.`);
  }
  return warnings;
}
