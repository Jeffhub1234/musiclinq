import { Pressable, StyleSheet, View } from 'react-native';

import { colors } from '@/constants/theme';

import { Text } from './Text';

// Viser eller vælger 1–5 stjerner
export function Stars({ value, onChange, size = 22 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  return (
    <View style={styles.row} accessibilityRole={onChange ? 'adjustable' : undefined} accessibilityLabel={`${value} af 5 stjerner`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const star = (
          <Text style={{ fontSize: size, lineHeight: size + 4, color: n <= value ? colors.ink : colors.soft }}>★</Text>
        );
        return onChange ? (
          <Pressable key={n} onPress={() => onChange(n)} hitSlop={4} accessibilityLabel={`${n} stjerner`}>
            {star}
          </Pressable>
        ) : (
          <View key={n}>{star}</View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 2 } });
