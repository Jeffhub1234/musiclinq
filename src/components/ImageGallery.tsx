import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { border, colors } from '@/constants/theme';

// Billede + små miniaturer, man kan trykke på. compact = mindre, så teksten er i fokus
export function ImageGallery({ images, compact }: { images: string[]; compact?: boolean }) {
  const [index, setIndex] = useState(0);
  if (images.length === 0) return null;
  const current = images[Math.min(index, images.length - 1)]!;

  return (
    <View style={[styles.wrap, compact && styles.compact]}>
      <View style={styles.main}>
        <Image source={{ uri: current }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      </View>
      {images.length > 1 ? (
        <View style={styles.thumbs}>
          {images.map((url, i) => (
            <Pressable
              key={url}
              onPress={() => setIndex(i)}
              accessibilityLabel={`Billede ${i + 1}`}
              style={[styles.thumb, i === index && styles.thumbActive]}>
              <Image source={{ uri: url }} style={StyleSheet.absoluteFill} contentFit="cover" />
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  compact: { maxWidth: 420 },
  main: { width: '100%', aspectRatio: 16 / 10, borderWidth: border, borderColor: colors.ink, backgroundColor: colors.soft, overflow: 'hidden' },
  thumbs: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  thumb: { width: 72, height: 56, borderWidth: border, borderColor: colors.soft, overflow: 'hidden' },
  thumbActive: { borderColor: colors.ink },
});
