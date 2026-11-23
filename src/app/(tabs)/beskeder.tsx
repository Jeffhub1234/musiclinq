import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { LoginPrompt } from '@/components/LoginPrompt';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { VerifyEmailBanner } from '@/components/VerifyEmailBanner';
import { OTHER_COLOR, WhoDot } from '@/components/WhoDot';
import { border, colors, fonts, narrowWidth, pagePadding } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { formatClock } from '@/lib/messages';
import { supabase } from '@/lib/supabase';
import type { ConversationRow } from '@/lib/types';

export default function MessagesScreen() {
  const router = useRouter();
  const { session } = useSession();
  const userId = session?.user.id;
  const [rows, setRows] = useState<ConversationRow[] | null>(null);
  const [query, setQuery] = useState('');

  const load = useCallback(() => {
    if (!userId) return;
    supabase
      .from('my_conversations')
      .select('*')
      .not('last_message_at', 'is', null)
      .order('last_message_at', { ascending: false })
      .then(({ data }) => setRows((data as ConversationRow[]) ?? []));
  }, [userId]);

  useFocusEffect(load);

  // Ny besked i en af mine samtaler → hent listen igen
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`inbox-${userId}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'conversations' }, load)
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, load]);

  const q = query.trim().toLowerCase();
  const shown = (rows ?? []).filter((c) => !q || c.other_name.toLowerCase().includes(q) || (c.listing_title ?? '').toLowerCase().includes(q));

  if (!session) {
    return (
      <Screen>
        <Text variant="h1" style={styles.title}>
          Beskeder
        </Text>
        <LoginPrompt title="Log ind for at se dine beskeder" text="Samtaler og tilbud samles her, når du er logget ind." />
      </Screen>
    );
  }

  return (
    <Screen contentStyle={styles.content}>
      <Text variant="h1" style={styles.title}>
        Beskeder
      </Text>
      <VerifyEmailBanner closable />
      {rows?.length ? (
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Søg efter en person eller et opslag"
          placeholderTextColor={colors.placeholder}
          style={[styles.search, { outlineStyle: 'none' } as object]}
        />
      ) : null}
      {rows === null ? <ActivityIndicator color={colors.ink} /> : null}
      {rows?.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="small">Ingen samtaler endnu. Skriv til nogen fra et opslag eller en profil, så dukker samtalen op her.</Text>
        </View>
      ) : null}
      {rows?.length && shown.length === 0 ? <Text variant="small">Ingen samtaler passer på “{query}”.</Text> : null}
      {shown.length ? (
        <View style={styles.list}>
          {shown.map((c) => (
            <Pressable
              key={c.id}
              onPress={() => router.push({ pathname: '/samtale/[id]', params: { id: c.id } })}
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.row, (pressed || hovered) && styles.rowHover]}>
              <Avatar name={c.other_name} url={c.other_avatar_url} size={48} />
              <View style={styles.flex}>
                <View style={styles.rowTop}>
                  <Text style={[styles.name, c.unread && styles.bold]} numberOfLines={1}>
                    {c.other_name}
                  </Text>
                  <Text variant="mono" style={styles.time}>
                    {c.last_message_at ? formatClock(c.last_message_at) : ''}
                  </Text>
                </View>
                {c.listing_title ? (
                  <Text variant="label" numberOfLines={1}>
                    {c.listing_title}
                  </Text>
                ) : null}
                {/* Blå = du skrev sidst, gul = den anden skrev sidst (måske skal du svare) */}
                <View style={styles.preview}>
                  {c.last_sender_id ? <WhoDot mine={c.last_sender_id === userId} /> : null}
                  <Text variant="small" numberOfLines={1} style={[styles.previewText, c.unread && styles.unreadText]}>
                    {c.last_sender_id === userId ? 'Dig: ' : ''}
                    {c.last_message_preview}
                  </Text>
                </View>
              </View>
              {c.unread ? <View style={styles.dot} /> : null}
            </Pressable>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  content: { maxWidth: narrowWidth + pagePadding * 2 },
  title: { marginBottom: 16 },
  search: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, paddingHorizontal: 12, minHeight: 46, fontFamily: fonts.regular, fontSize: 17, color: colors.ink, marginBottom: 12 },
  empty: { borderWidth: border, borderStyle: 'dashed', borderColor: colors.muted, padding: 16 },
  list: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderBottomWidth: 1, borderBottomColor: colors.soft },
  rowHover: { backgroundColor: colors.paper },
  rowTop: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  name: { flex: 1, fontFamily: fonts.medium, fontSize: 17 },
  bold: { fontFamily: fonts.bold },
  time: { color: colors.muted, fontSize: 12 },
  unreadText: { color: colors.ink, fontFamily: fonts.semibold },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: OTHER_COLOR, borderWidth: 1, borderColor: colors.ink },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  previewText: { flexShrink: 1 },
});
