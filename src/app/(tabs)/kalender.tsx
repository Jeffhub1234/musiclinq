import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/Button';
import { Calendar } from '@/components/Calendar';
import { LoginPrompt } from '@/components/LoginPrompt';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { departmentByKey } from '@/constants/departments';
import { border, colors, fonts } from '@/constants/theme';
import { agreementStatusLabel, formatTimeRange, hhmm } from '@/lib/agreements';
import { useSession } from '@/lib/auth';
import { isoDate, monthNames } from '@/lib/dates';
import { supabase } from '@/lib/supabase';
import type { ScheduleRow } from '@/lib/types';

const dayNames = ['Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lørdag', 'Søndag'];
const HOUR_PX = 52;

// Slut i minutter – går aftalen over midnat, vises den til midnat i ugevisningen
function endMinutes(start: number, end: string | null): number {
  if (!end) return start + 60;
  const [h, m] = end.split(':').map(Number);
  const e = (h ?? 0) * 60 + (m ?? 0);
  return e <= start ? 24 * 60 : e;
}

function mondayOf(d: Date) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/** Ugenummer efter ISO 8601 (som i danske kalendere) */
function weekNumber(d: Date) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

function colorFor(row: ScheduleRow) {
  return row.department ? departmentByKey[row.department].color : colors.ink;
}

// Personligt ugeskema med mine aftaler – som et skoleskema
export default function ScheduleScreen() {
  const router = useRouter();
  const { session } = useSession();
  const { width } = useWindowDimensions();
  const wide = width >= 760;
  const me = session?.user.id;

  const [weekStart, setWeekStart] = useState(() => mondayOf(new Date()));
  const [rows, setRows] = useState<ScheduleRow[]>([]);
  const [busyDays, setBusyDays] = useState<Set<string>>(new Set());
  const [nextNote, setNextNote] = useState('');
  const [picking, setPicking] = useState(false);

  const from = isoDate(weekStart);
  const to = isoDate(addDays(weekStart, 6));

  useFocusEffect(
    useCallback(() => {
      if (!me) return;
      let active = true;
      Promise.all([
        supabase.from('my_schedule').select('*').gte('date', from).lte('date', to).order('start_time', { nullsFirst: true }),
        supabase.from('availability_blocks').select('date').eq('profile_id', me).gte('date', from).lte('date', to),
      ]).then(([s, b]) => {
        if (!active) return;
        // Hver lektion i en serie er sin egen række – giv dem et unikt id
        setRows(((s.data as ScheduleRow[]) ?? []).map((x) => ({ ...x, id: x.lesson_count > 1 ? `${x.id}#${x.lesson_no}` : x.id, title: x.lesson_count > 1 ? `${x.title} (${x.lesson_no}/${x.lesson_count})` : x.title })));
        setBusyDays(new Set(((b.data as { date: string }[]) ?? []).map((x) => x.date)));
      });
      return () => {
        active = false;
      };
    }, [me, from, to]),
  );

  if (!session) {
    return (
      <Screen>
        <Text variant="h1" style={styles.title}>
          Min kalender
        </Text>
        <LoginPrompt title="Log ind for at se din kalender" text="Dine aftaler med dato og tidspunkt samles her i et ugeskema." />
      </Screen>
    );
  }

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const today = isoDate(new Date());
  const timed = rows.filter((r) => r.start_time);
  const untimed = rows.filter((r) => !r.start_time);

  // Vis mindst 8–22, men udvid hvis der er aftaler uden for
  let startHour = 8;
  let endHour = 22;
  for (const r of timed) {
    startHour = Math.min(startHour, Math.floor(minutes(r.start_time!) / 60));
    endHour = Math.max(endHour, Math.ceil(endMinutes(minutes(r.start_time!), r.end_time) / 60));
  }
  endHour = Math.min(endHour, 24);
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);

  const first = days[0]!;
  const last = days[6]!;
  const rangeLabel =
    first.getMonth() === last.getMonth()
      ? `${first.getDate()}.–${last.getDate()}. ${monthNames[first.getMonth()]} ${first.getFullYear()}`
      : `${first.getDate()}. ${monthNames[first.getMonth()]} – ${last.getDate()}. ${monthNames[last.getMonth()]}`;

  const open = (r: ScheduleRow) => router.push({ pathname: '/samtale/[id]', params: { id: r.conversation_id } });

  // Spring til ugen med den næste aftale fra i dag
  async function goToNext() {
    setNextNote('');
    const { data } = await supabase
      .from('my_schedule')
      .select('date')
      .gte('date', today)
      .in('status', ['proposed', 'accepted'])
      .order('date')
      .order('start_time', { nullsFirst: true })
      .limit(1);
    const next = (data as { date: string }[] | null)?.[0]?.date;
    if (!next) return setNextNote('Du har ingen kommende aftaler.');
    const [y, m, d] = next.split('-').map(Number);
    setWeekStart(mondayOf(new Date(y!, (m ?? 1) - 1, d ?? 1)));
  }

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.head}>
        <View>
          <Text variant="h1">Min kalender</Text>
          <Text variant="label" style={styles.week}>
            Uge {weekNumber(weekStart)} · {rangeLabel}
          </Text>
        </View>
        <View style={styles.nav}>
          <Button title="← Forrige uge" variant="ghost" size="sm" onPress={() => setWeekStart(addDays(weekStart, -7))} />
          <Button title="Denne uge" variant="ghost" size="sm" onPress={() => setWeekStart(mondayOf(new Date()))} />
          <Button title="Næste uge →" variant="ghost" size="sm" onPress={() => setWeekStart(addDays(weekStart, 7))} />
          <Button title="Næste aftale ⇥" size="sm" onPress={goToNext} />
          <Button title={picking ? 'Luk kalender' : '📅 Vælg dato'} variant="yellow" size="sm" onPress={() => setPicking((p) => !p)} />
        </View>
      </View>
      {/* Månedskalender: tryk på en dag for at springe til den uge */}
      {picking ? (
        <View style={styles.picker}>
          <Text variant="small">Tryk på en dag for at se den uge.</Text>
          <Calendar
            blocked={new Set()}
            allowPast
            onToggle={(iso) => {
              const [y, m, d] = iso.split('-').map(Number);
              setWeekStart(mondayOf(new Date(y!, (m ?? 1) - 1, d ?? 1)));
              setPicking(false);
            }}
          />
        </View>
      ) : null}
      {nextNote ? <Text variant="small">{nextNote}</Text> : null}
      <Text variant="small">Du får en påmindelse på mail dagen før en aftale. Det kan slås fra under Indstillinger og konto.</Text>

      {wide ? (
        <View style={styles.grid}>
          {/* Dage */}
          <View style={styles.row}>
            <View style={styles.gutter} />
            {days.map((d) => {
              const iso = isoDate(d);
              return (
                <View key={iso} style={[styles.dayHead, iso === today && styles.dayHeadToday]}>
                  <Text variant="label" color={iso === today ? colors.paper : colors.muted}>
                    {dayNames[(d.getDay() + 6) % 7]!.slice(0, 3)}
                  </Text>
                  <Text style={[styles.dayNum, iso === today && { color: colors.paper }]}>{d.getDate()}</Text>
                </View>
              );
            })}
          </View>

          {/* Hele dagen: aftaler uden tidspunkt + optagede dage */}
          <View style={[styles.row, styles.allDayRow]}>
            <View style={styles.gutter}>
              <Text variant="label" style={styles.gutterText}>
                Hele dagen
              </Text>
            </View>
            {days.map((d) => {
              const iso = isoDate(d);
              const items = untimed.filter((r) => r.date === iso);
              return (
                <View key={iso} style={styles.allDayCell}>
                  {busyDays.has(iso) ? (
                    <View style={styles.busy}>
                      <Text variant="label" color={colors.paper}>
                        Optaget
                      </Text>
                    </View>
                  ) : null}
                  {items.map((r) => (
                    <EventChip key={r.id} row={r} onPress={() => open(r)} />
                  ))}
                </View>
              );
            })}
          </View>

          {/* Timer */}
          <View style={styles.row}>
            <View style={styles.gutter}>
              {hours.map((h) => (
                <View key={h} style={[styles.hourLabel, { height: HOUR_PX }]}>
                  <Text variant="mono" style={styles.hourText}>
                    {String(h).padStart(2, '0')}:00
                  </Text>
                </View>
              ))}
            </View>
            {days.map((d) => {
              const iso = isoDate(d);
              const items = timed.filter((r) => r.date === iso);
              const lanes = layoutLanes(items);
              return (
                <View key={iso} style={[styles.dayCol, { height: hours.length * HOUR_PX }, iso === today && styles.dayColToday]}>
                  {hours.map((h) => (
                    <View key={h} style={[styles.hourLine, { top: (h - startHour) * HOUR_PX }]} />
                  ))}
                  {items.map((r) => {
                    const s = minutes(r.start_time!);
                    const e = endMinutes(s, r.end_time);
                    const lane = lanes.get(r.id)!;
                    return (
                      <Pressable
                        key={r.id}
                        onPress={() => open(r)}
                        style={[
                          styles.event,
                          {
                            top: ((s - startHour * 60) / 60) * HOUR_PX + 1,
                            height: Math.max(((e - s) / 60) * HOUR_PX - 2, 26),
                            left: `${(lane.index / lane.count) * 100}%`,
                            width: `${100 / lane.count}%`,
                            backgroundColor: r.status === 'proposed' ? colors.card : colorFor(r),
                            borderColor: colorFor(r),
                            borderStyle: r.status === 'proposed' ? 'dashed' : 'solid',
                          },
                        ]}>
                        <Text style={[styles.eventTitle, { color: r.status === 'proposed' ? colors.ink : colors.paper }]} numberOfLines={2}>
                          {r.title}
                        </Text>
                        <Text variant="mono" style={[styles.eventMeta, { color: r.status === 'proposed' ? colors.muted : colors.paper }]} numberOfLines={1}>
                          {hhmm(r.start_time)}
                          {r.end_time ? `–${hhmm(r.end_time)}` : ''} · {r.other_name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
          </View>
        </View>
      ) : (
        // Telefon: dag for dag
        <View style={styles.agenda}>
          {days.map((d) => {
            const iso = isoDate(d);
            const items = rows.filter((r) => r.date === iso);
            return (
              <View key={iso} style={styles.agendaDay}>
                <View style={[styles.agendaHead, iso === today && styles.agendaHeadToday]}>
                  <Text variant="label" color={iso === today ? colors.paper : colors.ink}>
                    {dayNames[(d.getDay() + 6) % 7]} {d.getDate()}. {monthNames[d.getMonth()]}
                  </Text>
                  {busyDays.has(iso) ? (
                    <Text variant="label" color={iso === today ? colors.yellow : colors.muted}>
                      Optaget
                    </Text>
                  ) : null}
                </View>
                {items.length === 0 ? (
                  <Text variant="small" style={styles.agendaEmpty}>
                    Ingen aftaler
                  </Text>
                ) : (
                  items.map((r) => (
                    <Pressable key={r.id} onPress={() => open(r)} style={[styles.agendaItem, { borderLeftColor: colorFor(r) }]}>
                      <Text variant="mono" style={styles.agendaTime}>
                        {r.start_time ? `${hhmm(r.start_time)}${r.end_time ? `–${hhmm(r.end_time)}` : ''}` : 'Hele dagen'}
                      </Text>
                      <View style={styles.flex}>
                        <Text style={styles.agendaTitle}>{r.title}</Text>
                        <Text variant="small">
                          {r.my_role === 'seller' ? 'Du udfører for' : 'Du køber af'} {r.other_name}
                          {r.status === 'proposed' ? ' · afventer svar' : ''}
                        </Text>
                      </View>
                    </Pressable>
                  ))
                )}
              </View>
            );
          })}
        </View>
      )}

      <View style={styles.legend}>
        <View style={[styles.swatch, { backgroundColor: colors.accent }]} />
        <Text variant="small">Aftalt</Text>
        <View style={[styles.swatch, { backgroundColor: colors.card, borderStyle: 'dashed' }]} />
        <Text variant="small">Afventer svar</Text>
        <View style={[styles.swatch, { backgroundColor: colors.ink }]} />
        <Text variant="small">Optaget dag</Text>
      </View>
      <Text variant="small">
        Aftaler kommer i kalenderen, når de har en dato. Giv dem et tidspunkt, når du laver aftalen i en samtale.{' '}
        <Text variant="small" style={styles.link} onPress={() => router.push('/profil/kalender')}>
          Markér optagede dage
        </Text>
      </Text>
    </Screen>
  );
}

// Aftaler, der overlapper, deles om bredden i hver sin bane
function layoutLanes(items: ScheduleRow[]) {
  const sorted = [...items].sort((a, b) => minutes(a.start_time!) - minutes(b.start_time!));
  const result = new Map<string, { index: number; count: number }>();
  let group: { row: ScheduleRow; lane: number; end: number }[] = [];
  let groupEnd = -1;

  const flush = () => {
    const count = Math.max(1, ...group.map((g) => g.lane + 1));
    for (const g of group) result.set(g.row.id, { index: g.lane, count });
    group = [];
  };

  for (const r of sorted) {
    const s = minutes(r.start_time!);
    const e = endMinutes(s, r.end_time);
    if (s >= groupEnd) flush();
    const used = new Set(group.filter((g) => g.end > s).map((g) => g.lane));
    let lane = 0;
    while (used.has(lane)) lane++;
    group.push({ row: r, lane, end: e });
    groupEnd = Math.max(groupEnd, e);
  }
  flush();
  return result;
}

function EventChip({ row, onPress }: { row: ScheduleRow; onPress: () => void }) {
  const c = colorFor(row);
  const proposed = row.status === 'proposed';
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={`${row.title}, ${agreementStatusLabel[row.status]}`}
      style={[styles.chip, { borderColor: c, backgroundColor: proposed ? colors.card : c, borderStyle: proposed ? 'dashed' : 'solid' }]}>
      <Text style={[styles.chipText, { color: proposed ? colors.ink : colors.paper }]} numberOfLines={1}>
        {row.title}
      </Text>
      {formatTimeRange(row.start_time, row.end_time) ? null : (
        <Text variant="mono" style={[styles.chipMeta, { color: proposed ? colors.muted : colors.paper }]} numberOfLines={1}>
          {row.other_name}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  picker: { maxWidth: 420, gap: 8, borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, padding: 12 },
  flex: { flex: 1 },
  content: { gap: 16 },
  title: { marginBottom: 16 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' },
  week: { marginTop: 6 },
  nav: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, flexShrink: 1 },

  grid: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card },
  row: { flexDirection: 'row' },
  gutter: { width: 64, borderRightWidth: 1, borderRightColor: colors.soft },
  gutterText: { fontSize: 10, padding: 6 },
  dayHead: { flex: 1, alignItems: 'center', paddingVertical: 8, borderLeftWidth: 1, borderLeftColor: colors.soft, borderBottomWidth: border, borderBottomColor: colors.ink },
  dayHeadToday: { backgroundColor: colors.ink },
  dayNum: { fontFamily: fonts.condensed, fontSize: 24, lineHeight: 26 },
  allDayRow: { borderBottomWidth: border, borderBottomColor: colors.ink, minHeight: 44 },
  allDayCell: { flex: 1, padding: 4, gap: 4, borderLeftWidth: 1, borderLeftColor: colors.soft },
  busy: { backgroundColor: colors.ink, paddingHorizontal: 6, paddingVertical: 3 },
  hourLabel: { justifyContent: 'flex-start', paddingTop: 2, paddingRight: 6, alignItems: 'flex-end' },
  hourText: { fontSize: 11, color: colors.muted },
  dayCol: { flex: 1, position: 'relative', borderLeftWidth: 1, borderLeftColor: colors.soft },
  dayColToday: { backgroundColor: '#efe9dd' },
  hourLine: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: colors.soft },
  event: { position: 'absolute', borderWidth: 2, padding: 5, overflow: 'hidden' },
  eventTitle: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 16 },
  eventMeta: { fontSize: 10, marginTop: 2 },
  chip: { borderWidth: 2, paddingHorizontal: 6, paddingVertical: 3 },
  chipText: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 15 },
  chipMeta: { fontSize: 10 },

  agenda: { gap: 12 },
  agendaDay: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card },
  agendaHead: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.soft },
  agendaHeadToday: { backgroundColor: colors.ink },
  agendaEmpty: { padding: 12 },
  agendaItem: { flexDirection: 'row', gap: 12, padding: 12, borderLeftWidth: 6, borderBottomWidth: 1, borderBottomColor: colors.soft },
  agendaTime: { width: 86, fontSize: 12, color: colors.muted },
  agendaTitle: { fontFamily: fonts.bold },

  legend: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  swatch: { width: 14, height: 14, borderWidth: 1, borderColor: colors.ink, marginLeft: 6 },
  link: { textDecorationLine: 'underline', color: colors.ink },
});
