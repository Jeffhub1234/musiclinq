import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';
import { pathFromPublicUrl, removeFile, uploadErrorMessage, uploadFile } from '@/lib/upload';

import { Text } from './Text';

const MAX = 5;

type Props = {
  userId: string;
  value: string[];
  onChange: (urls: string[]) => void;
};

// Vælg op til 5 billeder til et opslag. Det første er forsidebilledet.
export function ImagePickerField({ userId, value, onChange }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function add() {
    if (value.length >= MAX) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      allowsMultipleSelection: true,
      selectionLimit: MAX - value.length,
    });
    if (result.canceled || !result.assets?.length) return;
    setBusy(true);
    setError('');
    const next = [...value];
    try {
      for (const a of result.assets.slice(0, MAX - value.length)) {
        const { url } = await uploadFile('listing-media', userId, { uri: a.uri, file: a.file, mimeType: a.mimeType, name: a.fileName });
        next.push(url);
        onChange([...next]);
      }
    } catch (e) {
      setError(uploadErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function remove(url: string) {
    onChange(value.filter((u) => u !== url));
    const path = pathFromPublicUrl('listing-media', url);
    if (path) removeFile('listing-media', path).catch(() => {});
  }

  function makeCover(url: string) {
    onChange([url, ...value.filter((u) => u !== url)]);
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.grid}>
        {value.map((url, i) => (
          <View key={url} style={[styles.tile, i === 0 && styles.cover]}>
            <Image source={{ uri: url }} style={StyleSheet.absoluteFill} contentFit="cover" />
            <View style={styles.tileBar}>
              {i === 0 ? (
                <Text variant="label" color={colors.ink} style={styles.tag}>
                  Forside
                </Text>
              ) : (
                <Pressable onPress={() => makeCover(url)} style={styles.tagBtn}>
                  <Text variant="label" color={colors.ink}>
                    Gør til forside
                  </Text>
                </Pressable>
              )}
              <Pressable onPress={() => remove(url)} accessibilityLabel="Fjern billede" style={styles.remove}>
                <Text style={styles.removeText}>✕</Text>
              </Pressable>
            </View>
          </View>
        ))}
        {value.length < MAX ? (
          <Pressable onPress={add} disabled={busy} style={[styles.tile, styles.add, value.length === 0 && styles.cover]} accessibilityRole="button">
            <Text style={styles.addPlus}>{busy ? '…' : '+'}</Text>
            <Text variant="label">{busy ? 'Uploader' : value.length === 0 ? 'Tilføj billeder' : 'Tilføj flere'}</Text>
          </Pressable>
        ) : null}
      </View>
      <Text variant="small">Op til {MAX} billeder, max 8 MB hver. Det første vises stort på opslaget.</Text>
      {error ? (
        <Text variant="mono" color={colors.danger}>
          → {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: 140, height: 105, borderWidth: border, borderColor: colors.ink, backgroundColor: colors.soft, overflow: 'hidden' },
  cover: { width: 280, height: 210 },
  tileBar: { position: 'absolute', left: 6, right: 6, top: 6, flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  tag: { backgroundColor: colors.yellow, paddingHorizontal: 6, paddingVertical: 2 },
  tagBtn: { backgroundColor: colors.paper, paddingHorizontal: 6, paddingVertical: 2, borderWidth: 1, borderColor: colors.ink },
  remove: { backgroundColor: colors.paper, width: 26, height: 26, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.ink },
  removeText: { fontSize: 13, lineHeight: 16 },
  add: { alignItems: 'center', justifyContent: 'center', gap: 4, borderStyle: 'dashed', backgroundColor: colors.card },
  addPlus: { fontFamily: fonts.display, fontSize: 40, lineHeight: 40 },
});
