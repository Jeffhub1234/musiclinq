import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';
import { isoDate, monthNames, todayIso, weekdayShort } from '@/lib/dates';

import { Text } from './Text';

/** Dage, der skal have en lille prik – fx hvor den anden har en aftale */
export type CalendarMark = { dates: Set<string>; color: string; label: string };

type Props = {
  /** Den valgte dag (YYYY-MM-DD) */
  value?: string;
  onSelect?: (iso: string) => void;
  /** Gamle dage kan også vælges */
  allowPast?: boolean;
  marks?: CalendarMark[];
};

// Månedskalender i Musiclinqs stil – bruges som datovælger
export function Calendar({ value, onSelect, allowPast, marks = [] }: Props) {
  const [cursor, setCursor] = useState(() => {
    const [y, m] = /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') ? value!.split('-').map(Number) : [];
    const d = new Date();
    return new Date(y ?? d.getFullYear(), (m ?? d.getMonth() + 1) - 1, 1);
  });
  const today = todayIso();

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  // Mandag først
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const cells: (Date | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);

  // Man kan ikke bladre tilbage til måneder, der er helt overståede
  const now = new Date();
  const canGoBack = allowPast || year > now.getFullYear() || (year === now.getFullYear() && month > now.getMonth());

  return (
    <View style={styles.box}>
      <View style={styles.head}>
        <Pressable
          onPress={() => setCursor(new Date(year, month - 1, 1))}
          disabled={!canGoBack}
          accessibilityLabel="Forrige måned"
          style={[styles.nav, !canGoBack && styles.navOff]}>
          <Text style={styles.navText}>‹</Text>
        </Pressable>
        <Text style={styles.month}>
          {monthNames[month]} {year}
        </Text>
        <Pressable onPress={() => setCursor(new Date(year, month + 1, 1))} accessibilityLabel="Næste måned" style={styles.nav}>
          <Text style={styles.navText}>›</Text>
        </Pressable>
      </View>

      {marks.length ? (
        <View style={styles.legend}>
          {marks.map((m) => (
            <View key={m.label} style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: m.color }]} />
              <Text variant="small">{m.label}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <View style={styles.row}>
        {weekdayShort.map((w, i) => (
          <Text key={i} variant="label" center style={styles.weekday}>
            {w}
          </Text>
        ))}
      </View>

      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={styles.row}>
          {cells.slice(r * 7, r * 7 + 7).map((date, i) => {
            if (!date) return <View key={i} style={styles.cell} />;
            const iso = isoDate(date);
            const past = iso < today && !allowPast;
            const selected = iso === value;
            const dots = marks.filter((m) => m.dates.has(iso));
            return (
              <Pressable
                key={i}
                disabled={past || !onSelect}
                onPress={() => onSelect?.(iso)}
                accessibilityLabel={`${date.getDate()}. ${monthNames[month]}${dots.length ? ', ' + dots.map((d) => d.label).join(', ') : ''}`}
                style={({ hovered }: { hovered?: boolean }) => [
                  styles.cell,
                  styles.day,
                  hovered && !past && !selected && styles.dayHover,
                  iso === today && styles.dayToday,
                  selected && styles.daySelected,
                ]}>
                <Text style={[styles.dayText, past && styles.dayTextPast, selected && styles.dayTextSelected]}>{date.getDate()}</Text>
                <View style={styles.dots}>
                  {dots.map((d) => (
                    <View key={d.label} style={[styles.dot, { backgroundColor: d.color }, selected && { borderColor: colors.paper }]} />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}

    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, padding: 12, gap: 4, maxWidth: 360 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  month: { fontFamily: fonts.condensed, fontSize: 22, lineHeight: 26, textTransform: 'capitalize' },
  nav: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  navOff: { opacity: 0.25 },
  navText: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 28 },
  row: { flexDirection: 'row', gap: 2 },
  weekday: { flex: 1, paddingVertical: 4 },
  cell: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' },
  day: { borderWidth: 2, borderColor: 'transparent' },
  dayHover: { borderColor: colors.ink },
  dayToday: { borderColor: colors.accent },
  daySelected: { backgroundColor: colors.ink, borderColor: colors.ink },
  dayText: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 18, color: colors.ink },
  dayTextPast: { color: colors.soft },
  dayTextSelected: { color: colors.paper, fontFamily: fonts.bold },
  dots: { flexDirection: 'row', gap: 3, height: 8, marginTop: 3 },
  dot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1, borderColor: colors.ink },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4, marginBottom: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
