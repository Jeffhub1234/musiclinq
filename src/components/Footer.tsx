import { usePathname, useRouter } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { colors, fonts, maxWidth, pagePadding } from '@/constants/theme';

import { Text } from './Text';

// Stort MUSICLINQ-logo på tværs af bunden + copyright
export function Footer({ flush }: { flush?: boolean } = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const inner = Math.min(width, maxWidth + pagePadding * 2) - pagePadding * 2;
  // Logoet i bunden: tydeligt, men ikke dominerende (ca. en tredjedel af bredden)
  const size = Math.max(40, Math.min(110, Math.floor(inner / 12)));

  return (
    <View style={[styles.footer, flush && styles.flush]}>
      <View style={styles.inner}>
        <Text style={[styles.logo, { fontSize: size, lineHeight: Math.round(size * 1.05), paddingTop: Math.round(size * 0.04) }]} numberOfLines={1}>
          Musiclinq
        </Text>
        <View style={styles.bottom}>
          <Text variant="label" color={colors.soft}>
            © 2026 Musiclinq ·{' '}
            <Text variant="label" color={colors.soft} style={styles.link} onPress={() => router.push('/privatliv')}>
              Privatlivspolitik
            </Text>
            {' · '}
            <Text variant="label" color={colors.soft} style={styles.link} onPress={() => router.push({ pathname: '/feedback', params: { fra: pathname, type: 'fejl' } })}>
              Rapportér en fejl
            </Text>
          </Text>
          <Text variant="label" color={colors.yellow}>
            ● Find den musiker du mangler
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { backgroundColor: colors.ink, marginTop: 56, paddingTop: 28, paddingBottom: 24 },
  inner: { width: '100%', maxWidth: maxWidth + pagePadding * 2, alignSelf: 'center', paddingHorizontal: pagePadding },
  logo: { fontFamily: fonts.display, textTransform: 'uppercase', color: colors.paper, letterSpacing: -1 },
  link: { textDecorationLine: 'underline' },
  flush: { marginTop: 0 },
  bottom: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 14, borderTopWidth: 1, borderTopColor: colors.inkLine, paddingTop: 12 },
});
