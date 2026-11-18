import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Calendar } from '@/components/Calendar';
import { Chip, ChipRow } from '@/components/Chip';
import { ListingGrid } from '@/components/ListingGrid';
import { PortfolioList } from '@/components/PortfolioList';
import { ReportButton } from '@/components/ReportButton';
import { ReviewList } from '@/components/ReviewList';
import { Container, Screen } from '@/components/Screen';
import { SegmentedTabs } from '@/components/SegmentedTabs';
import { Text } from '@/components/Text';
import { border, colors } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { todayIso } from '@/lib/dates';
import { profileLinkFields } from '@/lib/links';
import { startConversation } from '@/lib/messages';
import { supabase } from '@/lib/supabase';
import type { FeedListing, PortfolioItem, Profile, PublicReview } from '@/lib/types';

type Tab = 'opslag' | 'portefolje' | 'anmeldelser' | 'kalender';

// Offentlig profilside: app.musiclinq.me/p/brugernavn
export default function PublicProfileScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const router = useRouter();
  const { session } = useSession();
  const { width } = useWindowDimensions();
  const wide = width >= 760;

  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [listings, setListings] = useState<FeedListing[]>([]);
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [tab, setTab] = useState<Tab>('opslag');
  const [contacting, setContacting] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: p } = await supabase.from('profiles').select('*').eq('username', username).maybeSingle();
      if (!active) return;
      setProfile((p as Profile | null) ?? null);
      if (!p) return;
      const [{ data: pf }, { data: av }, { data: ls }, { data: rv }] = await Promise.all([
        supabase.from('portfolio_items').select('*').eq('profile_id', p.id).order('sort').order('created_at'),
        supabase.from('availability_blocks').select('date').eq('profile_id', p.id).gte('date', todayIso()),
        supabase.from('listings_feed').select('*').eq('profile_id', p.id).eq('status', 'active').order('created_at', { ascending: false }),
        supabase.from('public_reviews').select('*').eq('to_profile_id', p.id).order('created_at', { ascending: false }).limit(50),
      ]);
      if (!active) return;
      setItems((pf as PortfolioItem[]) ?? []);
      setReviews((rv as PublicReview[]) ?? []);
      setListings(((ls as FeedListing[]) ?? []).filter((l) => !l.expires_at || new Date(l.expires_at) > new Date()));
      setBlocked(new Set(((av as { date: string }[]) ?? []).map((b) => b.date)));
    })();
    return () => {
      active = false;
    };
  }, [username]);

  if (profile === undefined) {
    return (
      <Screen>
        <ActivityIndicator color={colors.ink} />
      </Screen>
    );
  }

  if (!profile) {
    return (
      <Screen>
        <Text variant="h1">Profilen findes ikke</Text>
        <Text style={styles.gap}>Der er ingen med brugernavnet “{username}”.</Text>
        <Button title="Til forsiden" variant="ghost" onPress={() => router.replace('/')} style={styles.gap} />
      </Screen>
    );
  }

  const own = session?.user.id === profile.id;
  const where = [profile.headline, profile.city].filter(Boolean).join(' · ');
  const links = profileLinkFields.filter((f) => profile.links?.[f.key]);
  const segments: { key: Tab; label: string; count?: number }[] = [
    { key: 'opslag', label: 'Opslag', count: listings.length },
    { key: 'portefolje', label: 'Portefølje', count: items.length },
    { key: 'anmeldelser', label: 'Anmeldelser', count: reviews.length },
  ];
  if (blocked.size > 0) segments.push({ key: 'kalender', label: 'Optagede dage' });

  return (
    <Screen fullBleed>
      <View style={styles.hero}>
        <Container>
          <View style={[styles.head, wide && styles.headWide]}>
            <Avatar name={profile.name} url={profile.avatar_url} size={wide ? 112 : 80} />
            <View style={styles.flex}>
              <Text variant={wide ? 'h1' : 'h2'} color={colors.paper}>
                {profile.name}
              </Text>
              {where ? (
                <Text variant="lead" color={colors.soft}>
                  {where}
                </Text>
              ) : null}
              <View style={styles.statsRow}>
                <Stat value={profile.rating_count > 0 ? `★ ${profile.rating_avg?.toFixed(1).replace('.', ',')}` : '★ –'} label={profile.rating_count === 1 ? '1 anmeldelse' : `${profile.rating_count} anmeldelser`} />
                {profile.region ? <Stat value={profile.region} label="landsdel" /> : null}
              </View>
            </View>
            {own ? (
              <Button title="Redigér profil" variant="ghostLight" size="sm" onPress={() => router.push('/profil/rediger')} />
            ) : (
              <Button
                title={`Skriv til ${profile.name.split(' ')[0]}`}
                variant="yellow"
                size="sm"
                loading={contacting}
                onPress={async () => {
                  if (!session) return router.push('/login');
                  setContacting(true);
                  try {
                    const conv = await startConversation(profile.id);
                    router.push({ pathname: '/samtale/[id]', params: { id: conv } });
                  } finally {
                    setContacting(false);
                  }
                }}
              />
            )}
          </View>
        </Container>
      </View>

      <Container>
        {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}

        {profile.genres?.length ? (
          <View style={styles.block}>
            <Text variant="label" style={styles.blockLabel}>
              Genrer
            </Text>
            <ChipRow>
              {profile.genres.map((g) => (
                <Chip key={g} label={g} />
              ))}
            </ChipRow>
          </View>
        ) : null}

        {links.length ? (
          <View style={styles.block}>
            <Text variant="label" style={styles.blockLabel}>
              Find mig på
            </Text>
            <ChipRow>
              {links.map((f) => (
                <Chip key={f.key} label={`${f.label} ↗`} onPress={() => Linking.openURL(profile.links[f.key]!)} color={colors.accent} />
              ))}
            </ChipRow>
          </View>
        ) : null}

        <View style={styles.tabs}>
          <SegmentedTabs segments={segments} value={tab} onChange={setTab} />
        </View>

        {tab === 'opslag' ? (
          listings.length ? (
            <ListingGrid listings={listings} />
          ) : (
            <Empty text={own ? 'Du har ingen aktive opslag. Lav et under Mig → Mine opslag.' : `${profile.name} har ingen aktive opslag lige nu.`} />
          )
        ) : null}

        {tab === 'portefolje' ? (
          items.length ? (
            <PortfolioList items={items} />
          ) : (
            <Empty text={own ? 'Din portefølje er tom. Tilføj lydklip, billeder eller links under Mig → Portefølje.' : 'Ingen portefølje endnu.'} />
          )
        ) : null}

        {tab === 'anmeldelser' ? (
          reviews.length ? (
            <ReviewList reviews={reviews} />
          ) : (
            <Empty text={own ? 'Du har ingen anmeldelser endnu. De kommer, når du har gennemført aftaler her på Musiclinq.' : 'Ingen anmeldelser endnu.'} />
          )
        ) : null}

        {tab === 'kalender' ? (
          <View style={styles.calendar}>
            <Text variant="small" style={styles.gap}>
              Dage markeret som optaget. Alle andre dage er som udgangspunkt ledige – spørg alligevel.
            </Text>
            <Calendar blocked={blocked} />
          </View>
        ) : null}
        {!own ? (
          <View style={styles.report}>
            <ReportButton targetType="profile" targetId={profile.id} />
          </View>
        ) : null}
      </Container>
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text color={colors.paper} style={styles.statValue}>
        {value}
      </Text>
      <Text variant="label" color={colors.soft}>
        {label}
      </Text>
    </View>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <View style={styles.empty}>
      <Text variant="small">{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { marginTop: 12 },
  hero: { backgroundColor: colors.ink, paddingVertical: 28 },
  head: { gap: 16 },
  headWide: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  statsRow: { flexDirection: 'row', gap: 24, marginTop: 12 },
  stat: { gap: 2 },
  statValue: { fontSize: 18, lineHeight: 22 },
  bio: { marginTop: 4, maxWidth: 720 },
  block: { marginTop: 20 },
  blockLabel: { marginBottom: 8 },
  tabs: { marginTop: 28, marginBottom: 16, borderBottomWidth: border, borderBottomColor: colors.ink, paddingBottom: 12 },
  empty: { borderWidth: border, borderStyle: 'dashed', borderColor: colors.muted, padding: 16, maxWidth: 600 },
  calendar: { maxWidth: 520 },
  report: { marginTop: 32 },
});
