import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { PageHead } from '@/components/PageHead';
import { Screen } from '@/components/Screen';
import { SegmentedTabs } from '@/components/SegmentedTabs';
import { Text } from '@/components/Text';
import type { DepartmentKey } from '@/constants/departments';
import { border, colors, fonts, narrowWidth, pagePadding } from '@/constants/theme';
import { agreementStatusLabel, roleLine } from '@/lib/agreements';
import { useSession } from '@/lib/auth';
import { formatDateDa } from '@/lib/dates';
import { supabase } from '@/lib/supabase';
import type { Agreement } from '@/lib/types';

type Row = Agreement & {
  buyer: { name: string } | null;
  seller: { name: string } | null;
  listing: { department: DepartmentKey } | null;
};
type Filter = 'aktive' | 'afsluttede';

const kr = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 0 });

export default function AgreementsScreen() {
  const router = useRouter();
  const { session } = useSession();
  const me = session?.user.id;
  const [rows, setRows] = useState<Row[] | null>(null);
  const [filter, setFilter] = useState<Filter>('aktive');

  useFocusEffect(
    useCallback(() => {
      if (!me) return;
      let active = true;
      supabase
        .from('agreements')
        .select('*, buyer:profiles!agreements_buyer_id_fkey(name), seller:profiles!agreements_seller_id_fkey(name), listing:listings(department)')
        .order('updated_at', { ascending: false })
        .then(({ data }) => {
          if (active) setRows((data as Row[]) ?? []);
        });
      return () => {
        active = false;
      };
    }, [me]),
  );

  const shown = (rows ?? []).filter((a) => (filter === 'aktive' ? a.status === 'proposed' || a.status === 'accepted' : !(a.status === 'proposed' || a.status === 'accepted')));

  return (
    <Screen contentStyle={styles.content}>
      <PageHead title="Mine aftaler" />
      <SegmentedTabs
        segments={[
          { key: 'aktive', label: 'Aktive' },
          { key: 'afsluttede', label: 'Afsluttede' },
        ]}
        value={filter}
        onChange={setFilter}
      />
      {rows === null ? <ActivityIndicator color={colors.ink} style={styles.gap} /> : null}
      {rows && shown.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="small">
            {filter === 'aktive' ? 'Ingen aktive aftaler. Du laver en aftale fra en samtale med knappen “Aftale”.' : 'Ingen afsluttede aftaler endnu.'}
          </Text>
        </View>
      ) : null}
      <View style={styles.list}>
        {shown.map((a) => {
          const iSell = a.seller_id === me;
          const other = (iSell ? a.buyer?.name : a.seller?.name) ?? 'Slettet bruger';
          return (
            <Pressable
              key={a.id}
              onPress={() => router.push({ pathname: '/samtale/[id]', params: { id: a.conversation_id } })}
              style={({ hovered }: { hovered?: boolean }) => [styles.row, hovered && styles.rowHover]}>
              <View style={styles.flex}>
                <Text variant="label">
                  {agreementStatusLabel[a.status]} · {roleLine(iSell ? 'seller' : 'buyer', other.split(' ')[0] ?? other, a.listing?.department)}
                </Text>
                <Text style={styles.title}>{a.title}</Text>
                <Text variant="small">
                  {a.price != null ? `${kr.format(a.price)} kr.` : 'Pris aftales'}
                  {a.date ? ` · ${formatDateDa(a.date)}` : ''}
                </Text>
              </View>
              <Text style={styles.arrow}>→</Text>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 4 },
  content: { maxWidth: narrowWidth + pagePadding * 2, gap: 16 },
  gap: { marginTop: 12 },
  empty: { borderWidth: border, borderStyle: 'dashed', borderColor: colors.muted, padding: 16 },
  list: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, padding: 14 },
  rowHover: { backgroundColor: colors.paper },
  title: { fontFamily: fonts.condensed, fontSize: 21, lineHeight: 23 },
  arrow: { fontSize: 20, lineHeight: 24 },
});
