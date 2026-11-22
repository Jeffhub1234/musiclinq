import { Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';
import { parseMusic } from '@/lib/music';

import { Text } from './Text';

// SoundCloud- og Spotify-afspiller direkte på siden. På telefonen (app) åbnes nummeret i stedet.
export function MusicEmbed({ url, title }: { url: string; title?: string | null }) {
  const m = parseMusic(url);
  if (!m) return null;
  const name = m.provider === 'soundcloud' ? 'SoundCloud' : 'Spotify';

  if (Platform.OS === 'web') {
    return (
      <View style={styles.box}>
        <iframe
          src={m.embed}
          title={title || name}
          allow="autoplay; encrypted-media; clipboard-write"
          loading="lazy"
          style={{ display: 'block', width: '100%', height: m.height, border: 0 }}
        />
        {title ? <Text style={styles.caption}>{title}</Text> : null}
      </View>
    );
  }

  return (
    <Pressable onPress={() => Linking.openURL(url)} style={[styles.box, styles.native]} accessibilityRole="link" accessibilityLabel={`Afspil ${title || name}`}>
      <View style={styles.play}>
        <Text style={styles.playText}>▶</Text>
      </View>
      <View style={styles.flex}>
        <Text style={styles.nativeTitle} numberOfLines={1}>
          {title || name}
        </Text>
        <Text variant="small">Afspil på {name}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, overflow: 'hidden' },
  caption: { padding: 8, fontFamily: fonts.medium },
  native: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  play: { width: 48, height: 48, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center', borderWidth: border, borderColor: colors.ink },
  playText: { fontSize: 22, lineHeight: 26, color: colors.ink },
  flex: { flex: 1 },
  nativeTitle: { fontFamily: fonts.bold, fontSize: 16 },
});
