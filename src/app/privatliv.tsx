import { StyleSheet, View } from 'react-native';

import { PageHead } from '@/components/PageHead';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { PRIVACY_UPDATED, privacyIntro, privacySections } from '@/constants/privacy';
import { narrowWidth, pagePadding } from '@/constants/theme';

// Privatlivspolitik for selve platformen. Teksten ligger i constants/privacy.ts (samme tekst som privatlivspolitik.txt).
export default function PrivacyScreen() {
  return (
    <Screen contentStyle={styles.content}>
      <PageHead title="Privatlivspolitik" back="/" backLabel="Forside" />
      <Text variant="label">Senest opdateret {PRIVACY_UPDATED}</Text>
      <Text>{privacyIntro}</Text>

      {privacySections.map((s) => (
        <View key={s.title} style={styles.section}>
          <Text variant="h3">{s.title}</Text>
          {s.blocks.map((b, i) =>
            'p' in b ? (
              <Text key={i}>{b.p}</Text>
            ) : (
              <View key={i} style={styles.list}>
                {b.list.map((item) => (
                  <View key={item} style={styles.bullet}>
                    <Text>•</Text>
                    <Text style={styles.flex}>{item}</Text>
                  </View>
                ))}
              </View>
            ),
          )}
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { maxWidth: narrowWidth + pagePadding * 2, gap: 18 },
  section: { gap: 8 },
  list: { gap: 6 },
  bullet: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
});
