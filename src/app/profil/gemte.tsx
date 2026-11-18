import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ListingGrid } from '@/components/ListingGrid';
import { PageHead } from '@/components/PageHead';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { colors } from '@/constants/theme';
import { useFavorites } from '@/lib/favorites';
import { supabase } from '@/lib/supabase';
import type { FeedListing } from '@/lib/types';

export default function SavedScreen() {
  const { ids } = useFavorites();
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

  return (
    <Screen>
      <PageHead title="Gemte opslag" />
      {rows === null ? <ActivityIndicator color={colors.ink} /> : null}
      {rows?.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="small">Tryk på ♡ på et opslag for at gemme det her.</Text>
        </View>
      ) : null}
      {rows?.length ? <ListingGrid listings={rows} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  empty: { borderWidth: 2, borderStyle: 'dashed', borderColor: colors.muted, padding: 16, maxWidth: 600 },
});
