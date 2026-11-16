import { Pressable, StyleSheet, View } from 'react-native';

import { border, colors } from '@/constants/theme';

import { Text } from './Text';

type Props = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** Lys variant til mørke flader */
  light?: boolean;
  color?: string;
};

// Små mono-etiketter som på landingssiden – kan vælges til/fra
export function Chip({ label, selected, onPress, light, color }: Props) {
  const ink = light ? colors.paper : colors.ink;
  const bg = selected ? ink : 'transparent';
  const fg = selected ? (light ? colors.ink : colors.paper) : (color ?? ink);
  const inner = (
    <View style={[styles.chip, { borderColor: color ?? ink, backgroundColor: bg }]}>
      <Text variant="label" color={fg}>
        {label}
      </Text>
    </View>
  );
  if (!onPress) return inner;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!selected }}>
      {inner}
    </Pressable>
  );
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

const styles = StyleSheet.create({
  chip: { borderWidth: border, paddingVertical: 6, paddingHorizontal: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
