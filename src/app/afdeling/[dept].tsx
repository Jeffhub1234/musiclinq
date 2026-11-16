import { Link, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ListingBrowser } from '@/components/ListingBrowser';
import { Container, Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { departmentByKey, type DepartmentKey } from '@/constants/departments';
import { colors } from '@/constants/theme';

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
        </Container>
      </View>
      <Container style={styles.body}>
        <ListingBrowser department={d.key} placeholder={d.placeholder} />
      </Container>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { paddingVertical: 32 },
  title: { marginTop: 12 },
  lead: { marginTop: 12, maxWidth: 600 },
  body: { paddingTop: 24 },
  back: { marginTop: 12 },
});
