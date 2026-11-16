import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { ListingBrowser } from '@/components/ListingBrowser';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useSession } from '@/lib/auth';

// Alle opslag på tværs af afdelinger
export default function ListingsScreen() {
  const router = useRouter();
  const { session } = useSession();

  return (
    <Screen>
      <View style={styles.head}>
        <Text variant="h1">Opslag</Text>
        <Button title="+ Nyt opslag" size="sm" onPress={() => router.push(session ? '/profil/opslag/ny' : '/login')} />
      </View>
      <ListingBrowser placeholder="Fx “mix og master”, “bassist”, “sangtimer”" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginBottom: 16, flexWrap: 'wrap' },
});
