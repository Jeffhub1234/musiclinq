import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { ListingGrid } from '@/components/ListingGrid';
import { PageHead } from '@/components/PageHead';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { colors } from '@/constants/theme';
import { useFavorites } from '@/lib/favorites';
import { supabase } from '@/lib/supabase';
import type { FeedListing } from '@/lib/types';

export default function SavedScreen() {
  const { ids, toggle } = useFavorites();
  const [rows, setRows] = useState<FeedListing[] | null>(null);
  const key = [...ids].sort().join(',');

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const list = key ? key.split(',') : [];
      if (list.length === 0) {
        Promise.resolve().then(() => active && setRows([]));
        return;
      }
      supabase
        .from('listings_feed')
        .select('*')
        .in('id', list)
        .order('created_at', { ascending: false })
        .then(({ data }) => {
          if (active) setRows((data as FeedListing[]) ?? []);
        });
      return () => {
        active = false;
      };
    }, [key]),
  );

  const gone = rows ? [...ids].filter((g) => !rows.some((x) => x.id === g)) : [];

  return (
    <Screen>
      <PageHead title="Gemte opslag" />
      {rows === null ? <ActivityIndicator color={colors.ink} /> : null}
      {rows?.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="small">Tryk på ♡ på et opslag for at gemme det her.</Text>
        </View>
      ) : null}
      {/* Gemte opslag, der er sat på pause, udløbet eller slettet, forsvinder ikke bare uden forklaring */}
      {gone.length ? (
        <View style={styles.gone}>
          <Text variant="small">
            {gone.length === 1 ? '1 gemt opslag er' : `${gone.length} gemte opslag er`} ikke længere aktive – de er sat på pause, udløbet eller slettet af ejeren.
          </Text>
          <Button title="Fjern dem fra gemte" size="sm" variant="ghost" onPress={() => gone.forEach((g) => toggle(g))} />
        </View>
      ) : null}
      {rows?.length ? <ListingGrid listings={rows} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  gone: { borderWidth: 2, borderColor: colors.ink, backgroundColor: colors.card, padding: 14, gap: 10, maxWidth: 600, marginBottom: 16 },
  empty: { borderWidth: 2, borderStyle: 'dashed', borderColor: colors.muted, padding: 16, maxWidth: 600 },
});
