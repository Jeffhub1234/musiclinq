import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';

import { Text } from './Text';

type Props = TextInputProps & {
  label?: string;
  hint?: string;
  error?: string;
  /** Lys tekst/streg til mørke flader */
  onDark?: boolean;
  /** Adgangskodefelt med en "Vis"-knap */
  password?: boolean;
};

// Som landingssidens felter: kun en streg under, boks når det er flere linjer
export function Input({ label, hint, error, onDark, multiline, style, password, ...rest }: Props) {
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const ink = onDark ? colors.paper : colors.ink;
  const lineColor = error ? colors.danger : focused ? colors.accent : ink;

  return (
    <View style={styles.wrap}>
      {label ? (
        <Text variant="label" color={onDark ? colors.soft : colors.muted} style={styles.label}>
          {label}
        </Text>
      ) : null}
      <View style={styles.row}>
      <TextInput
        placeholderTextColor={colors.placeholder}
        {...rest}
        secureTextEntry={password ? !visible : rest.secureTextEntry}
        multiline={multiline}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={[
          styles.input,
          { color: ink, borderColor: lineColor },
          multiline ? styles.multiline : styles.single,
          // Fjerner browserens blå ramme på web
          { outlineStyle: 'none' } as object,
          styles.flex,
          style,
        ]}
      />
      {password ? (
        <Pressable onPress={() => setVisible((v) => !v)} style={[styles.eye, { borderColor: lineColor }]} accessibilityRole="button" accessibilityLabel={visible ? 'Skjul adgangskode' : 'Vis adgangskode'}>
          <Text variant="label" color={ink}>
            {visible ? 'Skjul' : 'Vis'}
          </Text>
        </Pressable>
      ) : null}
      </View>
      {error ? (
        <Text variant="small" color={colors.danger} style={styles.hint}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="small" color={onDark ? colors.soft : colors.muted} style={styles.hint}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  flex: { flex: 1 },
  eye: { borderBottomWidth: border, justifyContent: 'center', paddingHorizontal: 8 },
  label: {},
  input: {
    fontFamily: fonts.regular,
    fontSize: 17,
    backgroundColor: 'transparent',
    borderRadius: 0,
  },
  single: {
    borderBottomWidth: border,
    paddingVertical: 8,
    paddingHorizontal: 0,
    minHeight: 44,
  },
  multiline: {
    borderWidth: border,
    padding: 10,
    minHeight: 96,
    textAlignVertical: 'top',
  },
  hint: { marginTop: 2 },
});
