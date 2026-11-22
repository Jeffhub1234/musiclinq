import { Image } from 'expo-image';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';
import { providerLabel } from '@/lib/links';
import type { PortfolioItem } from '@/lib/types';
import { isVideoUrl } from '@/lib/video';
import { isMusicUrl } from '@/lib/music';

import { AudioPlayer } from './AudioPlayer';
import { Text } from './Text';
import { MusicEmbed } from './MusicEmbed';
import { VideoEmbed } from './VideoEmbed';

// Viser en portefølje: lydklip med afspiller, billeder, links med udbyder-etiket
export function PortfolioList({
  items,
  actions,
  columns = 1,
}: {
  items: PortfolioItem[];
  actions?: (item: PortfolioItem) => React.ReactNode;
  /** 2 = to kolonner (bred skærm) */
  columns?: 1 | 2;
}) {
  if (items.length === 0) return null;
  return (
    <View style={[styles.list, columns === 2 && styles.grid]}>
      {items.map((item) => (
        <View key={item.id} style={[styles.item, columns === 2 && styles.half]}>
          <View style={styles.flex}>
            <PortfolioEntry item={item} />
          </View>
          {actions ? <View style={styles.actions}>{actions(item)}</View> : null}
        </View>
      ))}
    </View>
  );
}

function PortfolioEntry({ item }: { item: PortfolioItem }) {
  if (item.kind === 'audio') return <AudioPlayer url={item.url} title={item.title} />;

  if (item.kind === 'image') {
    return (
      <View style={styles.imageBox}>
        <Image source={{ uri: item.url }} style={styles.image} contentFit="cover" />
        {item.title ? (
          <Text variant="small" style={styles.caption}>
            {item.title}
          </Text>
        ) : null}
      </View>
    );
  }

  if (isVideoUrl(item.url)) return <VideoEmbed url={item.url} title={item.title} />;
  // SoundCloud og Spotify: lyt direkte på siden
  if (isMusicUrl(item.url)) return <MusicEmbed url={item.url} title={item.title} />;

  const label = providerLabel[item.provider ?? 'other'];
  return (
    <Pressable onPress={() => Linking.openURL(item.url)} accessibilityRole="link" style={styles.link}>
      <View style={styles.linkTag}>
        <Text variant="label" color={colors.paper}>
          {label}
        </Text>
      </View>
      <View style={styles.flex}>
        <Text style={styles.linkTitle} numberOfLines={1}>
          {item.title || label}
        </Text>
        <Text variant="small" numberOfLines={1}>
          {item.url.replace(/^https?:\/\/(www\.)?/, '')}
        </Text>
      </View>
      <Text style={styles.arrow}>↗</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: 12 },
  item: { gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  half: { width: '48.5%', flexGrow: 1 },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  imageBox: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card },
  image: { width: '100%', aspectRatio: 16 / 10 },
  caption: { padding: 8 },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: border,
    borderColor: colors.ink,
    backgroundColor: colors.card,
    padding: 10,
  },
  linkTag: { backgroundColor: colors.ink, paddingVertical: 4, paddingHorizontal: 8 },
  linkTitle: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 20 },
  arrow: { fontSize: 18, lineHeight: 22 },
});
