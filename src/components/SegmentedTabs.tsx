import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { border, colors } from '@/constants/theme';

import { Text } from './Text';

export type Segment<K extends string> = { key: K; label: string; count?: number };

export function SegmentedTabs<K extends string>({
  segments,
  value,
  onChange,
  wrap,
}: {
  segments: Segment<K>[];
  value: K;
  onChange: (key: K) => void;
  /** Læg valgene på flere linjer i stedet for at scrolle sidelæns (til lange tekster) */
  wrap?: boolean;
}) {
  const items = segments.map((s) => {
    const active = s.key === value;
    return (
      <Pressable key={s.key} onPress={() => onChange(s.key)} accessibilityRole="tab" accessibilityState={{ selected: active }}>
        <View style={[styles.tab, active && styles.tabActive]}>
          <Text variant="label" color={active ? colors.paper : colors.ink}>
            {s.label}
            {s.count !== undefined ? ` · ${s.count}` : ''}
          </Text>
        </View>
      </Pressable>
    );
  });
  if (wrap) return <View style={[styles.row, styles.wrap]}>{items}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.row}>
      {items}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  row: { flexDirection: 'row', gap: 8, paddingBottom: 2 },
  wrap: { flexWrap: 'wrap' },
  tab: { borderWidth: border, borderColor: colors.ink, paddingVertical: 8, paddingHorizontal: 14 },
  tabActive: { backgroundColor: colors.ink },
});
