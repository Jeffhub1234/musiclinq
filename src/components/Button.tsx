import { ActivityIndicator, Pressable, StyleSheet, type PressableProps, type ViewStyle } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';

import { Text } from './Text';

type Variant = 'primary' | 'accent' | 'yellow' | 'ghost' | 'ghostLight' | 'danger';
type Size = 'md' | 'sm';

type Props = Omit<PressableProps, 'style' | 'children'> & {
  title: string;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  full?: boolean;
  style?: ViewStyle;
};

// Samme udtryk som landingssidens .btn: hårde kanter, 2 px streg, uppercase
export function Button({
  title,
  variant = 'primary',
  size = 'md',
  loading,
  full,
  disabled,
  style,
  ...rest
}: Props) {
  const look = looks[variant];
  const off = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={off}
      {...rest}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.base,
        size === 'sm' && styles.sm,
        { backgroundColor: look.bg, borderColor: look.border },
        (pressed || hovered) && { backgroundColor: look.hoverBg, borderColor: look.hoverBorder },
        full && { alignSelf: 'stretch' },
        off && { opacity: 0.6 },
        style,
      ]}>
      {({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) =>
        loading ? (
          <ActivityIndicator color={pressed || hovered ? look.hoverText : look.text} />
        ) : (
          <Text
            style={[styles.text, size === 'sm' && styles.textSm]}
            color={pressed || hovered ? look.hoverText : look.text}>
            {title}
          </Text>
        )
      }
    </Pressable>
  );
}

const looks: Record<
  Variant,
  { bg: string; border: string; text: string; hoverBg: string; hoverBorder: string; hoverText: string }
> = {
  primary: {
    bg: colors.ink,
    border: colors.ink,
    text: colors.paper,
    hoverBg: colors.accent,
    hoverBorder: colors.accent,
    hoverText: colors.paper,
  },
  accent: {
    bg: colors.accent,
    border: colors.accent,
    text: colors.paper,
    hoverBg: colors.ink,
    hoverBorder: colors.ink,
    hoverText: colors.paper,
  },
  yellow: {
    bg: colors.yellow,
    border: colors.ink,
    text: colors.ink,
    hoverBg: colors.ink,
    hoverBorder: colors.ink,
    hoverText: colors.yellow,
  },
  ghost: {
    bg: 'transparent',
    border: colors.ink,
    text: colors.ink,
    hoverBg: colors.ink,
    hoverBorder: colors.ink,
    hoverText: colors.paper,
  },
  // Til at annullere og afvise – tydelig, men ikke en hovedhandling
  danger: {
    bg: 'transparent',
    border: colors.danger,
    text: colors.danger,
    hoverBg: colors.danger,
    hoverBorder: colors.danger,
    hoverText: colors.paper,
  },
  // Til mørke flader
  ghostLight: {
    bg: 'transparent',
    border: colors.paper,
    text: colors.paper,
    hoverBg: colors.paper,
    hoverBorder: colors.paper,
    hoverText: colors.ink,
  },
};

const styles = StyleSheet.create({
  base: {
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: border,
    paddingVertical: 13,
    paddingHorizontal: 24,
    minHeight: 52,
  },
  sm: { paddingVertical: 8, paddingHorizontal: 14, minHeight: 40 },
  text: {
    fontFamily: fonts.condensedBold,
    fontSize: 20,
    lineHeight: 24,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  textSm: { fontSize: 16, lineHeight: 20 },
});
