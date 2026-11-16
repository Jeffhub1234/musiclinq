import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { colors, fonts } from '@/constants/theme';

import { Text } from './Text';

const palette = [colors.green, colors.purple, colors.accent, colors.brown, '#1f6f8a', '#8a1f3b'];

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

/** Farve der følger navnet, så samme person altid får samme farve */
export function colorFor(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 9973;
  return palette[h % palette.length]!;
}

export function Avatar({ name, url, size = 56 }: { name: string; url?: string | null; size?: number }) {
  return (
    <View style={[styles.box, { width: size, height: size, backgroundColor: colorFor(name) }]}>
      {url ? (
        <Image source={{ uri: url }} style={{ width: size - 4, height: size - 4 }} contentFit="cover" />
      ) : (
        <Text style={[styles.initials, { fontSize: size * 0.4 }]}>{initials(name) || '?'}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderWidth: 2,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  initials: { fontFamily: fonts.condensed, color: colors.paper },
});
