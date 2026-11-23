import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { FeedbackAdmin } from '@/components/FeedbackAdmin';
import { NewsAdmin } from '@/components/NewsAdmin';
import { PageHead } from '@/components/PageHead';
import { Screen } from '@/components/Screen';
import { SegmentedTabs } from '@/components/SegmentedTabs';
import { Text } from '@/components/Text';
import { border, colors, fonts, narrowWidth, pagePadding } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { formatClock } from '@/lib/messages';
import { supabase } from '@/lib/supabase';

type ReportRow = {
  id: string;
  target_type: 'listing' | 'profile' | 'review' | 'message';
  target_id: string;
  reason: string;
  details: string;
  status: 'open' | 'resolved';
  created_at: string;
  reporter_name: string | null;
  target_label: string | null;
  target_hidden: boolean | null;
  target_username: string | null;
};

const typeName = { listing: 'Opslag', profile: 'Profil', review: 'Anmeldelse', message: 'Besked' } as const;
const reasonName: Record<string, string> = { spam: 'Spam', svindel: 'Svindel', stoedende: 'Stødende', falsk: 'Falsk', andet: 'Andet' };

export default function AdminScreen() {
  const router = useRouter();
  const { profile } = useSession();
  const [rows, setRows] = useState<ReportRow[] | null>(null);
  const [filter, setFilter] = useState<'open' | 'resolved'>('open');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [section, setSection] = useState<'reports' | 'feedback' | 'news'>('reports');

  const load = useCallback(() => {
    supabase
      .from('admin_reports')
      .select('*')
      .eq('status', filter)
      .order('created_at', { ascending: false })
      .limit(100)
      .then(({ data }) => setRows((data as ReportRow[]) ?? []));
  }, [filter]);

  useFocusEffect(load);

  if (!profile?.is_admin) {
    return (
      <Screen>
        <Text variant="h1">Ingen adgang</Text>
      </Screen>
    );
  }

  async function act(id: string, fn: () => PromiseLike<{ error: unknown }>) {
    setBusy(id);
    setError('');
    const { error } = await fn();
    setBusy(null);
    if (error) setError('Handlingen mislykkedes.');
    load();
  }

  function open(r: ReportRow) {
    if (r.target_type === 'listing') router.push({ pathname: '/o/[id]', params: { id: r.target_id } });
    if (r.target_type === 'profile' && r.target_username) router.push({ pathname: '/p/[username]', params: { username: r.target_username } });
  }

  return (
    <Screen contentStyle={styles.content}>
      <PageHead title="Admin" />
      <SegmentedTabs
        segments={[
          { key: 'reports', label: 'Rapporteret indhold' },
          { key: 'feedback', label: 'Fejl og forslag' },
          { key: 'news', label: 'Nyheder' },
        ]}
        value={section}
        onChange={setSection}
      />
      {section === 'feedback' ? <FeedbackAdmin /> : null}
      {section === 'news' ? <NewsAdmin /> : null}
      {section === 'reports' ? (
      <>
      <Text variant="small">
        Her står det, brugerne har rapporteret. Se indholdet, skjul det, hvis det bryder reglerne, og markér sagen som færdig, når du har taget stilling.
      </Text>
      <SegmentedTabs
        segments={[
          { key: 'open', label: 'Mangler svar' },
          { key: 'resolved', label: 'Færdige' },
        ]}
        value={filter}
        onChange={setFilter}
      />
      {error ? (
        <Text variant="mono" color={colors.danger}>
          → {error}
        </Text>
      ) : null}
      {rows === null ? <ActivityIndicator color={colors.ink} /> : null}
      {rows?.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="small">{filter === 'open' ? 'Ingen rapporter mangler svar. 🎉' : 'Ingen færdige sager endnu.'}</Text>
        </View>
      ) : null}
      {rows?.map((r) => (
        <View key={r.id} style={styles.card}>
          <Text variant="label">
            {typeName[r.target_type]} · {reasonName[r.reason] ?? r.reason} · {formatClock(r.created_at)}
            {r.target_hidden ? ' · SKJULT' : ''}
          </Text>
          <Text style={styles.label}>{r.target_label ?? '(slettet)'}</Text>
          {r.details ? <Text>“{r.details}”</Text> : null}
          <Text variant="small">Indberettet af {r.reporter_name ?? 'slettet bruger'}</Text>
          <Text variant="small">
            {r.target_hidden ? 'Indholdet er skjult for alle andre end ejeren.' : 'Indholdet er synligt for alle.'} {r.status === 'open' ? 'Sagen mangler svar.' : 'Sagen er færdig.'}
          </Text>
          <View style={styles.actions}>
            {r.target_type === 'listing' || (r.target_type === 'profile' && r.target_username) ? (
              <Button title="Åbn det rapporterede" size="sm" variant="ghost" onPress={() => open(r)} />
            ) : null}
            {r.target_type !== 'message' && r.target_hidden !== null ? (
              <Button
                title={r.target_hidden ? 'Gør synligt igen' : `Skjul ${r.target_type === 'listing' ? 'opslaget' : r.target_type === 'profile' ? 'profilen' : 'anmeldelsen'} for alle`}
                size="sm"
                variant="ghost"
                loading={busy === r.id + 'h'}
                onPress={() =>
                  act(r.id + 'h', () => supabase.rpc('admin_set_hidden', { target_type: r.target_type, target_id: r.target_id, hide: !r.target_hidden }))
                }
              />
            ) : null}
            {r.status === 'open' ? (
              <Button title="Markér sagen som færdig" size="sm" loading={busy === r.id} onPress={() => act(r.id, () => supabase.rpc('admin_resolve_report', { report: r.id }))} />
            ) : null}
          </View>
        </View>
      ))}
      </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { maxWidth: narrowWidth + pagePadding * 2, gap: 14 },
  empty: { borderWidth: border, borderStyle: 'dashed', borderColor: colors.muted, padding: 16 },
  card: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, padding: 14, gap: 8 },
  label: { fontFamily: fonts.condensed, fontSize: 20, lineHeight: 22 },
  actions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', marginTop: 4 },
});
