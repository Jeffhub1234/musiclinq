import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';
import { formatClock } from '@/lib/messages';
import { supabase } from '@/lib/supabase';

import { Button } from './Button';
import { SegmentedTabs } from './SegmentedTabs';
import { Text } from './Text';

type FeedbackRow = {
  id: string;
  created_at: string;
  kind: 'fejl' | 'mangel' | 'ide' | 'andet';
  message: string;
  page: string | null;
  platform: string | null;
  contact_email: string | null;
  status: 'open' | 'resolved';
  profile: { name: string; username: string | null } | null;
};

const kindLabel = { fejl: 'Fejl', mangel: 'Mangel', ide: 'Idé', andet: 'Andet' } as const;
const kindColor = { fejl: colors.danger, mangel: colors.accent, ide: colors.green, andet: colors.muted } as const;

// Fejlrapporter og forslag fra brugerne (migration 0018)
export function FeedbackAdmin() {
  const [filter, setFilter] = useState<'open' | 'resolved'>('open');
  const [rows, setRows] = useState<FeedbackRow[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    supabase
      .from('feedback')
      .select('id, created_at, kind, message, page, platform, contact_email, status, profile:profiles(name, username)')
      .eq('status', filter)
      .order('created_at', { ascending: false })
      .limit(200)
      .then(({ data }) => setRows((data as unknown as FeedbackRow[]) ?? []));
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  async function setStatus(id: string, status: 'open' | 'resolved') {
    setBusy(id);
    await supabase.from('feedback').update({ status }).eq('id', id);
    setBusy(null);
    load();
  }

  return (
    <View style={styles.wrap}>
      <Text variant="small">Det, brugerne har sendt via “Rapportér en fejl”. Markér det som klaret, når det er rettet eller besvaret.</Text>
      <SegmentedTabs
        segments={[
          { key: 'open', label: 'Mangler svar' },
          { key: 'resolved', label: 'Klaret' },
        ]}
        value={filter}
        onChange={setFilter}
      />
      {rows === null ? <ActivityIndicator color={colors.ink} /> : null}
      {rows?.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="small">{filter === 'open' ? 'Ingen nye rapporter. 🎉' : 'Intet klaret endnu.'}</Text>
        </View>
      ) : null}
      {rows?.map((r) => (
        <View key={r.id} style={styles.card}>
          <View style={styles.top}>
            <View style={[styles.tag, { backgroundColor: kindColor[r.kind] }]}>
              <Text variant="label" color={colors.paper}>
                {kindLabel[r.kind]}
              </Text>
            </View>
            <Text variant="label">
              {formatClock(r.created_at)} · {r.platform ?? 'ukendt'}
            </Text>
          </View>
          <Text style={styles.message}>{r.message}</Text>
          <Text variant="small">
            Fra {r.profile?.name ?? 'en bruger uden login'}
            {r.page ? ` · side: ${r.page}` : ''}
          </Text>
          {r.contact_email ? (
            <Pressable onPress={() => Linking.openURL(`mailto:${r.contact_email}`)}>
              <Text variant="mono" style={styles.link}>
                Svar: {r.contact_email}
              </Text>
            </Pressable>
          ) : null}
          <View style={styles.actions}>
            {r.status === 'open' ? (
              <Button title="Markér som klaret" size="sm" loading={busy === r.id} onPress={() => setStatus(r.id, 'resolved')} />
            ) : (
              <Button title="Åbn igen" size="sm" variant="ghost" loading={busy === r.id} onPress={() => setStatus(r.id, 'open')} />
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  empty: { borderWidth: border, borderStyle: 'dashed', borderColor: colors.muted, padding: 16 },
  card: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, padding: 14, gap: 8 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  tag: { paddingHorizontal: 8, paddingVertical: 3 },
  message: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 22 },
  link: { textDecorationLine: 'underline', color: colors.accent },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
});
