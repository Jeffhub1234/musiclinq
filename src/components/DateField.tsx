import Feather from '@expo/vector-icons/Feather';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';
import { monthNames } from '@/lib/dates';

import { Calendar, type CalendarMark } from './Calendar';
import { Text } from './Text';

const weekdays = ['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'];

/** "Torsdag 4. december 2026" */
function longDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const w = weekdays[new Date(y!, (m ?? 1) - 1, d ?? 1).getDay()]!;
  return `${w[0]!.toUpperCase()}${w.slice(1)} ${d}. ${monthNames[(m ?? 1) - 1]} ${y}`;
}

// Datovælger: et felt med datoen skrevet ud – tryk for at folde en månedskalender ud. Samme på web og telefon.
export function DateField({
  label,
  value,
  onChange,
  marks,
  optional,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  /** Prikker i kalenderen, fx dage hvor den anden har en aftale */
  marks?: CalendarMark[];
  /** Vis "Ryd", så man kan fjerne datoen igen */
  optional?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(value);

  return (
    <View style={styles.field}>
      <Text variant="label">{label}</Text>
      <View style={styles.row}>
        <Pressable
          onPress={() => setOpen((o) => !o)}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${valid ? longDate(value) : 'ingen dato valgt'}`}
          style={({ hovered }: { hovered?: boolean }) => [styles.trigger, (hovered || open) && styles.triggerActive]}>
          <Feather name="calendar" size={18} color={colors.ink} />
          <Text style={[styles.value, !valid && styles.placeholder]}>{valid ? longDate(value) : 'Vælg en dato'}</Text>
          <Feather name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.ink} />
        </Pressable>
        {optional && valid ? (
          <Pressable onPress={() => onChange('')} hitSlop={8}>
            <Text variant="mono" style={styles.clear}>
              Ryd
            </Text>
          </Pressable>
        ) : null}
      </View>
      {open ? (
        <Calendar
          value={valid ? value : undefined}
          marks={marks}
          onSelect={(iso) => {
            onChange(iso);
            setOpen(false);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: border,
    borderColor: colors.ink,
    backgroundColor: colors.card,
    paddingVertical: 10,
    paddingHorizontal: 12,
    minWidth: 260,
    maxWidth: 360,
  },
  triggerActive: { backgroundColor: colors.paper },
  value: { flex: 1, fontFamily: fonts.medium, fontSize: 16, lineHeight: 22, color: colors.ink },
  placeholder: { color: colors.muted, fontFamily: fonts.regular },
  clear: { textDecorationLine: 'underline' },
});
