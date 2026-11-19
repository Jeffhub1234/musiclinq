import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AgreementCard } from '@/components/AgreementCard';
import { AgreementForm, type AgreementDefaults } from '@/components/AgreementForm';
import { Avatar } from '@/components/Avatar';
import { Text } from '@/components/Text';
import { border, colors, fonts, maxWidth, pagePadding } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { typeLabel } from '@/lib/listings';
import { formatClock, markRead, sendText } from '@/lib/messages';
import { supabase } from '@/lib/supabase';
import type { Agreement, ConversationRow, Message } from '@/lib/types';
import { useUnread } from '@/lib/unread';

const kr = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 0 });

export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const { refresh: refreshUnread } = useUnread();
  const me = session?.user.id;

  const [conv, setConv] = useState<ConversationRow | null | undefined>(undefined);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const scroll = useRef<ScrollViewInstance>(null);
  const [agreements, setAgreements] = useState<Record<string, Agreement>>({});
  const [reviewed, setReviewed] = useState<Set<string>>(new Set());
  const [agreementForm, setAgreementForm] = useState<AgreementDefaults | null>(null);

  const loadAgreements = useCallback(async () => {
    const { data } = await supabase.from('agreements').select('*').eq('conversation_id', id);
    const list = (data as Agreement[]) ?? [];
    setAgreements(Object.fromEntries(list.map((a) => [a.id, a])));
    if (list.length && me) {
      const { data: r } = await supabase.from('reviews').select('agreement_id').eq('from_profile_id', me).in('agreement_id', list.map((a) => a.id));
      setReviewed(new Set(((r as { agreement_id: string }[]) ?? []).map((x) => x.agreement_id)));
    }
  }, [id, me]);

  useEffect(() => {
    if (!me) return;
    let active = true;

    (async () => {
      const [{ data: c }, { data: m }] = await Promise.all([
        supabase.from('my_conversations').select('*').eq('id', id).maybeSingle(),
        supabase.from('messages').select('*').eq('conversation_id', id).order('created_at'),
      ]);
      if (!active) return;
      setConv((c as ConversationRow | null) ?? null);
      setMessages((m as Message[]) ?? []);
      await loadAgreements();
      if (c) {
        await markRead(id);
        refreshUnread();
      }
    })();

    // Nye beskeder i realtid
    const channel = supabase
      .channel(`conv-${id}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${id}` }, (payload) => {
        const msg = payload.new as Message;
        setMessages((cur) => (cur.some((x) => x.id === msg.id) ? cur : [...cur, msg]));
        if (msg.sender_id !== me) markRead(id).then(() => refreshUnread());
        if (msg.kind === 'agreement') loadAgreements();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'agreements', filter: `conversation_id=eq.${id}` }, () => loadAgreements())
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [id, me, refreshUnread, loadAgreements]);

  async function send() {
    const body = text.trim();
    if (!body || !me) return;
    setSending(true);
    setError('');
    try {
      await sendText(id, me, body);
      setText('');
      // Realtid tilføjer beskeden; hent for en sikkerheds skyld, hvis den ikke kommer
      const { data } = await supabase.from('messages').select('*').eq('conversation_id', id).order('created_at');
      if (data) setMessages(data as Message[]);
    } catch {
      setError('Beskeden blev ikke sendt. Prøv igen.');
    } finally {
      setSending(false);
    }
  }

  // Aftalekortet vises ved den første besked om aftalen; senere beskeder vises som små linjer
  const firstMessageFor: Record<string, string> = {};
  for (const m of messages) if (m.kind === 'agreement' && m.agreement_id && !firstMessageFor[m.agreement_id]) firstMessageFor[m.agreement_id] = m.id;

  if (conv === undefined) {
    return (
      <View style={[styles.flex, styles.center]}>
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }

  if (!conv) {
    return (
      <View style={[styles.flex, styles.center, { padding: 20 }]}>
        <Text variant="h2">Samtalen findes ikke</Text>
        <Pressable onPress={() => router.replace('/beskeder')}>
          <Text variant="mono" style={styles.link}>
            Til beskeder
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Top: tilbage, den anden person, evt. opslaget */}
      <View style={[styles.header, { paddingTop: Platform.OS === 'web' ? 14 : insets.top + 10 }]}>
        <View style={styles.headerInner}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/beskeder'))} hitSlop={10}>
            <Text variant="label" color={colors.paper}>
              ←
            </Text>
          </Pressable>
          <Pressable
            style={styles.who}
            disabled={!conv.other_username}
            onPress={() => router.push({ pathname: '/p/[username]', params: { username: conv.other_username! } })}>
            <Avatar name={conv.other_name} url={conv.other_avatar_url} size={36} />
            <Text style={styles.whoName} numberOfLines={1}>
              {conv.other_name}
            </Text>
          </Pressable>
        </View>
        {conv.listing_id && conv.listing_title ? (
          <Pressable onPress={() => router.push({ pathname: '/o/[id]', params: { id: conv.listing_id! } })} style={styles.listingBar}>
            <Text variant="label" color={colors.ink} numberOfLines={1} style={styles.flex}>
              {conv.listing_type ? `${typeLabel[conv.listing_type]} · ` : ''}
              {conv.listing_title}
            </Text>
            <Text variant="label" color={colors.ink}>
              Se opslag →
            </Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        ref={scroll}
        style={styles.flex}
        contentContainerStyle={styles.messages}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
        keyboardShouldPersistTaps="handled">
        {messages.length === 0 ? (
          <Text variant="small" center style={styles.emptyText}>
            Skriv den første besked til {conv.other_name.split(' ')[0]}.
          </Text>
        ) : null}
        {messages.map((m, i) => {
          const mine = m.sender_id === me;
          const prev = messages[i - 1];
          const showTime = !prev || new Date(m.created_at).getTime() - new Date(prev.created_at).getTime() > 30 * 60 * 1000;
          return (
            <View key={m.id}>
              {showTime ? (
                <Text variant="label" center style={styles.timeSep}>
                  {formatClock(m.created_at)}
                </Text>
              ) : null}
              {m.kind === 'agreement' ? (
                firstMessageFor[m.agreement_id ?? ''] === m.id && agreements[m.agreement_id ?? ''] ? (
                  <View style={styles.agreementWrap}>
                    <AgreementCard
                      agreement={agreements[m.agreement_id!]!}
                      me={me!}
                      otherName={conv.other_name}
                      reviewed={reviewed.has(m.agreement_id!)}
                      onChanged={loadAgreements}
                    />
                  </View>
                ) : (
                  <Text variant="label" center style={styles.systemLine}>
                    {mine ? 'Du' : conv.other_name.split(' ')[0]} · {m.body}
                  </Text>
                )
              ) : m.kind === 'offer' ? (
                <View style={[styles.offer, mine ? styles.right : styles.left]}>
                  <Text variant="label" color={colors.ink}>
                    {mine ? 'Dit tilbud' : 'Tilbud'}
                  </Text>
                  <Text style={styles.offerPrice}>{kr.format(m.offer_price ?? 0)} kr.</Text>
                  {m.body ? <Text style={styles.offerBody}>{m.body}</Text> : null}
                  {!mine && conv.listing_owner_id === me ? (
                    <Pressable
                      onPress={() => setAgreementForm({ role: 'buyer', title: conv.listing_title ?? '', price: m.offer_price })}
                      style={styles.offerAction}>
                      <Text variant="label" color={colors.ink}>
                        Lav aftale ud fra tilbuddet →
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : (
                <View style={[styles.bubble, mine ? [styles.right, styles.mine] : [styles.left, styles.theirs]]}>
                  <Text color={mine ? colors.paper : colors.ink}>{m.body}</Text>
                </View>
              )}
            </View>
          );
        })}
        {agreementForm ? (
          <View style={styles.agreementWrap}>
            <AgreementForm
              conversationId={id}
              defaults={agreementForm}
              onCancel={() => setAgreementForm(null)}
              onDone={() => {
                setAgreementForm(null);
                loadAgreements();
                supabase
                  .from('messages')
                  .select('*')
                  .eq('conversation_id', id)
                  .order('created_at')
                  .then(({ data }) => data && setMessages(data as Message[]));
              }}
            />
          </View>
        ) : null}
      </ScrollView>

      {error ? (
        <Text variant="mono" color={colors.danger} style={styles.error}>
          → {error}
        </Text>
      ) : null}

      {!conv.other_id ? (
        <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <Text variant="small" center>Brugeren har slettet sin profil. Du kan ikke svare.</Text>
        </View>
      ) : (
      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={styles.composerInner}>
          <Pressable
            onPress={() =>
              setAgreementForm(
                agreementForm
                  ? null
                  : {
                      // Ejeren af et tilbyder-opslag udfører typisk; ejeren af et søger-opslag køber
                      role: conv.listing_owner_id ? (conv.listing_owner_id === me) === (conv.listing_type === 'offer') ? 'seller' : 'buyer' : 'seller',
                      title: conv.listing_title ?? '',
                    },
              )
            }
            style={styles.agreeBtn}
            accessibilityLabel="Foreslå en aftale">
            <Text variant="label" color={colors.ink}>
              + Lav aftale
            </Text>
          </Pressable>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Skriv en besked"
            placeholderTextColor={colors.placeholder}
            multiline
            style={[styles.input, { outlineStyle: 'none' } as object]}
            onKeyPress={(e) => {
              // Enter sender på web; Shift+Enter giver ny linje
              const ev = e.nativeEvent as { key: string; shiftKey?: boolean };
              if (Platform.OS === 'web' && ev.key === 'Enter' && !ev.shiftKey) {
                (e as unknown as { preventDefault: () => void }).preventDefault();
                send();
              }
            }}
          />
          <Pressable onPress={send} disabled={sending || !text.trim()} style={[styles.send, (sending || !text.trim()) && styles.sendOff]} accessibilityLabel="Send">
            <Text style={styles.sendText}>Send</Text>
          </Pressable>
        </View>
      </View>
      )}
    </KeyboardAvoidingView>
  );
}

const col = { width: '100%', maxWidth: maxWidth + pagePadding * 2, alignSelf: 'center', paddingHorizontal: pagePadding } as const;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: colors.paper },
  link: { textDecorationLine: 'underline' },
  header: { backgroundColor: colors.ink },
  headerInner: { ...col, flexDirection: 'row', alignItems: 'center', gap: 14, paddingBottom: 12 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  whoName: { fontFamily: fonts.condensed, fontSize: 22, lineHeight: 24, color: colors.paper, flexShrink: 1 },
  listingBar: { backgroundColor: colors.yellow, flexDirection: 'row', gap: 10, paddingVertical: 8, paddingHorizontal: pagePadding, borderTopWidth: border, borderTopColor: colors.ink },
  messages: { ...col, paddingVertical: 16, gap: 6, backgroundColor: colors.paper, flexGrow: 1 },
  emptyText: { marginTop: 24 },
  timeSep: { marginVertical: 10 },
  bubble: { maxWidth: '80%', paddingVertical: 9, paddingHorizontal: 12, borderWidth: border },
  mine: { backgroundColor: colors.ink, borderColor: colors.ink },
  theirs: { backgroundColor: colors.card, borderColor: colors.ink },
  left: { alignSelf: 'flex-start' },
  right: { alignSelf: 'flex-end' },
  offer: { maxWidth: '85%', minWidth: 220, backgroundColor: colors.yellow, borderWidth: border, borderColor: colors.ink, padding: 12, gap: 4 },
  offerPrice: { fontFamily: fonts.condensed, fontSize: 28, lineHeight: 30 },
  offerBody: { marginTop: 4 },
  offerAction: { borderTopWidth: 1, borderTopColor: colors.ink, marginTop: 8, paddingTop: 8 },
  agreementWrap: { marginVertical: 8 },
  systemLine: { marginVertical: 6, color: colors.muted },
  agreeBtn: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.yellow, paddingHorizontal: 12, justifyContent: 'center', minHeight: 46 },
  error: { ...col, paddingBottom: 6 },
  composer: { backgroundColor: colors.paper, borderTopWidth: border, borderTopColor: colors.ink, paddingTop: 10 },
  composerInner: { ...col, flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  input: {
    flex: 1,
    borderWidth: border,
    borderColor: colors.ink,
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 46,
    maxHeight: 140,
    fontFamily: fonts.regular,
    fontSize: 17,
    color: colors.ink,
  },
  send: { backgroundColor: colors.ink, borderWidth: border, borderColor: colors.ink, paddingHorizontal: 18, justifyContent: 'center', minHeight: 46 },
  sendOff: { opacity: 0.5 },
  sendText: { fontFamily: fonts.condensedBold, fontSize: 18, textTransform: 'uppercase', color: colors.paper },
});
