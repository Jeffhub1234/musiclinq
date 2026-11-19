import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';
import { formatClock, sendOffer, startConversation } from '@/lib/messages';
import { supabase } from '@/lib/supabase';
import type { ConversationRow, OfferRow } from '@/lib/types';

import { Avatar } from './Avatar';
import { Button } from './Button';
import { Input } from './Input';
import { Text } from './Text';

const kr = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 0 });

// Formular til at sende et tilbud på et søger-opslag. Starter en samtale med ejeren.
export function OfferForm({ listingId, ownerId, me, budget, onCancel }: { listingId: string; ownerId: string; me: string; budget: string; onCancel: () => void }) {
  const router = useRouter();
  const [price, setPrice] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    const n = Number(price);
    if (!price || !Number.isFinite(n)) return setError('Skriv din pris.');
    if (message.trim().length < 10) return setError('Skriv et par linjer om, hvorfor du er den rette.');
    setBusy(true);
    setError('');
    try {
      const conv = await startConversation(ownerId, listingId);
      await sendOffer(conv, me, Math.round(n), message.trim());
      router.push({ pathname: '/samtale/[id]', params: { id: conv } });
    } catch {
      setError('Tilbuddet blev ikke sendt. Prøv igen.');
      setBusy(false);
    }
  }

  return (
    <View style={styles.form}>
      <Input
        label="Din pris (kr.)"
        value={price}
        onChangeText={(t) => setPrice(t.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
        placeholder="Fx 12000"
        hint={budget}
      />
      <Input label="Besked" value={message} onChangeText={setMessage} multiline placeholder="Hvad har du lavet før? Link gerne til dit arbejde." />
      {error ? (
        <Text variant="mono" color={colors.danger}>
          → {error}
        </Text>
      ) : null}
      <Button title="Send tilbud" full onPress={submit} loading={busy} />
      <Pressable onPress={onCancel}>
        <Text variant="mono" center style={styles.cancel}>
          Annullér
        </Text>
      </Pressable>
    </View>
  );
}

// Ejeren af et søger-opslag ser alle tilbud samlet
export function OffersList({ listingId }: { listingId: string }) {
  const router = useRouter();
  const [rows, setRows] = useState<OfferRow[] | null>(null);

  useEffect(() => {
    let active = true;
    supabase
      .from('listing_offers')
      .select('*')
      .eq('listing_id', listingId)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (active) setRows((data as OfferRow[]) ?? []);
      });
    return () => {
      active = false;
    };
  }, [listingId]);

  if (rows === null) return null;

  return (
    <View style={styles.list}>
      <Text variant="label">Tilbud · {rows.length}</Text>
      {rows.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="small">Ingen tilbud endnu. Når nogen sender et, dukker det op her og i Beskeder.</Text>
        </View>
      ) : (
        rows.map((o) => (
          <Pressable
            key={o.id}
            onPress={() => router.push({ pathname: '/samtale/[id]', params: { id: o.conversation_id } })}
            style={({ hovered }: { hovered?: boolean }) => [styles.offer, hovered && styles.offerHover]}>
            <Avatar name={o.sender_name} url={o.sender_avatar_url} size={44} />
            <View style={styles.flex}>
              <View style={styles.offerTop}>
                <Text style={styles.name} numberOfLines={1}>
                  {o.sender_name}
                </Text>
                <Text style={styles.price}>{kr.format(o.offer_price)} kr.</Text>
              </View>
              <Text variant="small">
                {o.sender_rating_count > 0 ? `★ ${o.sender_rating_avg?.toFixed(1).replace('.', ',')} (${o.sender_rating_count}) · ` : ''}
                {formatClock(o.created_at)}
              </Text>
              <Text numberOfLines={3} style={styles.body}>
                {o.body}
              </Text>
              <Text variant="label" color={colors.accent} style={styles.reply}>
                Svar i beskeder →
              </Text>
            </View>
          </Pressable>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  form: { gap: 14, marginTop: 18 },
  cancel: { textDecorationLine: 'underline' },
  list: { gap: 10, maxWidth: 720 },
  empty: { borderWidth: border, borderStyle: 'dashed', borderColor: colors.muted, padding: 14 },
  offer: { flexDirection: 'row', gap: 12, borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, padding: 14 },
  offerHover: { backgroundColor: colors.paper },
  offerTop: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  name: { flex: 1, fontFamily: fonts.bold },
  price: { fontFamily: fonts.condensed, fontSize: 22, lineHeight: 24 },
  body: { marginTop: 6 },
  reply: { marginTop: 8 },
});

type Inquiry = ConversationRow & { offer_price: number | null };

// Alle, der har skrevet om et opslag – med deres tilbud, hvis de har sendt et. Kun for ejeren.
export function InquiriesList({ listingId, isRequest }: { listingId: string; isRequest: boolean }) {
  const router = useRouter();
  const [rows, setRows] = useState<Inquiry[] | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      supabase.from('my_conversations').select('*').eq('listing_id', listingId).not('last_message_at', 'is', null).order('last_message_at', { ascending: false }),
      supabase.from('listing_offers').select('conversation_id, offer_price, created_at').eq('listing_id', listingId).order('created_at', { ascending: false }),
    ]).then(([{ data: convs }, { data: offers }]) => {
      if (!active) return;
      const latest = new Map<string, number>();
      for (const o of (offers as { conversation_id: string; offer_price: number }[]) ?? []) if (!latest.has(o.conversation_id)) latest.set(o.conversation_id, o.offer_price);
      setRows(((convs as ConversationRow[]) ?? []).map((c) => ({ ...c, offer_price: latest.get(c.id) ?? null })));
    });
    return () => {
      active = false;
    };
  }, [listingId]);

  if (rows === null) return null;

  return (
    <View style={styles.list}>
      <Text variant="h3">
        {isRequest ? 'Tilbud og henvendelser' : 'Henvendelser'} · {rows.length}
      </Text>
      {rows.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="small">
            {isRequest ? 'Ingen har sendt tilbud endnu.' : 'Ingen har skrevet endnu.'} Når nogen gør, dukker de op her og i Beskeder.
          </Text>
        </View>
      ) : (
        rows.map((c) => (
          <Pressable
            key={c.id}
            onPress={() => router.push({ pathname: '/samtale/[id]', params: { id: c.id } })}
            style={({ hovered }: { hovered?: boolean }) => [styles.offer, hovered && styles.offerHover]}>
            <Avatar name={c.other_name} url={c.other_avatar_url} size={44} />
            <View style={styles.flex}>
              <View style={styles.offerTop}>
                <Text style={styles.name} numberOfLines={1}>
                  {c.other_name}
                  {c.unread ? '  ●' : ''}
                </Text>
                {c.offer_price != null ? <Text style={styles.price}>Tilbud: {kr.format(c.offer_price)} kr.</Text> : null}
              </View>
              <Text variant="small">{c.last_message_at ? formatClock(c.last_message_at) : ''}</Text>
              <Text numberOfLines={2} style={styles.body}>
                {c.last_message_preview}
              </Text>
              <Text variant="label" color={colors.accent} style={styles.reply}>
                Åbn samtalen →
              </Text>
            </View>
          </Pressable>
        ))
      )}
    </View>
  );
}
