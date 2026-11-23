import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Chip, ChipRow } from '@/components/Chip';
import { ListingGrid } from '@/components/ListingGrid';
import { PortfolioList } from '@/components/PortfolioList';
import { ReportButton } from '@/components/ReportButton';
import { ReviewList } from '@/components/ReviewList';
import { Container, Screen } from '@/components/Screen';
import { Stars } from '@/components/Stars';
import { Text } from '@/components/Text';
import { TrustPanel } from '@/components/TrustPanel';
import { departmentByKey } from '@/constants/departments';
import { border, colors, fonts } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { profileLinkFields } from '@/lib/links';
import { startConversation } from '@/lib/messages';
import { supabase } from '@/lib/supabase';
import { deptStatParts, fetchTrust, trustLevel, type DeptStat, type Trust } from '@/lib/trust';
import type { FeedListing, PortfolioItem, Profile, PublicReview } from '@/lib/types';

// Et element på siden, der kan rulles frem (web)
type Anchor = { scrollIntoView?: (o: ScrollIntoViewOptions) => void } | null;
const scrollToEl = (r: React.RefObject<Anchor>, smooth: boolean) =>
  r.current?.scrollIntoView?.({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });

// Offentlig profilside: musiclinq.me/p/brugernavn
export default function PublicProfileScreen() {
  // t: nyt nummer ved hvert tryk på 'Se anmeldelser', så siden ruller igen, selvom den allerede er åben
  const { username, vis, t: jumpAt } = useLocalSearchParams<{ username: string; vis?: string; t?: string }>();
  const router = useRouter();
  const { session } = useSession();
  const { width } = useWindowDimensions();
  const wide = width >= 760;

  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [listings, setListings] = useState<FeedListing[]>([]);
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [trust, setTrust] = useState<Trust | null>(null);
  // Vis kun opslag fra én afdeling (fra knappen på afdelingskortet)
  const [deptFilter, setDeptFilter] = useState<string | null>(null);
  // "Se anmeldelser" fra Min profil: rul ned til anmeldelserne, når alt er hentet og tegnet
  const scrollRef = useRef<ScrollViewInstance>(null);
  const bodyY = useRef(0);
  const reviewsY = useRef(0);
  // Direkte henvisninger til netop denne sides elementer – der kan ligge flere profilsider i baggrunden
  const reviewsAnchor = useRef<Anchor>(null);
  const listingsAnchor = useRef<Anchor>(null);
  useEffect(() => {
    if (vis !== 'anmeldelser' || !trust) return;
    // Billeder og afspillere i porteføljen får først deres højde, når de er hentet – og skubber anmeldelserne ned.
    // Derfor rulles der igen et par gange de første sekunder, så man ender det rigtige sted.
    const go = (smooth: boolean) => {
      // Web: browseren ruller hele siden. App: rul rullefladen til den målte position
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        scrollToEl(reviewsAnchor, smooth);
      } else {
        scrollRef.current?.scrollTo({ y: Math.max(0, bodyY.current + reviewsY.current - 12), animated: smooth });
      }
    };
    const timers = [setTimeout(() => go(true), 500), setTimeout(() => go(false), 1500), setTimeout(() => go(false), 2800)];
    return () => timers.forEach(clearTimeout);
  }, [vis, jumpAt, trust]);
  function showDept(key: string) {
    setDeptFilter(key);
    // På web: rul ned til opslagene
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      setTimeout(() => scrollToEl(listingsAnchor, true), 50);
    }
  }
  const [allReviews, setAllReviews] = useState(false);
  const [contacting, setContacting] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: p } = await supabase
        .from('profiles')
        .select(
          'id, username, name, avatar_url, headline, bio, postal_code, city, region, genres, links, rating_avg, rating_count, hidden, created_at',
        )
        .eq('username', username)
        .maybeSingle();
      if (!active) return;
      setProfile((p as Profile | null) ?? null);
      if (!p) return;
      const [{ data: pf }, { data: ls }, { data: rv }, t] = await Promise.all([
        supabase.from('portfolio_items').select('*').eq('profile_id', p.id).order('sort').order('created_at'),
        supabase.from('listings_feed').select('*').eq('profile_id', p.id).eq('status', 'active').order('created_at', { ascending: false }),
        supabase.from('public_reviews').select('*').eq('to_profile_id', p.id).order('created_at', { ascending: false }).limit(50),
        fetchTrust(p.id),
      ]);
      if (!active) return;
      setItems((pf as PortfolioItem[]) ?? []);
      setReviews((rv as PublicReview[]) ?? []);
      setListings(((ls as FeedListing[]) ?? []).filter((l) => !l.expires_at || new Date(l.expires_at) > new Date()));
      setTrust(t);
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
  const first = profile.name.split(' ')[0] ?? profile.name;
  const shownReviews = allReviews ? reviews : reviews.slice(0, 3);

  // Tal pr. afdeling: dem med aftaler + afdelinger, personen har opslag i (med 0)
  const deptStats: DeptStat[] = [...(trust?.stats ?? [])];
  for (const l of listings) {
    if (!deptStats.some((d) => d.department === l.department)) {
      deptStats.push({ department: l.department, people: 0, jobs: 0, lessons: 0, repeat: 0 });
    }
  }

  return (
    <Screen fullBleed scrollRef={scrollRef}>
      <View style={styles.hero}>
        <Container>
          <View style={[styles.head, wide && styles.headWide]}>
            <Avatar name={profile.name} url={profile.avatar_url} size={wide ? 264 : 112} />
            <View style={styles.flex}>
              <Text variant={wide ? 'h1' : 'h2'} color={colors.paper}>
                {profile.name}
              </Text>
              {where ? (
                <Text variant="lead" color={colors.soft}>
                  {where}
                </Text>
              ) : null}
              {trust ? (
                <View style={styles.badge}>
                  <Text variant="label" color={colors.ink}>
                    ✓ {trustLevel(trust).label} · {trustLevel(trust).score}/{trustLevel(trust).max}
                  </Text>
                </View>
              ) : null}
              <View style={styles.statsRow}>
                <Stat
                  value={profile.rating_count > 0 ? `★ ${profile.rating_avg?.toFixed(1).replace('.', ',')}` : '★ –'}
                  label={profile.rating_count === 1 ? '1 anmeldelse' : `${profile.rating_count} anmeldelser`}
                />
                <Stat value={String(items.length)} label="i porteføljen" />
                <Stat value={String(listings.length)} label={listings.length === 1 ? 'aktivt opslag' : 'aktive opslag'} />
              </View>
              {/* Gennemførte aftaler pr. afdeling – de tal, der giver mening for hver */}
              {deptStats.length ? (
                <View style={styles.deptStats}>
                  {deptStats.map((s) => {
                    const dept = s.department === 'andet' ? null : departmentByKey[s.department];
                    const open = listings.filter((l) => l.department === s.department).length;
                    // Hvorfor afdelingen står her: aktive opslag og/eller aftaler
                    const why = open ? `${open} ${open === 1 ? 'aktivt opslag' : 'aktive opslag'} her` : 'Ingen opslag lige nu';
                    return (
                      <View
                        key={s.department}
                        style={[styles.deptCard, !wide && styles.deptCardFull, { borderTopColor: dept?.color ?? colors.soft }]}>
                        <View style={[styles.deptBadge, { backgroundColor: dept?.color ?? colors.soft }]}>
                          <Text variant="label" color={colors.paper}>
                            {dept?.name ?? 'Andet'}
                          </Text>
                        </View>
                        <View style={styles.deptNums}>
                          {deptStatParts(s).map((x) => (
                            <View key={x.label} style={styles.deptNum}>
                              <Stat value={String(x.value)} label={x.label} />
                            </View>
                          ))}
                        </View>
                        <Pressable
                          onPress={() => open && showDept(s.department)}
                          disabled={!open}
                          style={({ hovered }: { hovered?: boolean }) => [
                            styles.deptWhy,
                            styles.deptWhyRow,
                            hovered && open > 0 && styles.deptWhyHover,
                          ]}
                          accessibilityRole="link">
                          <Text variant="label" color={colors.soft}>
                            {why}
                          </Text>
                          {open ? (
                            <Text variant="label" color={colors.yellow}>
                              Se opslag →
                            </Text>
                          ) : null}
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              ) : null}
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

      <View onLayout={(e) => (bodyY.current = e.nativeEvent.layout.y)}>
        <Container>
          {/* Beskrivelsen først – tryghed i siden (stor skærm) eller under (lille skærm) */}
          <View style={[styles.intro, wide && styles.introWide]}>
            <View style={styles.flex}>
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

              {profile.links?.email || profile.links?.phone ? (
                <View style={styles.block}>
                  <Text variant="label" style={styles.blockLabel}>
                    Kontakt
                  </Text>
                  <ChipRow>
                    {profile.links.email ? (
                      <Chip
                        label={`✉ ${profile.links.email}`}
                        onPress={() => Linking.openURL(`mailto:${profile.links.email}`)}
                        color={colors.accent}
                      />
                    ) : null}
                    {profile.links.phone ? (
                      <Chip
                        label={`☎ ${profile.links.phone}`}
                        onPress={() => Linking.openURL(`tel:${profile.links.phone!.replace(/[^\d+]/g, '')}`)}
                        color={colors.accent}
                      />
                    ) : null}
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
            </View>
            {trust ? (
              <View style={[styles.trustSmall, wide && styles.trustSide]}>
                <TrustPanel trust={trust} name={first} own={own} compact />
              </View>
            ) : null}
          </View>

          {/* Portefølje */}
          <Section
            title="Portefølje"
            count={items.length}
            color={colors.accent}
            action={own ? { label: 'Redigér portefølje', onPress: () => router.push('/profil/portefolje') } : undefined}>
            {items.length ? (
              <PortfolioList items={items} columns={wide ? 2 : 1} />
            ) : (
              <Empty
                text={
                  own
                    ? 'Din portefølje er tom. Lydklip, billeder og links viser andre, hvad du kan.'
                    : `${first} har ikke lagt noget i porteføljen endnu.`
                }
                action={own ? { label: '+ Tilføj til portefølje', onPress: () => router.push('/profil/portefolje') } : undefined}
              />
            )}
          </Section>

          {/* Anmeldelser */}
          <View ref={reviewsAnchor as never} nativeID="profil-anmeldelser" onLayout={(e) => (reviewsY.current = e.nativeEvent.layout.y)} />
          <Section
            title="Anmeldelser"
            count={profile.rating_count}
            color={colors.yellow}
            action={own ? { label: 'Mine aftaler', onPress: () => router.push('/profil/aftaler') } : undefined}>
            {reviews.length ? (
              <View style={[styles.reviews, wide && styles.reviewsWide]}>
                <RatingSummary avg={profile.rating_avg ?? 0} count={profile.rating_count} reviews={reviews} />
                <View style={styles.flex}>
                  <ReviewList reviews={shownReviews} />
                  {reviews.length > 3 ? (
                    <Button
                      title={allReviews ? 'Vis færre anmeldelser' : `Vis alle ${reviews.length} anmeldelser`}
                      variant="ghost"
                      size="sm"
                      onPress={() => setAllReviews((v) => !v)}
                      style={styles.more}
                    />
                  ) : null}
                </View>
              </View>
            ) : (
              <Empty
                text={
                  own
                    ? 'Du har ingen anmeldelser endnu. De kommer, når du har gennemført aftaler her på Musiclinq.'
                    : `${first} har ingen anmeldelser endnu.`
                }
                action={own ? { label: 'Se mine aftaler', onPress: () => router.push('/profil/aftaler') } : undefined}
              />
            )}
          </Section>

          {/* Opslag */}
          <View ref={listingsAnchor as never} nativeID="profil-opslag" />
          <Section
            title="Opslag"
            count={listings.length}
            color={colors.green}
            action={own ? { label: 'Mine opslag', onPress: () => router.push('/profil/opslag') } : undefined}>
            {deptFilter ? (
              <View style={styles.filterRow}>
                <Text variant="label">Viser kun {departmentByKey[deptFilter as keyof typeof departmentByKey]?.name.toLowerCase() ?? deptFilter}</Text>
                <Pressable onPress={() => setDeptFilter(null)}>
                  <Text variant="mono" style={styles.filterClear}>
                    Vis alle opslag
                  </Text>
                </Pressable>
              </View>
            ) : null}
            {listings.length ? (
              <ListingGrid listings={deptFilter ? listings.filter((l) => l.department === deptFilter) : listings} />
            ) : (
              <Empty
                text={own ? 'Du har ingen aktive opslag.' : `${first} har ingen aktive opslag lige nu.`}
                action={own ? { label: '+ Opret et opslag', onPress: () => router.push('/profil/opslag/ny') } : undefined}
              />
            )}
          </Section>

          {!own ? (
            <View style={styles.report}>
              <ReportButton targetType="profile" targetId={profile.id} />
            </View>
          ) : null}
        </Container>
      </View>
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

function Section({
  title,
  count,
  color,
  action,
  children,
}: {
  title: string;
  count?: number;
  color: string;
  /** Link i overskriften, fx "Redigér portefølje →" (kun på ens egen profil) */
  action?: { label: string; onPress: () => void };
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <View style={[styles.sectionMark, { backgroundColor: color }]} />
        <Text variant="h2" style={styles.sectionTitle}>
          {title}
        </Text>
        {count !== undefined ? (
          <View style={styles.count}>
            <Text variant="label" color={colors.paper}>
              {count}
            </Text>
          </View>
        ) : null}
        {action ? (
          <Pressable onPress={action.onPress} style={styles.sectionAction} accessibilityRole="link">
            <Text variant="label" color={colors.accent}>
              {action.label} →
            </Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

// Stort gennemsnit + fordeling af stjerner
function RatingSummary({ avg, count, reviews }: { avg: number; count: number; reviews: PublicReview[] }) {
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, c: reviews.filter((r) => r.rating === n).length }));
  const max = Math.max(1, ...dist.map((d) => d.c));
  return (
    <View style={styles.summary}>
      <Text style={styles.summaryAvg}>{avg.toFixed(1).replace('.', ',')}</Text>
      <Stars value={Math.round(avg)} size={22} />
      <Text variant="small">
        {count} {count === 1 ? 'anmeldelse' : 'anmeldelser'}
      </Text>
      <View style={styles.dist}>
        {dist.map((d) => (
          <View key={d.n} style={styles.distRow}>
            <Text variant="mono" style={styles.distN}>
              {d.n}★
            </Text>
            <View style={styles.distTrack}>
              <View style={[styles.distBar, { width: `${(d.c / max) * 100}%` }]} />
            </View>
            <Text variant="mono" style={styles.distC}>
              {d.c}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Empty({ text, action }: { text: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={styles.empty}>
      <Text variant="small">{text}</Text>
      {action ? <Button title={action.label} size="sm" onPress={action.onPress} style={styles.emptyBtn} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { marginTop: 12 },
  hero: { backgroundColor: colors.ink, paddingVertical: 28 },
  head: { gap: 16 },
  headWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 40 },
  statsRow: { flexDirection: 'row', gap: 24, marginTop: 12, flexWrap: 'wrap' },
  deptStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 16 },
  deptCard: { width: 264, borderWidth: 1, borderColor: '#3a3833', borderTopWidth: 4, padding: 12, gap: 12 },
  deptCardFull: { width: '100%' },
  deptBadge: { paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
  deptWhyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  deptWhyHover: { opacity: 0.8 },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 12, flexWrap: 'wrap' },
  filterClear: { textDecorationLine: 'underline' },
  deptWhy: { borderTopWidth: 1, borderTopColor: '#3a3833', paddingTop: 8 },
  deptNums: { flexDirection: 'row' },
  deptNum: { flex: 1 },
  stat: { gap: 2 },
  statValue: { fontSize: 18, lineHeight: 22 },
  intro: { gap: 20, marginBottom: 8 },
  introWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 40 },
  trustSide: { width: 340, flexShrink: 0 },
  trustSmall: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, padding: 14, maxWidth: 420 },
  sectionAction: { marginLeft: 'auto' },
  emptyBtn: { marginTop: 12, alignSelf: 'flex-start' },
  badge: { alignSelf: 'flex-start', backgroundColor: colors.yellow, paddingHorizontal: 8, paddingVertical: 4, marginTop: 10 },
  bio: { marginTop: 4, maxWidth: 720 },
  block: { marginTop: 20 },
  blockLabel: { marginBottom: 8 },
  section: { marginTop: 40 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: border,
    borderBottomColor: colors.ink,
    paddingBottom: 10,
    marginBottom: 18,
  },
  sectionMark: { width: 14, height: 14, borderWidth: border, borderColor: colors.ink },
  sectionTitle: { flexShrink: 1 },
  count: { backgroundColor: colors.ink, paddingHorizontal: 8, paddingVertical: 2 },
  reviews: { gap: 20 },
  reviewsWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 28 },
  summary: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, padding: 18, gap: 6, minWidth: 240 },
  summaryAvg: { fontFamily: fonts.display, fontSize: 64, lineHeight: 60 },
  dist: { gap: 4, marginTop: 10, alignSelf: 'stretch' },
  distRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  distN: { width: 28, fontSize: 12 },
  distTrack: { flex: 1, height: 8, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.ink },
  distBar: { height: '100%', backgroundColor: colors.ink },
  distC: { width: 20, fontSize: 12, textAlign: 'right' },
  more: { marginTop: 12, alignSelf: 'flex-start' },
  empty: { borderWidth: border, borderStyle: 'dashed', borderColor: colors.muted, padding: 16, maxWidth: 600 },
  report: { marginTop: 32 },
});
