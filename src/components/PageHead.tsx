import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { border, colors } from '@/constants/theme';

import { Text } from './Text';

// Overskrift med tilbage-link, til undersider
export function PageHead({ title, back = '/mig', backLabel = 'Min profil', right }: { title: string; back?: string; backLabel?: string; right?: React.ReactNode }) {
  const router = useRouter();
  return (
    <View style={styles.wrap}>
      <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace(back as never))} accessibilityRole="link">
        <Text variant="label" style={styles.back}>
          ← {backLabel}
        </Text>
      </Pressable>
      <View style={styles.row}>
        <Text variant="h1" style={styles.title}>
          {title}
        </Text>
        {right}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderBottomWidth: border, borderBottomColor: colors.ink, paddingBottom: 12, marginBottom: 20 },
  back: { marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
  title: { flexShrink: 1 },
});
