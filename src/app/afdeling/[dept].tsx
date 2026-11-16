import { Link, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Container, Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { departmentByKey, type DepartmentKey } from '@/constants/departments';
import { border, colors } from '@/constants/theme';

// Afdelingsside – opslag, søgning og filtre kommer i etape 3
export default function DepartmentScreen() {
  const { dept } = useLocalSearchParams<{ dept: DepartmentKey }>();
  const d = departmentByKey[dept];

  if (!d) {
    return (
      <Screen>
        <Text variant="h1">Afdelingen findes ikke</Text>
        <Link href="/" style={styles.back}>
          ← Til forsiden
        </Link>
      </Screen>
    );
  }

  return (
    <Screen fullBleed>
      <View style={[styles.hero, { backgroundColor: d.color }]}>
        <Container>
          <Link href="/" asChild>
            <Pressable>
              <Text variant="label" color={colors.paper}>
                ← Forside / {d.name}
              </Text>
            </Pressable>
          </Link>
          <Text variant="h1" color={colors.paper} style={styles.title}>
            {d.title}
          </Text>
          <Text variant="lead" color={colors.paper} style={styles.lead}>
            {d.lead}
          </Text>
          <View style={styles.chips}>
            {[...d.subs, ...d.moreSubs].map((s) => (
              <View key={s} style={styles.chip}>
                <Text variant="label" color={colors.paper}>
                  {s}
                </Text>
              </View>
            ))}
          </View>
        </Container>
      </View>
      <Container>
        <Text variant="h2">Opslag</Text>
        <Text variant="small" style={styles.note}>
          Her kommer opslagene fra folk, der tilbyder og søger inden for {d.name.toLowerCase()}.
        </Text>
      </Container>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { paddingVertical: 32 },
  title: { marginTop: 12 },
  lead: { marginTop: 12, maxWidth: 600 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 20 },
  chip: { borderWidth: border, borderColor: colors.paper, paddingVertical: 5, paddingHorizontal: 10 },
  note: { marginTop: 8 },
  back: { marginTop: 12 },
});
