import { StyleSheet, useWindowDimensions, View } from 'react-native';

import type { FeedListing } from '@/lib/types';

import { ListingCard } from './ListingCard';

// 1–3 kolonner afhængigt af bredden
export function ListingGrid({ listings, showStatus, columns }: { listings: FeedListing[]; showStatus?: boolean; columns?: number }) {
  const { width } = useWindowDimensions();
  const cols = columns ?? (width >= 1000 ? 3 : width >= 640 ? 2 : 1);
  const rows: FeedListing[][] = [];
  for (let i = 0; i < listings.length; i += cols) rows.push(listings.slice(i, i + cols));

  return (
    <View style={styles.grid}>
      {rows.map((row, r) => (
        <View key={r} style={styles.row}>
          {row.map((l) => (
            <View key={l.id} style={styles.cell}>
              <ListingCard listing={l} showStatus={showStatus} />
            </View>
          ))}
          {Array.from({ length: cols - row.length }, (_, i) => (
            <View key={`tom-${i}`} style={styles.cell} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: 16 },
  row: { flexDirection: 'row', gap: 16 },
  cell: { flex: 1 },
});
