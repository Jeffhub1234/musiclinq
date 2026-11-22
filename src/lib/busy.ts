import { addDaysIso, formatDateDa, todayIso } from './dates';
import { supabase } from './supabase';

/** En optaget tid. Titel kendes kun for mine egne aftaler. */
export type Busy = { date: string; start: string | null; end: string | null; title?: string };

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** Slut i minutter efter midnat – sluttid før starttid betyder næste dag */
const endMin = (s: string, e: string | null) => {
  if (!e) return toMin(s) + 60;
  const v = toMin(e);
  return v <= toMin(s) ? v + 24 * 60 : v;
};

/** Overlapper to tider samme dag? Uden tidspunkt tæller samme dag som et muligt sammenstød. */
export function timesOverlap(s1: string | null, e1: string | null, s2: string | null, e2: string | null): boolean {
  if (!s1 || !s2) return true;
  return toMin(s1) < endMin(s2, e2) && toMin(s2) < endMin(s1, e1);
}

const hm = (t: string | null) => (t ? t.slice(0, 5) : '');
const range = (b: Busy) => (b.start ? ` kl. ${hm(b.start)}${b.end ? `–${hm(b.end)}` : ''}` : ' (hele dagen)');

/** Den andens optagede tider det næste år – kun tidspunkter (migration 0027) */
export async function fetchOtherBusy(otherId: string, ignore?: string): Promise<Busy[]> {
  const today = todayIso();
  const { data, error } = await supabase.rpc('busy_times', {
    other: otherId,
    from_date: today,
    to_date: addDaysIso(today, 365),
    ignore: ignore ?? null,
  });
  if (error || !data) return [];
  return (data as { date: string; start_time: string | null; end_time: string | null }[]).map((r) => ({
    date: r.date,
    start: r.start_time,
    end: r.end_time,
  }));
}

/** Mine egne aftaler og forslag fra i dag */
export async function fetchMyBusy(ignore?: string): Promise<Busy[]> {
  const { data } = await supabase
    .from('my_schedule')
    .select('id, date, title, start_time, end_time, status')
    .gte('date', todayIso())
    .in('status', ['proposed', 'accepted']);
  type Row = { id: string; date: string; title: string; start_time: string | null; end_time: string | null };
  return ((data as Row[]) ?? [])
    .filter((r) => r.id !== ignore)
    .map((r) => ({ date: r.date, start: r.start_time, end: r.end_time, title: r.title }));
}

/** Sammenstød for én dato og tid – som korte sætninger til formularen */
export function clashNotes(date: string, start: string | null, end: string | null, mine: Busy[], theirs: Busy[], otherFirst: string): string[] {
  const notes: string[] = [];
  for (const b of theirs.filter((x) => x.date === date && timesOverlap(start, end, x.start, x.end))) {
    notes.push(`${otherFirst} er optaget ${formatDateDa(date)}${range(b)}.`);
  }
  for (const b of mine.filter((x) => x.date === date && timesOverlap(start, end, x.start, x.end))) {
    notes.push(`Du har allerede “${b.title ?? 'en aftale'}” ${formatDateDa(date)}${range(b)}.`);
  }
  return notes;
}
