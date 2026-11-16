import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { departmentByKey } from '@/constants/departments';
import { border, colors, fonts } from '@/constants/theme';
import { useFavorites } from '@/lib/favorites';
import { formatPlace, formatPrice, statusLabel, typeLabel } from '@/lib/listings';
import { formatDateDa } from '@/lib/dates';
import type { FeedListing } from '@/lib/types';

import { Avatar } from './Avatar';
import { Text } from './Text';

// Kompakt kort: afdeling/type, titel, pris, sted, ejer + bedømmelse
export function ListingCard({ listing, showStatus }: { listing: FeedListing; showStatus?: boolean }) {
  const router = useRouter();
  const { isFavorite, toggle } = useFavorites();
  const dept = departmentByKey[listing.department];
  const fav = isFavorite(listing.id);

  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push({ pathname: '/o/[id]', params: { id: listing.id } })}
      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [styles.card, (hovered || pressed) && styles.cardHover]}>
      <View style={[styles.top, { backgroundColor: listing.type === 'offer' ? dept.color : colors.ink }]}>
        <Text variant="label" color={colors.paper} numberOfLines={1} style={styles.flex}>
          {listing.subcategory} · {typeLabel[listing.type]}
        </Text>
        {showStatus && listing.status !== 'active' ? (
          <View style={styles.status}>
            <Text variant="label" color={colors.ink}>
              {statusLabel[listing.status]}
            </Text>
          </View>
        ) : null}
        <Pressable
          onPress={(e) => {
            e.stopPropagation?.();
            toggle(listing.id);
          }}
          accessibilityLabel={fav ? 'Fjern fra gemte' : 'Gem opslag'}
          hitSlop={10}>
          <Text style={[styles.heart, fav && styles.heartOn]}>{fav ? '♥' : '♡'}</Text>
        </Pressable>
      </View>

      <View style={styles.body}>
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
  card: { backgroundColor: colors.card, borderWidth: border, borderColor: colors.ink, flex: 1 },
  cardHover: { transform: [{ translateX: -3 }, { translateY: -3 }] },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: border, borderBottomColor: colors.ink },
  status: { backgroundColor: colors.yellow, paddingHorizontal: 6, paddingVertical: 2 },
  heart: { color: colors.paper, fontSize: 20, lineHeight: 22 },
  heartOn: { color: colors.yellow },
  body: { padding: 14, gap: 4, flex: 1 },
  title: { fontFamily: fonts.condensed, fontSize: 21, lineHeight: 23 },
  price: { fontFamily: fonts.bold, marginTop: 4 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: colors.soft, marginHorizontal: 14, paddingVertical: 10 },
  owner: { flex: 1, fontFamily: fonts.medium, fontSize: 14 },
  rating: { fontSize: 12 },
});
