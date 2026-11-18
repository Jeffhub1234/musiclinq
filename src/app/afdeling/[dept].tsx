import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { ListingBrowser } from '@/components/ListingBrowser';
import { Container, Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { departmentByKey, type DepartmentKey } from '@/constants/departments';
import { colors } from '@/constants/theme';
import { useSession } from '@/lib/auth';

export default function DepartmentScreen() {
  const { dept } = useLocalSearchParams<{ dept: DepartmentKey }>();
  const d = departmentByKey[dept];
  const router = useRouter();
  const { session } = useSession();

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
                ← Forside
              </Text>
            </Pressable>
          </Link>
          <Text variant="display" color={colors.paper} style={styles.title}>
            {d.name}
          </Text>
          <Text variant="lead" color={colors.paper} style={styles.lead}>
            {d.title}
          </Text>
          <Button
            title={`+ Opret opslag i ${d.name.toLowerCase()}`}
            variant="ghostLight"
            size="sm"
            style={styles.newBtn}
            onPress={() => (session ? router.push({ pathname: '/profil/opslag/ny/[dept]', params: { dept: d.key } }) : router.push('/login'))}
          />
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
  newBtn: { marginTop: 18 },
  body: { paddingTop: 24 },
  back: { marginTop: 12 },
});
