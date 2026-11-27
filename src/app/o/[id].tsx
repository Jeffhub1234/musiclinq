import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip, ChipRow } from '@/components/Chip';
import { ImageGallery } from '@/components/ImageGallery';
import { InquiriesList, OfferForm } from '@/components/Offers';
import { fetchOwnerExtra, OwnerCard, type OwnerExtra } from '@/components/OwnerCard';
import { ReportButton } from '@/components/ReportButton';
import { Container, Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { MusicEmbed } from '@/components/MusicEmbed';
import { VideoEmbed } from '@/components/VideoEmbed';
import { departmentByKey } from '@/constants/departments';
import { colors, fonts } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { formatDateDa } from '@/lib/dates';
import { useFavorites } from '@/lib/favorites';
import { categoriesText, commitmentLabel, formatPlace, formatPrice, isExpired, statusLabel, timeAgo, typeLabel } from '@/lib/listings';
import { startConversation } from '@/lib/messages';
import { isMusicUrl } from '@/lib/music';
import { logEvent } from '@/lib/events';
import { supabase } from '@/lib/supabase';
import { deptStatText, fetchTrust, trustLevel, type Trust } from '@/lib/trust';
import type { FeedListing } from '@/lib/types';

// Opslagsside: musiclinq.me/o/<id>
export default function ListingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { session } = useSession();
  const { isFavorite, toggle } = useFavorites();
  const { width } = useWindowDimensions();
  const wide = width >= 860;
  const [listing, setListing] = useState<FeedListing | null | undefined>(undefined);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [showOffer, setShowOffer] = useState(false);
  const myId = session?.user.id;
  const [ownerExtra, setOwnerExtra] = useState<OwnerExtra | null>(null);
  const [trust, setTrust] = useState<Trust | null>(null);

  useEffect(() => {
    let active = true;
    supabase
      .from('listings_feed')
      .select('*')
      .eq('id', id)
      .maybeSingle()
      .then(async ({ data }) => {
        if (!active) return;
        setListing((data as FeedListing | null) ?? null);
        // Ejerens egne visninger tæller ikke med i statistikken
        if (data && (data as FeedListing).profile_id !== myId)
          logEvent('listing_view', { department: (data as FeedListing).department, listingId: (data as FeedListing).id });
        if (data) {
          const ownerId = (data as FeedListing).profile_id;
          const [extra, t] = await Promise.all([fetchOwnerExtra(ownerId), fetchTrust(ownerId)]);
          if (!active) return;
          setOwnerExtra(extra);
          setTrust(t);
        }
      });
    return () => {
      active = false;
    };
  }, [id, myId]);

  if (listing === undefined) {
    return (
      <Screen>
        <ActivityIndicator color={colors.ink} />
      </Screen>
    );
  }

  if (!listing) {
    return (
      <Screen>
        <Text variant="h1">Opslaget findes ikke</Text>
        <Text style={styles.gap}>Det er måske lukket eller slettet.</Text>
        <Button title="Se andre opslag" variant="ghost" onPress={() => router.replace('/')} style={styles.gap} />
      </Screen>
    );
  }

  const dept = departmentByKey[listing.department];
  const own = session?.user.id === listing.profile_id;
  const inactive = listing.status !== 'active' || isExpired(listing);
  const fav = isFavorite(listing.id);
  const firstName = listing.owner_name.split(' ')[0] ?? listing.owner_name;
  const unpaid = listing.price_unit === 'none';

  async function contact() {
    logEvent('contact_click', { department: listing!.department, listingId: listing!.id });
    if (!session) return router.push('/login');
    // Ulønnede opslag (fx bandmedlem): skriv direkte – et tilbud med pris giver ikke mening
    if (listing!.type === 'request' && !unpaid) {
      setShowOffer(true);
      return;
    }
    await openChat();
  }

  // Åbn samtalen direkte – også ved opslag med budget, hvis man vil spørge om noget, før man sender et tilbud
  async function openChat() {
    if (!session) return router.push('/login');
    setNote('');
    setBusy(true);
    try {
      const conv = await startConversation(listing!.profile_id, listing!.id);
      router.push({ pathname: '/samtale/[id]', params: { id: conv } });
    } catch {
      setNote('Kunne ikke åbne samtalen. Prøv igen.');
    } finally {
      setBusy(false);
    }
  }

  const action = (
    <Card shadow padding={20}>
      <Text variant="label">{listing.type === 'offer' ? 'Pris' : 'Budget'}</Text>
      <Text style={styles.bigPrice}>{formatPrice(listing).replace(/^Budget: /, '')}</Text>
      <Text variant="small" style={styles.priceNote}>
        {listing.type === 'offer'
          ? 'Lav aftalen her i beskederne. Så kan køberen anmelde bagefter, og andre kan se det.'
          : unpaid
            ? `Skriv til ${firstName}, fortæl kort om dig selv, og send gerne et lydklip.`
            : 'Send et tilbud med din pris, og fortæl kort, hvorfor du er den rette. Er du i tvivl om noget, kan du spørge først.'}
      </Text>
      {own ? (
        <View style={styles.actions}>
          <Button title="Redigér opslag" full onPress={() => router.push({ pathname: '/profil/opslag/[id]', params: { id: listing.id } })} />
        </View>
      ) : showOffer && session ? (
        <OfferForm
          listingId={listing.id}
          ownerId={listing.profile_id}
          me={session.user.id}
          budget={formatPrice(listing)}
          onCancel={() => setShowOffer(false)}
        />
      ) : (
        <View style={styles.actions}>
          <Button
            title={listing.type === 'offer' || unpaid ? `Skriv til ${firstName}` : 'Send tilbud'}
            full
            onPress={contact}
            disabled={inactive}
            loading={busy}
          />
          {listing.type === 'request' && !unpaid ? (
            <Button title="Stil et spørgsmål først" variant="ghost" full onPress={openChat} disabled={inactive || busy} />
          ) : null}
          <Button title={fav ? '♥ Gemt' : '♡ Gem'} variant="ghost" full onPress={() => toggle(listing.id)} />
        </View>
      )}
      {note ? (
        <Text variant="mono" style={styles.note}>
          → {note}
        </Text>
      ) : null}
    </Card>
  );

  return (
    <Screen fullBleed>
      <View style={[styles.hero, { backgroundColor: listing.type === 'offer' ? dept.color : colors.ink }]}>
        <Container>
          <Pressable onPress={() => router.push({ pathname: '/afdeling/[dept]', params: { dept: dept.key } })}>
            <Text variant="label" color={colors.paper}>
              {dept.name} / {categoriesText(listing, true)} · {typeLabel[listing.type]}
            </Text>
          </Pressable>
          <Text variant="h1" color={colors.paper} style={styles.title}>
            {listing.title}
          </Text>
          <Text variant="mono" color={colors.paper} style={styles.meta}>
            {formatPlace(listing)}
            {listing.event_date ? ` · ${formatDateDa(listing.event_date)}` : ''} · {timeAgo(listing.created_at)}
          </Text>
          <Pressable
            disabled={!listing.owner_username}
            onPress={() => router.push({ pathname: '/p/[username]', params: { username: listing.owner_username! } })}
            style={styles.heroOwner}
            accessibilityRole="link">
            <Avatar name={listing.owner_name} url={listing.owner_avatar_url} size={40} />
            <View>
              <Text variant="label" color={colors.paper} style={styles.heroOwnerLabel}>
                {listing.type === 'offer' ? 'Tilbydes af' : 'Slået op af'}
              </Text>
              <Text style={styles.heroOwnerName}>
                {listing.owner_name}
                {listing.owner_rating_count > 0 ? `  ★ ${listing.owner_rating_avg?.toFixed(1).replace('.', ',')}` : ''}
              </Text>
              {trust ? (
                <Text variant="label" color={colors.paper} style={styles.heroOwnerLabel}>
                  ✓ {trustLevel(trust).label}
                  {(() => {
                    const s = trust.stats?.find((x) => x.department === listing.department);
                    return s ? ` · ${deptStatText(s)} i ${departmentByKey[listing.department]?.name.toLowerCase() ?? ''}` : '';
                  })()}
                </Text>
              ) : null}
            </View>
          </Pressable>
          {own ? (
            <View style={styles.ownBadge}>
              <Text variant="label" color={colors.ink}>
                ★ Dit opslag – sådan ser andre det
              </Text>
            </View>
          ) : null}
          {inactive ? (
            <View style={styles.inactive}>
              <Text variant="label" color={colors.ink}>
                {isExpired(listing) ? 'Udløbet' : statusLabel[listing.status]} – kun du kan se det
              </Text>
            </View>
          ) : null}
        </Container>
      </View>

      <Container style={[styles.body, wide && styles.bodyWide]}>
        <View style={[styles.main, wide && styles.mainWide]}>
          {!wide ? action : null}

          {own ? <InquiriesList listingId={listing.id} isRequest={listing.type === 'request'} /> : null}

          {/* Det vigtigste først: hvad man får (eller hvad der søges) */}
          <View style={styles.facts}>
            <View style={[styles.factsHead, { backgroundColor: dept.color }]}>
              <Text variant="label" color={colors.paper}>
                {listing.type === 'offer' ? 'Det får du' : 'Det søges'}
              </Text>
            </View>
            <View style={styles.factsGrid}>
              <Fact label={listing.type === 'offer' ? 'Ydelse' : 'Søger'} value={categoriesText(listing, true)} />
              {listing.department === 'band' && listing.commitment ? (
                <Fact label="Fast eller job" value={commitmentLabel[listing.commitment]} />
              ) : null}
              <Fact label={listing.type === 'offer' ? 'Pris' : 'Budget'} value={formatPrice(listing).replace(/^Budget: /, '')} />
              <Fact label="Hvor" value={formatPlace(listing)} />
              {listing.event_date ? <Fact label="Dato" value={formatDateDa(listing.event_date)} /> : null}
              {listing.department === 'livemusik' ? (
                <Fact
                  label="Lydanlæg"
                  value={
                    listing.type === 'offer'
                      ? listing.own_gear
                        ? 'Medbringer eget'
                        : 'Medbringer ikke'
                      : listing.own_gear
                        ? 'Musikerne medbringer'
                        : 'Aftales'
                  }
                />
              ) : null}
              {listing.travel_km ? <Fact label="Kører op til" value={`${listing.travel_km} km`} /> : null}
            </View>
            {listing.price_note ? (
              <View style={styles.factsGenres}>
                <Text variant="label">Om prisen</Text>
                <Text>{listing.price_note}</Text>
              </View>
            ) : null}
            {listing.gear_needs ? (
              <View style={styles.factsGenres}>
                <Text variant="label">{listing.type === 'offer' ? 'Har brug for på stedet' : 'På stedet'}</Text>
                <Text>{listing.gear_needs}</Text>
              </View>
            ) : null}
            {listing.genres.length ? (
              <View style={styles.factsGenres}>
                <Text variant="label">Genrer</Text>
                <ChipRow>
                  {listing.genres.map((g) => (
                    <Chip key={g} label={g} />
                  ))}
                </ChipRow>
              </View>
            ) : null}
          </View>

          <View style={styles.section}>
            <Text variant="h3">{listing.type === 'offer' ? 'Om tilbuddet' : 'Om opslaget'}</Text>
            <Text style={styles.description}>{listing.description || 'Ingen beskrivelse.'}</Text>
          </View>

          {/* Personen bag opslaget – med deres egen beskrivelse fra profilen */}
          {ownerExtra?.bio || own ? (
            <View style={styles.section}>
              <Text variant="h3">Om {listing.owner_name.split(' ')[0]}</Text>
              <Pressable
                onPress={() => listing.owner_username && router.push({ pathname: '/p/[username]', params: { username: listing.owner_username } })}
                disabled={!listing.owner_username}
                style={styles.aboutHead}>
                <Avatar name={listing.owner_name} url={listing.owner_avatar_url} size={48} />
                <View style={styles.flex}>
                  <Text style={styles.aboutName}>{listing.owner_name}</Text>
                  {ownerExtra?.headline || ownerExtra?.city ? (
                    <Text variant="small">{[ownerExtra?.headline, ownerExtra?.city].filter(Boolean).join(' · ')}</Text>
                  ) : null}
                </View>
              </Pressable>
              {ownerExtra?.bio ? (
                <Text style={styles.description}>{ownerExtra.bio}</Text>
              ) : (
                <Pressable onPress={() => router.push('/profil/rediger')}>
                  <Text variant="small">Du har ingen beskrivelse på din profil. Den vises her på dine opslag.</Text>
                  <Text variant="mono" style={styles.aboutLink}>
                    Skriv en beskrivelse →
                  </Text>
                </Pressable>
              )}
              {listing.owner_username ? (
                <Pressable onPress={() => router.push({ pathname: '/p/[username]', params: { username: listing.owner_username! } })}>
                  <Text variant="mono" style={styles.aboutLink}>
                    Se hele profilen, portefølje og anmeldelser →
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {listing.videos?.length ? (
            <View style={styles.section}>
              <Text variant="label">Lyd og video</Text>
              {listing.videos.map((v) => (isMusicUrl(v) ? <MusicEmbed key={v} url={v} /> : <VideoEmbed key={v} url={v} />))}
            </View>
          ) : null}

          {listing.images?.length ? (
            <View style={styles.section}>
              <Text variant="label">Billeder</Text>
              <ImageGallery images={listing.images} compact />
            </View>
          ) : null}

          {!wide ? <OwnerCard listing={listing} color={dept.color} extra={ownerExtra} trust={trust} /> : null}

          {!own ? <ReportButton targetType="listing" targetId={listing.id} /> : null}
        </View>

        {wide ? (
          <View style={styles.side}>
            {action}
            <OwnerCard listing={listing} color={dept.color} extra={ownerExtra} trust={trust} />
          </View>
        ) : null}
      </Container>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { marginTop: 12 },
  hero: { paddingVertical: 32 },
  title: { marginTop: 12 },
  meta: { marginTop: 12, opacity: 0.9 },
  ownBadge: { alignSelf: 'flex-start', backgroundColor: colors.yellow, paddingHorizontal: 8, paddingVertical: 4, marginTop: 14 },
  inactive: { alignSelf: 'flex-start', backgroundColor: colors.yellow, paddingHorizontal: 8, paddingVertical: 4, marginTop: 14 },
  body: { paddingTop: 28, gap: 24 },
  bodyWide: { flexDirection: 'row', alignItems: 'flex-start' },
  main: { gap: 24 },
  mainWide: { flex: 1 },
  side: { width: 340, gap: 20 },
  heroOwner: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 20, alignSelf: 'flex-start' },
  heroOwnerLabel: { opacity: 0.85 },
  heroOwnerName: { fontFamily: fonts.condensed, fontSize: 22, lineHeight: 24, color: colors.paper },
  section: { gap: 10, maxWidth: 720 },
  aboutHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  aboutName: { fontFamily: fonts.bold, fontSize: 17 },
  aboutLink: { textDecorationLine: 'underline', marginTop: 4 },
  description: { fontSize: 17, lineHeight: 26 },
  facts: { borderWidth: 2, borderColor: colors.ink, backgroundColor: colors.card, maxWidth: 720 },
  factsHead: { paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: 2, borderBottomColor: colors.ink },
  factsGrid: { flexDirection: 'row', flexWrap: 'wrap', padding: 16, rowGap: 16, columnGap: 32 },
  factsGenres: { gap: 8, paddingHorizontal: 16, paddingBottom: 16 },
  fact: { gap: 2, minWidth: 130 },
  factValue: { fontFamily: fonts.condensed, fontSize: 22, lineHeight: 24 },
  sectionLabel: {},
  bigPrice: { fontFamily: fonts.condensed, fontSize: 32, lineHeight: 34, marginTop: 4 },
  priceNote: { marginTop: 8 },
  actions: { gap: 10, marginTop: 18 },
  note: { marginTop: 12 },
});

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text variant="label">{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}
