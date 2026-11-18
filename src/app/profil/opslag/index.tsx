import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { ListingGrid } from '@/components/ListingGrid';
import { PageHead } from '@/components/PageHead';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { colors } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { FeedListing } from '@/lib/types';

export default function MyListingsScreen() {
  const router = useRouter();
  const { session } = useSession();
  const [rows, setRows] = useState<FeedListing[] | null>(null);
  const userId = session?.user.id;

  // Hent igen, hver gang man kommer tilbage hertil (fx efter redigering)
  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let active = true;
      supabase
        .from('listings_feed')
        .select('*')
        .eq('profile_id', userId)
        .order('created_at', { ascending: false })
        .then(({ data }) => {
          if (active) setRows((data as FeedListing[]) ?? []);
        });
      return () => {
        active = false;
      };
    }, [userId]),
  );

  return (
    <Screen>
      <PageHead title="Mine opslag" right={<Button title="+ Opret nyt opslag" size="sm" onPress={() => router.push('/profil/opslag/ny')} />} />
      {rows === null ? <ActivityIndicator color={colors.ink} /> : null}
      {rows?.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="small">Du har ingen opslag endnu. Lav et, hvor du tilbyder det, du er god til – eller søger nogen.</Text>
        </View>
      ) : null}
      {rows?.length ? <ListingGrid listings={rows} showStatus /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  empty: { borderWidth: 2, borderStyle: 'dashed', borderColor: colors.muted, padding: 16, maxWidth: 600 },
});
