import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AgreementCard } from '@/components/AgreementCard';
import { AgreementForm, type AgreementDefaults } from '@/components/AgreementForm';
import { Avatar } from '@/components/Avatar';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { colors, fonts, narrowWidth, pagePadding } from '@/constants/theme';
import { continueSeries, fromAgreement, listingContextFor, pendingChangeFor, replacedByFor, useConversationAgreements } from '@/lib/agreementData';
import { useSession } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { ConversationRow, FeedListing } from '@/lib/types';

// Én aftale på sin egen skærm: alle detaljer og knapper samlet ét sted
export default function AgreementScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { session } = useSession();
  const me = session?.user.id;

  const [convId, setConvId] = useState<string | undefined>(undefined);
  const [missing, setMissing] = useState(false);
  const [conv, setConv] = useState<ConversationRow | null>(null);
  const [listing, setListing] = useState<FeedListing | null>(null);
  const [form, setForm] = useState<AgreementDefaults | null>(null);
  const { agreements, reviewed, reviewedBefore, reload, loaded } = useConversationAgreements(convId, me);

  // Find samtalen, aftalen hører til
  useEffect(() => {
    if (!me || !id) return;
    let active = true;
    (async () => {
      const { data: a } = await supabase.from('agreements').select('conversation_id').eq('id', id).maybeSingle();
      if (!active) return;
      if (!a) return setMissing(true);
      const cid = (a as { conversation_id: string }).conversation_id;
      setConvId(cid);
      const { data: c } = await supabase.from('my_conversations').select('*').eq('id', cid).maybeSingle();
      if (!active) return;
      const row = (c as ConversationRow | null) ?? null;
      setConv(row);
      if (row?.listing_id) {
        const { data: l } = await supabase.from('listings_feed').select('*').eq('id', row.listing_id).maybeSingle();
        if (active) setListing((l as FeedListing | null) ?? null);
      }
    })();
    return () => {
      active = false;
    };
  }, [id, me]);

  // Hent aftalerne – og hold dem opdateret, hvis den anden svarer imens
  useEffect(() => {
    if (!convId) return;
    reload();
    const channel = supabase
      .channel(`agreement-${convId}-${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'agreements',
          filter: `conversation_id=eq.${convId}`,
        },
        () => reload(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [convId, reload]);

  const a = id ? agreements[id] : undefined;

  if (missing) {
    return (
      <Screen contentStyle={styles.content}>
        <Text variant="h2">Aftalen findes ikke</Text>
        <Text variant="small">Den er måske slettet, eller du har ikke adgang til den.</Text>
      </Screen>
    );
  }
  if (!me || !a || !conv || !loaded) {
    return (
      <Screen contentStyle={styles.content}>
        <ActivityIndicator color={colors.ink} />
      </Screen>
    );
  }

  const first = conv.other_name.split(' ')[0] ?? conv.other_name;
  const pending = pendingChangeFor(agreements, a.id);
  const replacedBy = replacedByFor(agreements, a.id);
  // Ændring eller modforslag til denne aftale
  const editing = form?.mode?.kind === 'change' || form?.mode?.kind === 'counter';
  const toChat = () => router.push({ pathname: '/samtale/[id]', params: { id: conv.id } });

  return (
    <Screen contentStyle={styles.content}>
      {/* Tilbage til samtalen – med den anden person */}
      <Pressable onPress={toChat} style={styles.back} accessibilityRole="link">
        <Text variant="label">← Samtalen med {first}</Text>
      </Pressable>
      <View style={styles.head}>
        <Avatar name={conv.other_name} url={conv.other_avatar_url} size={44} />
        <View style={styles.flex}>
          <Text variant="label">Aftale med</Text>
          <Text style={styles.name}>{conv.other_name}</Text>
        </View>
      </View>
      {conv.listing_title ? <Text variant="small">Fra opslaget “{conv.listing_title}”</Text> : null}

      {/* Mens man retter aftalen, står ændringen alene – "Nu" vises øverst i formularen */}
      {!editing ? (
        <View style={styles.card}>
          <AgreementCard
            full
            agreement={a}
            me={me}
            otherName={conv.other_name}
            otherId={conv.other_id}
            department={listing?.department ?? null}
            reviewed={reviewed.has(a.id)}
            reviewedBefore={reviewedBefore}
            onChanged={reload}
            onCounter={(ag) => setForm(fromAgreement(ag, { kind: 'counter', agreementId: ag.id }))}
            onProposeChange={(ag) => setForm(fromAgreement(ag, { kind: 'change', agreementId: ag.id }))}
            onBookMore={listing?.department === 'undervisning' ? (ag) => setForm(continueSeries(ag)) : undefined}
            pendingChangeId={pending?.id ?? null}
            replacedById={replacedBy?.id ?? null}
            replacing={a.replaces ? (agreements[a.replaces] ?? null) : null}
            listingToClose={
              listing && listing.type === 'request' && listing.profile_id === me && listing.status === 'active' ? { id: listing.id } : null
            }
          />
        </View>
      ) : null}

      {form ? (
        <AgreementForm
          conversationId={conv.id}
          defaults={form}
          listing={listingContextFor(listing, me)}
          me={me}
          otherId={conv.other_id}
          otherName={conv.other_name}
          current={editing ? a : null}
          onCancel={() => setForm(null)}
          onDone={(newId) => {
            setForm(null);
            // Et nyt forslag er en ny aftale – vis den
            if (newId && newId !== a.id)
              router.replace({
                pathname: '/aftale/[id]',
                params: { id: newId },
              });
            else reload();
          }}
        />
      ) : null}

      <Pressable onPress={toChat} style={styles.chat}>
        <Text variant="mono" style={styles.link}>
          Skriv til {first} i samtalen →
        </Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    maxWidth: narrowWidth + pagePadding * 2,
    gap: 14,
    paddingBottom: 40,
  },
  back: { alignSelf: 'flex-start' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  name: { fontFamily: fonts.condensed, fontSize: 26, lineHeight: 28 },
  card: { marginTop: 6 },
  chat: { alignSelf: 'flex-start', marginTop: 8 },
  link: { textDecorationLine: 'underline' },
});
