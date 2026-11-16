import { StyleSheet, View, type ViewProps } from 'react-native';

import { border, colors } from '@/constants/theme';

type Props = ViewProps & {
  /** Blå offset-skygge som tilmeldingsboksen på forsiden */
  shadow?: boolean;
  dark?: boolean;
  padding?: number;
};

export function Card({ shadow, dark, padding = 24, style, children, ...rest }: Props) {
  return (
    <View style={[styles.outer, shadow && styles.outerShadow, style]} {...rest}>
      {shadow ? <View style={styles.shadow} /> : null}
      <View
        style={[
          styles.card,
          { padding },
          dark && { backgroundColor: colors.ink, borderColor: colors.ink },
        ]}>
        {children}
      </View>
    </View>
  );
}

const offset = 8;

const styles = StyleSheet.create({
  outer: { position: 'relative' },
  outerShadow: { marginRight: offset, marginBottom: offset },
  shadow: {
    position: 'absolute',
    top: offset,
    left: offset,
    right: -offset,
    bottom: -offset,
    backgroundColor: colors.accent,
  },
  card: {
    backgroundColor: colors.card,
    borderWidth: border,
    borderColor: colors.ink,
  },
});
