import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ListingForm } from '@/components/ListingForm';
import { Container, Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { departmentByKey, type DepartmentKey } from '@/constants/departments';
import { colors, narrowWidth, pagePadding } from '@/constants/theme';
import type { ListingType } from '@/lib/types';

// Opret opslag i én bestemt afdeling – med afdelingens farve, kategorier og tekster
export default function NewListingInDepartmentScreen() {
  const router = useRouter();
  const { dept, type } = useLocalSearchParams<{ dept: DepartmentKey; type?: ListingType }>();
  const d = departmentByKey[dept];

  if (!d) {
    return (
      <Screen>
        <Text variant="h1">Afdelingen findes ikke</Text>
        <Link href="/profil/opslag/ny" style={styles.back}>
          ← Vælg en afdeling
        </Link>
      </Screen>
    );
  }

  return (
    <Screen fullBleed>
      <View style={[styles.hero, { backgroundColor: d.color }]}>
        <Container>
          <Pressable
            accessibilityRole="link"
            onPress={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/afdeling/[dept]', params: { dept: d.key } }))}>
            <Text variant="label" color={colors.paper}>
              ← Tilbage
            </Text>
          </Pressable>
          <Text variant="label" color={colors.paper} style={styles.kicker}>
            Nyt opslag i
          </Text>
          <Text variant="display" color={colors.paper}>
            {d.name}
          </Text>
        </Container>
      </View>
      <Container style={styles.body}>
        <ListingForm department={d.key} initialType={type === 'request' ? 'request' : 'offer'} />
      </Container>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { paddingVertical: 28 },
  kicker: { marginTop: 16, marginBottom: 6, opacity: 0.9 },
  body: { maxWidth: narrowWidth + pagePadding * 2, paddingTop: 28 },
  back: { marginTop: 12 },
});
