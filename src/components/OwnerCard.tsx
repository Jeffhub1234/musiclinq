import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import type { FeedListing, Profile } from '@/lib/types';

import { Avatar } from './Avatar';
import { Button } from './Button';
import { Stars } from './Stars';
import { Text } from './Text';

type Extra = Pick<Profile, 'headline' | 'city' | 'bio' | 'created_at'>;

// Tydeligt kort med personen bag opslaget – vises øverst ved siden af prisen
export function OwnerCard({ listing, color }: { listing: FeedListing; color: string }) {
  const router = useRouter();
  const [extra, setExtra] = useState<Extra | null>(null);

  useEffect(() => {
    let active = true;
    supabase
      .from('profiles')
      .select('headline, city, bio, created_at')
      .eq('id', listing.profile_id)
      .maybeSingle()
      .then(({ data }) => {
        if (active) setExtra((data as Extra | null) ?? null);
      });
    return () => {
      active = false;
    };
  }, [listing.profile_id]);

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

        {extra?.bio ? (
          <Text variant="small" numberOfLines={3} style={styles.bio}>
            {extra.bio}
          </Text>
        ) : null}
        {since ? <Text variant="mono" style={styles.since}>På Musiclinq siden {since}</Text> : null}

        {openProfile ? <Button title={`Se ${listing.owner_name.split(' ')[0]}s profil`} variant="ghost" size="sm" full onPress={openProfile} /> : null}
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
  bio: { color: colors.ink },
  since: { color: colors.muted, fontSize: 12 },
});
