import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { departmentByKey } from '@/constants/departments';
import { border, colors, fonts } from '@/constants/theme';
import { formatDateDa } from '@/lib/dates';
import { useFavorites } from '@/lib/favorites';
import { categoriesText, commitmentLabel, formatPlace, formatPrice, statusLabel, typeLabel } from '@/lib/listings';
import type { FeedListing } from '@/lib/types';

import { Avatar } from './Avatar';
import { Text } from './Text';

// Opslagskort: stort billede øverst, derefter titel, pris, sted og ejer
export function ListingCard({ listing, showStatus }: { listing: FeedListing; showStatus?: boolean }) {
  const router = useRouter();
  const { isFavorite, toggle } = useFavorites();
  const dept = departmentByKey[listing.department];
  const fav = isFavorite(listing.id);
  const cover = listing.images?.[0];
  const tint = listing.type === 'offer' ? dept.color : colors.ink;

  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push({ pathname: '/o/[id]', params: { id: listing.id } })}
      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [styles.card, (hovered || pressed) && styles.cardHover]}>
      <View style={[styles.media, { backgroundColor: tint }]}>
        {cover ? (
          <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
        ) : (
          <View style={styles.placeholder}>
            <Text style={styles.placeholderText} numberOfLines={2}>
              {categoriesText(listing)}
            </Text>
          </View>
        )}
        <View style={styles.overlay}>
          <View style={[styles.pill, { backgroundColor: tint }]}>
            <Text variant="label" color={colors.paper}>
              {typeLabel[listing.type]}
            </Text>
          </View>
          {listing.department === 'band' && listing.commitment ? (
            <View style={[styles.pill, { backgroundColor: colors.ink }]}>
              <Text variant="label" color={colors.paper}>
                {commitmentLabel[listing.commitment]}
              </Text>
            </View>
          ) : null}
          {showStatus && listing.status !== 'active' ? (
            <View style={[styles.pill, { backgroundColor: colors.yellow }]}>
              <Text variant="label" color={colors.ink}>
                {statusLabel[listing.status]}
              </Text>
            </View>
          ) : null}
          <View style={styles.flex} />
          <Pressable
            onPress={(e) => {
              e.stopPropagation?.();
              toggle(listing.id);
            }}
            accessibilityLabel={fav ? 'Fjern fra gemte' : 'Gem opslag'}
            hitSlop={10}
            style={styles.heartBtn}>
            <Text style={[styles.heart, fav && styles.heartOn]}>{fav ? '♥' : '♡'}</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.body}>
        <Text variant="label" color={dept.color} numberOfLines={1}>
          {categoriesText(listing)}
        </Text>
        <Text style={styles.title} numberOfLines={2}>
          {listing.title}
        </Text>
        <Text style={styles.price}>{formatPrice(listing)}</Text>
        <Text variant="small" numberOfLines={1}>
          {formatPlace(listing)}
          {listing.event_date ? ` · ${formatDateDa(listing.event_date)}` : ''}
        </Text>
      </View>

      <View style={styles.foot}>
        <Avatar name={listing.owner_name} url={listing.owner_avatar_url} size={28} />
        <Text style={styles.owner} numberOfLines={1}>
          {listing.owner_name}
        </Text>
        <Text variant="mono" style={styles.rating}>
          {listing.owner_rating_count > 0 ? `★ ${listing.owner_rating_avg?.toFixed(1).replace('.', ',')} (${listing.owner_rating_count})` : 'Ny'}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { backgroundColor: colors.card, borderWidth: border, borderColor: colors.ink, flex: 1, overflow: 'hidden' },
  cardHover: { transform: [{ translateX: -3 }, { translateY: -3 }] },
  media: { width: '100%', aspectRatio: 4 / 3, borderBottomWidth: border, borderBottomColor: colors.ink, overflow: 'hidden' },
  placeholder: { flex: 1, justifyContent: 'flex-end', padding: 14 },
  placeholderText: { fontFamily: fonts.display, fontSize: 40, lineHeight: 38, textTransform: 'uppercase', color: colors.paper, opacity: 0.9 },
  overlay: { position: 'absolute', top: 10, left: 10, right: 10, flexDirection: 'row', alignItems: 'center', gap: 6 },
  pill: { paddingHorizontal: 8, paddingVertical: 4, borderWidth: 1, borderColor: colors.ink },
  heartBtn: { backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.ink, width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  heart: { color: colors.ink, fontSize: 18, lineHeight: 20 },
  heartOn: { color: colors.danger },
  body: { padding: 14, gap: 4, flex: 1 },
  title: { fontFamily: fonts.condensed, fontSize: 22, lineHeight: 24 },
  price: { fontFamily: fonts.bold, marginTop: 4 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: colors.soft, marginHorizontal: 14, paddingVertical: 10 },
  owner: { flex: 1, fontFamily: fonts.medium, fontSize: 14 },
  rating: { fontSize: 12 },
});
