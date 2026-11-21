import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { ListingForm } from '@/components/ListingForm';
import { PageHead } from '@/components/PageHead';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { departmentByKey } from '@/constants/departments';
import { colors, narrowWidth, pagePadding } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { Listing } from '@/lib/types';

export default function EditListingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const [listing, setListing] = useState<Listing | null | undefined>(undefined);

  useEffect(() => {
    if (!session) return;
    let active = true;
    supabase
      .from('listings')
      .select('*')
      .eq('id', id)
      .eq('profile_id', session.user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (active) setListing((data as Listing | null) ?? null);
      });
    return () => {
      active = false;
    };
  }, [id, session]);

  return (
    <Screen contentStyle={styles.content}>
      <PageHead title={listing ? `Redigér opslag i ${departmentByKey[listing.department].name.toLowerCase()}` : 'Redigér opslag'} back="/profil/opslag" backLabel="Mine opslag" />
      {listing === undefined ? <ActivityIndicator color={colors.ink} /> : null}
      {listing === null ? <Text>Opslaget findes ikke, eller det er ikke dit.</Text> : null}
      {listing ? <ListingForm existing={listing} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { maxWidth: narrowWidth + pagePadding * 2 } });
