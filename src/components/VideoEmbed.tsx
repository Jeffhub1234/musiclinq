import { Image } from 'expo-image';
import { Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';
import { parseVideo } from '@/lib/video';

import { Text } from './Text';

// Afspiller til YouTube/Vimeo: indlejret på web, billede + tryk for at åbne på telefonen
export function VideoEmbed({ url, title }: { url: string; title?: string | null }) {
  const v = parseVideo(url);
  if (!v) return null;

  if (Platform.OS === 'web') {
    return (
      <View style={styles.box}>
        <View style={styles.frame}>
          <iframe
            src={v.embed}
            title={title ?? 'Video'}
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
          />
        </View>
        {title ? <Text style={styles.caption}>{title}</Text> : null}
      </View>
    );
  }

  return (
    <Pressable onPress={() => Linking.openURL(url)} style={styles.box} accessibilityRole="link" accessibilityLabel={`Afspil ${title ?? 'video'}`}>
      <View style={styles.frame}>
        {v.thumb ? <Image source={{ uri: v.thumb }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        <View style={styles.play}>
          <Text style={styles.playText}>▶</Text>
        </View>
      </View>
      {title ? <Text style={styles.caption}>{title}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card },
  frame: { width: '100%', aspectRatio: 16 / 9, backgroundColor: colors.ink, position: 'relative', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  play: { width: 64, height: 64, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center' },
  playText: { fontSize: 28, lineHeight: 32, color: colors.ink },
  caption: { padding: 8, fontFamily: fonts.medium },
});
