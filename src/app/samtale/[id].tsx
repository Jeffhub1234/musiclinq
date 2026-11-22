import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AgreementCard } from '@/components/AgreementCard';
import { AgreementForm, type AgreementDefaults, type ListingContext } from '@/components/AgreementForm';
import { Avatar } from '@/components/Avatar';
import { Text } from '@/components/Text';
import { ME_COLOR, OTHER_COLOR, WhoDot } from '@/components/WhoDot';
import { departmentByKey } from '@/constants/departments';
import { border, colors, fonts, pagePadding } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { lessonSlots } from '@/lib/agreements';
import { confirmAsync } from '@/lib/confirm';
import { addDaysIso, todayIso } from '@/lib/dates';
import { formatPrice, typeLabel } from '@/lib/listings';
import { markRead, sendText } from '@/lib/messages';
import { supabase } from '@/lib/supabase';
import type { Agreement, ConversationRow, FeedListing, LessonSlot, Message } from '@/lib/types';
import { useUnread } from '@/lib/unread';

const kr = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 0 });
const CHAT_WIDTH = 760;

function dayLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'I dag';
  if (d.toDateString() === yesterday.toDateString()) return 'I går';
  return d.toLocaleDateString('da-DK', { weekday: 'long', day: 'numeric', month: 'long' });
}

const clock = (iso: string) => new Date(iso).toLocaleTimeString('da-DK', { hour: '2-digit', minute: '2-digit' });

export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const { refresh: refreshUnread } = useUnread();
  const me = session?.user.id;

  const [conv, setConv] = useState<ConversationRow | null | undefined>(undefined);
  const [listing, setListing] = useState<FeedListing | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const scroll = useRef<ScrollViewInstance>(null);
  // Rul kun til bunden, når der kommer nye beskeder – ikke når en formular eller et kort ændrer højde
  const scrolledCount = useRef(-1);
  // Når aftaleformularen åbnes: rul én gang op til toppen af den
  const formScrolled = useRef(false);
  const [agreements, setAgreements] = useState<Record<string, Agreement>>({});
  const [reviewed, setReviewed] = useState<Set<string>>(new Set());
  // Har jeg anmeldt den anden før (fra en tidligere aftale)? Så erstatter en ny anmeldelse den gamle
  const [reviewedBefore, setReviewedBefore] = useState(false);
  const [agreementForm, setAgreementForm] = useState<AgreementDefaults | null>(null);
  useEffect(() => {
    if (!agreementForm) formScrolled.current = false;
  }, [agreementForm]);

  const loadAgreements = useCallback(async () => {
    const { data } = await supabase.from('agreements').select('*').eq('conversation_id', id);
    let list = (data as Agreement[]) ?? [];
    // Forløb med egne datoer: hent lektionerne og læg dem på aftalen
    const custom = list.filter((a) => a.schedule === 'custom').map((a) => a.id);
    if (custom.length) {
      const { data: ls } = await supabase.from('agreement_lessons').select('*').in('agreement_id', custom).order('lesson_no');
      const slots = (ls as LessonSlot[]) ?? [];
      list = list.map((a) => (a.schedule === 'custom' ? { ...a, lessons: slots.filter((x) => x.agreement_id === a.id) } : a));
    }
    setAgreements(Object.fromEntries(list.map((a) => [a.id, a])));
    if (list.length && me) {
      const { data: r } = await supabase.from('reviews').select('agreement_id').eq('from_profile_id', me).in('agreement_id', list.map((a) => a.id));
      setReviewed(new Set(((r as { agreement_id: string }[]) ?? []).map((x) => x.agreement_id)));
      const sellerIds = [...new Set(list.filter((a) => a.buyer_id === me).map((a) => a.seller_id))];
      if (sellerIds.length) {
        const { count } = await supabase.from('reviews').select('id', { count: 'exact', head: true }).eq('from_profile_id', me).in('to_profile_id', sellerIds);
        setReviewedBefore((count ?? 0) > 0);
      }
    }
  }, [id, me]);

  const reloadMessages = useCallback(async () => {
    const { data } = await supabase.from('messages').select('*').eq('conversation_id', id).order('created_at');
    if (data) setMessages(data as Message[]);
  }, [id]);

  useEffect(() => {
    if (!me) return;
    let active = true;

    (async () => {
      const [{ data: c }, { data: m }] = await Promise.all([
        supabase.from('my_conversations').select('*').eq('id', id).maybeSingle(),
        supabase.from('messages').select('*').eq('conversation_id', id).order('created_at'),
      ]);
      if (!active) return;
      const row = (c as ConversationRow | null) ?? null;
      setConv(row);
      setMessages((m as Message[]) ?? []);
      if (row?.listing_id) {
        const { data: l } = await supabase.from('listings_feed').select('*').eq('id', row.listing_id).maybeSingle();
        if (active) setListing((l as FeedListing | null) ?? null);
      }
      await loadAgreements();
      if (row) {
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
      await reloadMessages();
    } catch (e) {
      // Grænsen mod spam giver sin egen forklaring
      const msg = (e as { message?: string })?.message ?? '';
      setError(msg.startsWith('Du ') ? msg : 'Beskeden blev ikke sendt. Prøv igen.');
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

  const first = conv.other_name.split(' ')[0] ?? conv.other_name;
  const dept = listing ? departmentByKey[listing.department] : null;
  // Rolle og pris i aftaleformularen følger opslaget
  const listingContext: ListingContext | null = listing
    ? {
        priceText: formatPrice(listing).replace(/^Budget: /, ''),
        unitPrice: listing.price,
        unit: listing.price_unit,
        department: listing.department,
        details: listingDetails(listing),
        myRole: (listing.profile_id === me) === (listing.type === 'offer') ? 'seller' : 'buyer',
      }
    : null;

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Top: tilbage og den anden person */}
      <View style={[styles.header, { paddingTop: Platform.OS === 'web' ? 14 : insets.top + 10 }]}>
        <View style={styles.headerInner}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/beskeder'))} hitSlop={10} accessibilityLabel="Tilbage">
            <Text variant="label" color={colors.paper}>
              ← Beskeder
            </Text>
          </Pressable>
          <Pressable
            style={styles.who}
            disabled={!conv.other_username}
            onPress={() => router.push({ pathname: '/p/[username]', params: { username: conv.other_username! } })}>
            <Avatar name={conv.other_name} url={conv.other_avatar_url} size={38} />
            <View style={styles.flexShrink}>
              <View style={styles.sender}>
                <WhoDot mine={false} light />
                <Text style={styles.whoName} numberOfLines={1}>
                  {conv.other_name}
                </Text>
              </View>
              {conv.other_username ? (
                <Text variant="label" color={colors.soft}>
                  Se profil →
                </Text>
              ) : null}
            </View>
          </Pressable>
        </View>
      </View>

      {/* Hvilket opslag samtalen handler om */}
      {conv.listing_id ? (
        <Pressable onPress={() => router.push({ pathname: '/o/[id]', params: { id: conv.listing_id! } })} style={styles.listingCard}>
          <View style={styles.listingInner}>
            <View style={[styles.thumb, { backgroundColor: dept?.color ?? colors.soft }]}>
              {listing?.images?.[0] ? <Image source={{ uri: listing.images[0] }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
            </View>
            <View style={styles.flexShrink}>
              <Text variant="label">
                Samtalen handler om{conv.listing_type ? ` · ${typeLabel[conv.listing_type]}` : ''}
                {dept ? ` · ${dept.name}` : ''}
              </Text>
              <Text style={styles.listingTitle} numberOfLines={1}>
                {conv.listing_title ?? 'Opslaget er slettet'}
              </Text>
              {listing ? <Text variant="small">{formatPrice(listing)}</Text> : null}
            </View>
            <Text variant="label" style={styles.seeListing}>
              Se opslag →
            </Text>
          </View>
        </Pressable>
      ) : null}

      <ScrollView
        ref={scroll}
        style={[styles.flex, styles.bg]}
        contentContainerStyle={styles.messages}
        onContentSizeChange={() => {
          if (scrolledCount.current === messages.length) return;
          scrolledCount.current = messages.length;
          scroll.current?.scrollToEnd({ animated: false });
        }}
        keyboardShouldPersistTaps="handled">
        {messages.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>Sig hej til {first}</Text>
            <Text variant="small">Fortæl kort, hvad du leder efter, eller stil et spørgsmål til opslaget. Når I er enige, trykker du “+ Lav aftale”.</Text>
          </View>
        ) : null}
        {messages.map((m, i) => {
          const mine = m.sender_id === me;
          const prev = messages[i - 1];
          const next = messages[i + 1];
          const newDay = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString();
          const groupStart = newDay || !prev || prev.sender_id !== m.sender_id || prev.kind !== 'text';
          const groupEnd = !next || next.sender_id !== m.sender_id || next.kind !== 'text' || new Date(next.created_at).getTime() - new Date(m.created_at).getTime() > 5 * 60 * 1000;
          return (
            <View key={m.id}>
              {newDay ? (
                <View style={styles.daySep}>
                  <View style={styles.dayLine} />
                  <Text variant="label" style={styles.dayText}>
                    {dayLabel(m.created_at)}
                  </Text>
                  <View style={styles.dayLine} />
                </View>
              ) : null}
              {m.kind === 'agreement' ? (
                firstMessageFor[m.agreement_id ?? ''] === m.id && agreements[m.agreement_id ?? ''] ? (
                  <View style={styles.agreementWrap}>
                    <AgreementCard
                      agreement={agreements[m.agreement_id!]!}
                      me={me!}
                      otherName={conv.other_name}
                      reviewed={reviewed.has(m.agreement_id!)}
                      reviewedBefore={reviewedBefore}
                      onChanged={() => {
                        loadAgreements();
                        reloadMessages();
                      }}
                      otherId={conv.other_id}
                      department={listing?.department ?? null}
                      onBookMore={listing?.department === 'undervisning' ? (ag) => setAgreementForm(continueSeries(ag)) : undefined}
                      onCounter={(ag) => setAgreementForm(fromAgreement(ag, { kind: 'counter', agreementId: ag.id }))}
                      onProposeChange={(ag) => setAgreementForm(fromAgreement(ag, { kind: 'change', agreementId: ag.id }))}
                      pendingChange={Object.values(agreements).some((x) => x.replaces === m.agreement_id && x.status === 'proposed')}
                      replacing={agreements[m.agreement_id!]?.replaces ? (agreements[agreements[m.agreement_id!]!.replaces!] ?? null) : null}
                      listingToClose={
                        listing && listing.type === 'request' && listing.profile_id === me && listing.status === 'active' ? { id: listing.id } : null
                      }
                    />
                  </View>
                ) : (
                  <View style={styles.systemRow}>
                    <WhoDot mine={mine} />
                    <Text variant="label" style={styles.systemLine}>
                      {mine ? 'Du' : first} · {m.body} · {clock(m.created_at)}
                    </Text>
                  </View>
                )
              ) : m.kind === 'offer' ? (
                <View style={[styles.offer, mine ? styles.right : styles.left]}>
                  <View style={styles.sender}>
                    <WhoDot mine={mine} />
                    <Text variant="label" color={colors.ink}>
                      {mine ? 'Dit tilbud' : `Tilbud fra ${first}`} · {clock(m.created_at)}
                    </Text>
                  </View>
                  <Text style={styles.offerPrice}>{kr.format(m.offer_price ?? 0)} kr.</Text>
                  {m.body ? <Text style={styles.offerBody}>{m.body}</Text> : null}
                  {!mine && conv.listing_owner_id === me ? (
                    <Pressable
                      onPress={() => setAgreementForm({ title: conv.listing_title ?? '', price: m.offer_price, mode: { kind: 'offer', offerId: m.id } })}
                      style={styles.offerAction}>
                      <Text variant="label" color={colors.ink}>
                        Acceptér tilbuddet →
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : (
                <View style={[styles.msgRow, mine ? styles.rowMine : styles.rowTheirs, groupStart && styles.groupStart]}>
                  {!mine ? (
                    <View style={styles.avatarSlot}>{groupEnd ? <Avatar name={conv.other_name} url={conv.other_avatar_url} size={28} /> : null}</View>
                  ) : null}
                  <View style={styles.bubbleCol}>
                    <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
                      <Text color={mine ? colors.paper : colors.ink} style={styles.bubbleText}>
                        {m.body}
                      </Text>
                    </View>
                    {groupEnd ? (
                      <View style={[styles.sender, mine && styles.whoMine]}>
                        <WhoDot mine={mine} />
                        <Text variant="mono" style={styles.time}>
                          {clock(m.created_at)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              )}
            </View>
          );
        })}
        {agreementForm ? (
          <View
            style={styles.agreementWrap}
            onLayout={(e) => {
              if (formScrolled.current) return;
              formScrolled.current = true;
              scroll.current?.scrollTo({ y: Math.max(0, e.nativeEvent.layout.y - 12), animated: true });
            }}>
            <AgreementForm
              conversationId={id}
              defaults={agreementForm}
              listing={listingContext}
              me={me!}
              otherId={conv.other_id}
              otherName={conv.other_name}
              onCancel={() => setAgreementForm(null)}
              onDone={() => {
                setAgreementForm(null);
                loadAgreements();
                reloadMessages();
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
          <Text variant="small" center>
            Brugeren har slettet sin profil. Du kan ikke svare.
          </Text>
        </View>
      ) : (
        <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          {/* Ingen aftale endnu: forklar, at kun aftaler lavet her giver anmeldelser */}
          {!agreementForm && Object.keys(agreements).length === 0 && messages.filter((m) => m.kind === 'text').length >= 2 ? (
            <View style={styles.hint}>
              <Text variant="small" color={colors.ink}>
                {listingContext?.myRole === 'seller'
                  ? 'Er I enige? Tryk “+ Lav aftale”. Kun aftaler lavet her kan give anmeldelser på din profil.'
                  : 'Er I enige? Tryk “+ Lav aftale”, så står det hele skriftligt – og du kan anmelde bagefter.'}
              </Text>
            </View>
          ) : null}
          <View style={styles.composerInner}>
            <Pressable
              onPress={async () => {
                if (agreementForm) return setAgreementForm(null);
                // Advar, hvis der allerede er et forslag, der venter på svar
                const pending = Object.values(agreements).some((ag) => ag.status === 'proposed');
                if (pending && !(await confirmAsync('Der venter allerede et forslag', 'Vil du lave et nyt forslag alligevel? Du kan også svare på det, der venter.', 'Lav nyt'))) return;
                setAgreementForm({ title: conv.listing_title ?? '' });
              }}
              style={[styles.agreeBtn, agreementForm && styles.agreeBtnOn]}
              accessibilityLabel="Foreslå en aftale">
              <Text variant="label" color={colors.ink}>
                {agreementForm ? 'Luk aftale' : '+ Lav aftale'}
              </Text>
            </Pressable>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={`Skriv til ${first}`}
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

const col = { width: '100%', maxWidth: CHAT_WIDTH + pagePadding * 2, alignSelf: 'center', paddingHorizontal: pagePadding } as const;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1, flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: colors.paper },
  bg: { backgroundColor: colors.paper },
  link: { textDecorationLine: 'underline' },
  header: { backgroundColor: colors.ink },
  headerInner: { ...col, flexDirection: 'row', alignItems: 'center', gap: 16, paddingBottom: 12 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  whoName: { fontFamily: fonts.condensed, fontSize: 22, lineHeight: 24, color: colors.paper },
  listingCard: { backgroundColor: colors.card, borderBottomWidth: border, borderBottomColor: colors.ink },
  listingInner: { ...col, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  thumb: { width: 52, height: 52, borderWidth: border, borderColor: colors.ink, overflow: 'hidden' },
  listingTitle: { fontFamily: fonts.condensed, fontSize: 19, lineHeight: 22 },
  seeListing: { color: colors.accent },
  messages: { ...col, paddingVertical: 16, flexGrow: 1 },
  emptyBox: { borderWidth: border, borderStyle: 'dashed', borderColor: colors.muted, padding: 16, gap: 6, marginTop: 16 },
  emptyTitle: { fontFamily: fonts.condensed, fontSize: 22, lineHeight: 24 },
  daySep: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 14 },
  dayLine: { flex: 1, height: 1, backgroundColor: colors.soft },
  dayText: { color: colors.muted },
  msgRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 3 },
  groupStart: { marginTop: 12 },
  rowMine: { justifyContent: 'flex-end' },
  rowTheirs: { justifyContent: 'flex-start' },
  avatarSlot: { width: 28 },
  bubbleCol: { maxWidth: '78%', gap: 3 },
  bubble: { paddingVertical: 10, paddingHorizontal: 14, borderWidth: border },
  bubbleText: { fontSize: 16, lineHeight: 22 },
  mine: { backgroundColor: colors.ink, borderColor: colors.ink, borderRightWidth: 5, borderRightColor: ME_COLOR },
  theirs: { backgroundColor: colors.card, borderColor: colors.ink, borderLeftWidth: 5, borderLeftColor: OTHER_COLOR },
  time: { color: colors.muted, fontSize: 11 },
  left: { alignSelf: 'flex-start' },
  right: { alignSelf: 'flex-end' },
  sender: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  whoMine: { justifyContent: 'flex-end' },
  systemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginVertical: 10, paddingHorizontal: 8 },
  offer: { maxWidth: '85%', minWidth: 220, backgroundColor: colors.card, borderWidth: border, borderColor: colors.ink, padding: 12, gap: 4, marginTop: 12 },
  offerPrice: { fontFamily: fonts.condensed, fontSize: 28, lineHeight: 30 },
  offerBody: { marginTop: 4 },
  offerAction: { borderTopWidth: 1, borderTopColor: colors.ink, marginTop: 8, paddingTop: 8 },
  agreementWrap: { marginVertical: 12 },
  systemLine: { color: colors.muted, flexShrink: 1, textAlign: 'center' },
  agreeBtn: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.yellow, paddingHorizontal: 12, justifyContent: 'center', minHeight: 46 },
  agreeBtnOn: { backgroundColor: colors.card },
  error: { ...col, paddingBottom: 6 },
  composer: { backgroundColor: colors.card, borderTopWidth: border, borderTopColor: colors.ink, paddingTop: 10 },
  composerInner: { ...col, flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  hint: { ...col, paddingBottom: 8 },
  input: {
    flex: 1,
    borderWidth: border,
    borderColor: colors.ink,
    backgroundColor: colors.paper,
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

// Det fra opslaget, der hører med i en aftale – så begge kan se, hvad prisen dækker
function listingDetails(l: FeedListing): string {
  const parts: string[] = [];
  if (l.lesson_minutes && l.department === 'undervisning') parts.push(`Lektioner á ${l.lesson_minutes} min.`);
  if (l.price_note) parts.push(l.price_note);
  if (l.department === 'livemusik' && l.own_gear) parts.push(l.type === 'offer' ? 'Medbringer eget lydanlæg.' : 'Musikerne medbringer selv lydanlæg.');
  if (l.department === 'livemusik' && l.gear_needs) parts.push((l.type === 'offer' ? 'Behov på stedet: ' : 'På stedet: ') + l.gear_needs);
  return parts.join('\n');
}

// "Book flere lektioner": samme tid, pris og betalingsform – starter ugen efter sidste lektion
function continueSeries(ag: Agreement): AgreementDefaults {
  const today = todayIso();
  // Ugen efter sidste lektion – med samme tid som den sidste lektion
  const last = lessonSlots(ag).at(-1);
  let next = last ? addDaysIso(last.date, 7) : null;
  while (next && next < today) next = addDaysIso(next, 7);
  return {
    title: ag.title,
    price: ag.price,
    date: next,
    startTime: last?.start ?? ag.start_time,
    endTime: last?.end ?? ag.end_time,
    lessons: ag.lesson_count,
    plan: ag.payment_plan,
    description: ag.description,
    mode: { kind: 'new' },
  };
}

// Formularens udgangspunkt ud fra en eksisterende aftale (ændringsforslag)
function fromAgreement(ag: Agreement, mode: NonNullable<AgreementDefaults['mode']>): AgreementDefaults {
  return {
    title: ag.title,
    price: ag.price,
    date: ag.date,
    startTime: ag.start_time,
    endTime: ag.end_time,
    lessons: ag.lesson_count,
    plan: ag.payment_plan,
    customLessons: ag.schedule === 'custom' ? lessonSlots(ag).map((x) => ({ date: x.date, startTime: x.start, endTime: x.end })) : null,
    description: ag.description,
    mode,
  };
}
