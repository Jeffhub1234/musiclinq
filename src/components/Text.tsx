import { StyleSheet, Text as RNText, type TextProps, type TextStyle } from 'react-native';

import { colors, fonts } from '@/constants/theme';

export type TextVariant =
  | 'display' // kæmpe overskrift som på forsiden
  | 'h1'
  | 'h2'
  | 'h3'
  | 'lead'
  | 'body'
  | 'small'
  | 'label' // mono, uppercase, lille – til felter og eyebrows
  | 'mono';

type Props = TextProps & {
  variant?: TextVariant;
  color?: string;
  center?: boolean;
};

export function Text({ variant = 'body', color, center, style, ...rest }: Props) {
  return (
    <RNText
      {...rest}
      style={[
        styles.base,
        styles[variant],
        color ? { color } : null,
        center ? { textAlign: 'center' } : null,
        style,
      ]}
    />
  );
}

const upper: TextStyle = { textTransform: 'uppercase' };

const styles = StyleSheet.create({
  base: { color: colors.ink, fontFamily: fonts.regular, fontSize: 17, lineHeight: 24 },
  display: {
    ...upper,
    fontFamily: fonts.display,
    fontSize: 64,
    lineHeight: 56,
    letterSpacing: -0.5,
  },
  h1: { ...upper, fontFamily: fonts.display, fontSize: 44, lineHeight: 40 },
  h2: { ...upper, fontFamily: fonts.condensed, fontSize: 30, lineHeight: 30 },
  h3: { fontFamily: fonts.condensed, fontSize: 24, lineHeight: 26 },
  lead: { fontSize: 19, lineHeight: 27 },
  body: {},
  small: { fontSize: 14, lineHeight: 20, color: colors.muted },
  label: {
    ...upper,
    fontFamily: fonts.mono,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.8,
    color: colors.muted,
  },
  mono: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 18 },
});
