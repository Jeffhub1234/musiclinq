import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { departments } from '@/constants/departments';
import { border, colors } from '@/constants/theme';

// Pladsholder til etape 3 (søgning og filtre på tværs af opslag)
export default function ListingsScreen() {
  return (
    <Screen>
      <Text variant="h1">Opslag</Text>
      <Text style={styles.text}>Vælg en afdeling for at se opslag. Søgning på tværs kommer snart.</Text>
      <View style={styles.chips}>
        {departments.map((d) => (
          <Link key={d.key} href={{ pathname: '/afdeling/[dept]', params: { dept: d.key } }} asChild>
            <Pressable style={styles.chip}>
              <Text variant="label" color={colors.ink}>
                {d.name}
              </Text>
            </Pressable>
          </Link>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  text: { marginTop: 8, marginBottom: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: border, borderColor: colors.ink, paddingVertical: 8, paddingHorizontal: 12 },
});
