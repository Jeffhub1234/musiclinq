import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { PageHead } from '@/components/PageHead';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { departments } from '@/constants/departments';
import { border, colors, fonts, narrowWidth, pagePadding } from '@/constants/theme';
import type { ListingType } from '@/lib/types';

// Første skridt: vælg afdeling. Hver afdeling har sin egen opret-side.
export default function PickDepartmentScreen() {
  const router = useRouter();
  const { type } = useLocalSearchParams<{ type?: ListingType }>();

  return (
    <Screen contentStyle={styles.content}>
      <PageHead title="Opret nyt opslag" back="/profil/opslag" backLabel="Mine opslag" />
      <Text variant="lead" style={styles.lead}>
        Hvilken afdeling skal opslaget ligge i?
      </Text>
      <View style={styles.list}>
        {departments.map((d) => (
          <Pressable
            key={d.key}
            accessibilityRole="link"
            onPress={() => router.push({ pathname: '/profil/opslag/ny/[dept]', params: { dept: d.key, ...(type ? { type } : {}) } })}
            style={({ pressed }) => [styles.row, { backgroundColor: d.color }, pressed && styles.pressed]}>
            <View style={styles.flex}>
              <Text style={styles.name}>{d.name}</Text>
              <Text style={styles.sub}>
                {d.form.offer.label} · {d.form.request.label}
              </Text>
            </View>
            <Text style={styles.arrow}>→</Text>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { maxWidth: narrowWidth + pagePadding * 2 },
  lead: { marginBottom: 16 },
  list: { borderWidth: border, borderColor: colors.ink, gap: border, backgroundColor: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 18 },
  pressed: { opacity: 0.9 },
  flex: { flex: 1, gap: 4 },
  name: { fontFamily: fonts.display, textTransform: 'uppercase', color: colors.paper, fontSize: 36, lineHeight: 34 },
  sub: { fontFamily: fonts.semibold, color: colors.paper, fontSize: 14, lineHeight: 18, opacity: 0.92 },
  arrow: { fontFamily: fonts.display, color: colors.paper, fontSize: 32, lineHeight: 36 },
});
