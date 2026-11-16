import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { border, colors } from '@/constants/theme';

// Stort billede + små miniaturer, man kan trykke på
export function ImageGallery({ images }: { images: string[] }) {
  const [index, setIndex] = useState(0);
  if (images.length === 0) return null;
  const current = images[Math.min(index, images.length - 1)]!;

  return (
    <View style={styles.wrap}>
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
  main: { width: '100%', aspectRatio: 16 / 10, borderWidth: border, borderColor: colors.ink, backgroundColor: colors.soft, overflow: 'hidden' },
  thumbs: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  thumb: { width: 72, height: 56, borderWidth: border, borderColor: colors.soft, overflow: 'hidden' },
  thumbActive: { borderColor: colors.ink },
});
