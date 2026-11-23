import { usePathname, useRouter } from 'expo-router';
import { Platform, Pressable, StyleSheet, useWindowDimensions } from 'react-native';

import { border, colors, fonts, webBadgeSpace } from '@/constants/theme';

import { Text } from './Text';

// Lille knap nederst til højre på computer: ønsker og idéer – uden at fylde i menuen
export function FeedbackFab() {
  const router = useRouter();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  // Kun på computer (på telefonen ligger den i bundmenuen) og ikke på selve siden
  if (Platform.OS !== 'web' || width < 700 || pathname === '/feedback') return null;
  return (
    <Pressable
      onPress={() => router.push('/feedback')}
      accessibilityRole="link"
      accessibilityLabel="Ønsker og idéer"
      style={({ hovered }: { hovered?: boolean }) => [styles.fab, hovered && styles.hover]}>
      <Text style={styles.text}>💡 Ønsker & idéer</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'fixed' as 'absolute',
    right: 20,
    bottom: 20 + webBadgeSpace,
    zIndex: 50,
    backgroundColor: colors.yellow,
    borderWidth: border,
    borderColor: colors.ink,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
    shadowColor: colors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 0,
  },
  hover: { transform: [{ translateY: -2 }] },
  text: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
});
