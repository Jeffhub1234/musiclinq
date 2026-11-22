import { StyleSheet, View } from 'react-native';

import { colors } from '@/constants/theme';

/** Blå = mig, gul = den anden. Bruges i hele samtalen og i aftaleformularen. */
export const ME_COLOR = colors.accent;
export const OTHER_COLOR = colors.yellow;

// Lille rund prik, der viser, hvem noget er fra
export function WhoDot({ mine, light }: { mine: boolean; light?: boolean }) {
  return <View style={[styles.dot, { backgroundColor: mine ? ME_COLOR : OTHER_COLOR }, light && styles.light]} />;
}

const styles = StyleSheet.create({
  dot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1, borderColor: colors.ink },
  /** På mørk baggrund */
  light: { borderColor: colors.paper },
});
