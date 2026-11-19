import { Platform, StyleSheet, TextInput, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';
import { formatDateDa, todayIso } from '@/lib/dates';

import { Text } from './Text';

// Datovælger: browserens egen på web, tekstfelt (ÅÅÅÅ-MM-DD) på telefonen. Kun dage fra i dag.
export function DateField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  if (Platform.OS === 'web') {
    return (
      <View style={styles.field}>
        <Text variant="label">{label}</Text>
        <input
          type="date"
          value={value}
          min={todayIso()}
          onChange={(e: { target: { value: string } }) => onChange(e.target.value)}
          style={{ font: 'inherit', fontSize: 17, padding: 8, border: `${border}px solid ${colors.ink}`, background: 'transparent', color: colors.ink, maxWidth: 240 }}
        />
        {value ? <Text variant="small">{formatDateDa(value)}</Text> : null}
      </View>
    );
  }
  return (
    <View style={styles.field}>
      <Text variant="label">{label}</Text>
      <TextInput
        value={value}
        onChangeText={(t) => onChange(t.replace(/[^0-9-]/g, '').slice(0, 10))}
        placeholder="ÅÅÅÅ-MM-DD"
        placeholderTextColor={colors.placeholder}
        keyboardType="numbers-and-punctuation"
        style={styles.input}
      />
      {/^\d{4}-\d{2}-\d{2}$/.test(value) ? <Text variant="small">{formatDateDa(value)}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  input: { borderBottomWidth: border, borderColor: colors.ink, fontFamily: fonts.regular, fontSize: 17, paddingVertical: 8, color: colors.ink, maxWidth: 240 },
});
