import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { Trust } from '@/lib/trust';
import type { FeedListing, Profile } from '@/lib/types';

import { Avatar } from './Avatar';
import { Button } from './Button';
import { Stars } from './Stars';
import { Text } from './Text';
import { TrustPanel } from './TrustPanel';

export type OwnerExtra = Pick<Profile, 'headline' | 'city' | 'bio' | 'created_at'>;

/** Henter de profilfelter, kortet viser ud over dem i listings_feed */
export async function fetchOwnerExtra(profileId: string): Promise<OwnerExtra | null> {
  const { data } = await supabase.from('profiles').select('headline, city, bio, created_at').eq('id', profileId).maybeSingle();
  return (data as OwnerExtra | null) ?? null;
}

// Tydeligt kort med personen bag opslaget – vises øverst ved siden af prisen.
// Data hentes af siden (ikke her), så kortet kan skifte plads mellem telefon- og computerlayout uden at miste dem.
export function OwnerCard({
  listing,
  color,
  extra,
  trust,
}: {
  listing: FeedListing;
  color: string;
  extra: OwnerExtra | null;
  /** Tryghed fra profile_trust – null indtil den er hentet (eller migration 0013 mangler) */
  trust: Trust | null;
}) {
  const router = useRouter();
  const { session } = useSession();
  const own = session?.user.id === listing.profile_id;
  const first = listing.owner_name.split(' ')[0] ?? listing.owner_name;

  const rating = listing.owner_rating_avg ?? 0;
  const count = listing.owner_rating_count;
  const since = extra?.created_at ? new Date(extra.created_at).getFullYear() : null;
  const sub = [extra?.headline, extra?.city].filter(Boolean).join(' · ');
  const openProfile = listing.owner_username
    ? () => router.push({ pathname: '/p/[username]', params: { username: listing.owner_username! } })
    : undefined;

  return (
    <View style={styles.card}>
      <View style={[styles.band, { backgroundColor: color }]}>
        <Text variant="label" color={colors.paper}>
          {listing.type === 'offer' ? 'Tilbydes af' : 'Slået op af'}
        </Text>
      </View>
      <View style={styles.body}>
        <View style={styles.head}>
          <Avatar name={listing.owner_name} url={listing.owner_avatar_url} size={72} />
          <View style={styles.flex}>
            <Text style={styles.name}>{listing.owner_name}</Text>
            {sub ? <Text variant="small">{sub}</Text> : null}
          </View>
        </View>

        {trust ? (
          <View style={styles.trust}>
            <TrustPanel trust={trust} name={first} own={own} compact />
          </View>
        ) : (
          <View style={styles.rating}>
            {count > 0 ? (
              <>
                <Stars value={Math.round(rating)} size={18} />
                <Text style={styles.ratingText}>
                  {rating.toFixed(1).replace('.', ',')} · {count} {count === 1 ? 'anmeldelse' : 'anmeldelser'}
                </Text>
              </>
            ) : (
              <Text variant="small">Ingen anmeldelser endnu</Text>
            )}
          </View>
        )}

        {extra?.bio ? (
          <View style={styles.about}>
            <Text variant="label">Om {first}</Text>
            <Text numberOfLines={6} style={styles.bio}>
              {extra.bio}
            </Text>
            {openProfile && extra.bio.length > 220 ? (
              <Pressable onPress={openProfile}>
                <Text variant="mono" style={styles.readMore}>
                  Læs mere på profilen →
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : extra && own ? (
          <Pressable onPress={() => router.push('/profil/rediger')} style={styles.missing}>
            <Text variant="small">Du har ingen beskrivelse på din profil. Den vises her på dine opslag.</Text>
            <Text variant="mono" style={styles.readMore}>
              Skriv en beskrivelse →
            </Text>
          </Pressable>
        ) : null}
        {since && !trust ? <Text variant="mono" style={styles.since}>På Musiclinq siden {since}</Text> : null}

        {openProfile ? <Button title={`Se ${first}s profil`} variant="ghost" size="sm" full onPress={openProfile} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card },
  band: { paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: border, borderBottomColor: colors.ink },
  body: { padding: 16, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  flex: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.condensed, fontSize: 26, lineHeight: 28 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  ratingText: { fontFamily: fonts.bold, fontSize: 14 },
  trust: { borderTopWidth: 1, borderTopColor: colors.soft, paddingTop: 12 },
  about: { gap: 6, borderTopWidth: 1, borderTopColor: colors.soft, paddingTop: 12 },
  bio: { color: colors.ink, fontSize: 15, lineHeight: 22 },
  readMore: { textDecorationLine: 'underline', color: colors.muted, fontSize: 12 },
  missing: { gap: 6, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.muted, padding: 10 },
  since: { color: colors.muted, fontSize: 12 },
});
