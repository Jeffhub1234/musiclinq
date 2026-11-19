import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';
import { isoDate, monthNames, todayIso, weekdayShort } from '@/lib/dates';

import { Text } from './Text';

type Props = {
  /** Optagede datoer som YYYY-MM-DD */
  blocked: Set<string>;
  /** Når der tappes på en dag (kun hvis man må redigere) */
  onToggle?: (iso: string) => void;
  /** Bruges som datovælger: gamle dage kan også vælges */
  allowPast?: boolean;
};

// Måned for måned. Alle dage er ledige, medmindre de er markeret optaget.
export function Calendar({ blocked, onToggle, allowPast }: Props) {
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const today = todayIso();

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  // Mandag først
  const offset = (first.getDay() + 6) % 7;

  const cells: (Date | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <View style={styles.box}>
      <View style={styles.head}>
        <Pressable onPress={() => setCursor(new Date(year, month - 1, 1))} accessibilityLabel="Forrige måned" style={styles.nav}>
          <Text style={styles.navText}>←</Text>
        </Pressable>
        <Text variant="h3" style={styles.month}>
          {monthNames[month]} {year}
        </Text>
        <Pressable onPress={() => setCursor(new Date(year, month + 1, 1))} accessibilityLabel="Næste måned" style={styles.nav}>
          <Text style={styles.navText}>→</Text>
        </Pressable>
      </View>

      <View style={styles.row}>
        {weekdayShort.map((w, i) => (
          <Text key={i} variant="label" center style={styles.cell}>
            {w}
          </Text>
        ))}
      </View>

      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={styles.row}>
          {cells.slice(r * 7, r * 7 + 7).map((date, i) => {
            if (!date) return <View key={i} style={styles.cell} />;
            const iso = isoDate(date);
            const isBlocked = blocked.has(iso);
            const past = iso < today;
            const editable = !!onToggle && (allowPast || !past);
            return (
              <Pressable
                key={i}
                disabled={!editable}
                onPress={() => onToggle?.(iso)}
                accessibilityLabel={`${date.getDate()}. ${monthNames[month]}${isBlocked ? ', optaget' : ''}`}
                style={[styles.cell, styles.day, isBlocked && styles.dayBlocked, past && styles.dayPast, iso === today && styles.dayToday]}>
                <Text style={[styles.dayText, isBlocked && styles.dayTextBlocked, past && styles.dayTextPast]}>{date.getDate()}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}

      <View style={styles.legend}>
        <View style={[styles.swatch, { backgroundColor: colors.card }]} />
        <Text variant="small">Ledig</Text>
        <View style={[styles.swatch, { backgroundColor: colors.ink }]} />
        <Text variant="small">Optaget</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, padding: 12, gap: 4 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  month: { textTransform: 'capitalize' },
  nav: { borderWidth: border, borderColor: colors.ink, width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  navText: { fontSize: 18, lineHeight: 22 },
  row: { flexDirection: 'row', gap: 4 },
  cell: { flex: 1, minHeight: 36, alignItems: 'center', justifyContent: 'center' },
  day: { borderWidth: 1, borderColor: colors.soft },
  dayBlocked: { backgroundColor: colors.ink, borderColor: colors.ink },
  dayPast: { opacity: 0.4 },
  dayToday: { borderColor: colors.accent, borderWidth: 2 },
  dayText: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 18 },
  dayTextBlocked: { color: colors.paper },
  dayTextPast: { color: colors.muted },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  swatch: { width: 14, height: 14, borderWidth: 1, borderColor: colors.ink, marginLeft: 8 },
});
