import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';

import { Text } from './Text';

if (Platform.OS !== 'web') {
  // Spil også selvom telefonen står på lydløs
  setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
}

function fmt(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

// Afspiller i samme stil som demoens "player": knap, titel og en tidslinje
export function AudioPlayer({ url, title, subtitle }: { url: string; title: string; subtitle?: string }) {
  const player = useAudioPlayer({ uri: url }, { updateInterval: 500 });
  const status = useAudioPlayerStatus(player);
  const progress = status.duration > 0 ? Math.min(1, status.currentTime / status.duration) : 0;

  function toggle() {
    if (status.playing) {
      player.pause();
      return;
    }
    if (status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration - 0.25)) {
      player.seekTo(0);
    }
    player.play();
  }

  return (
    <View style={styles.box}>
      <Pressable onPress={toggle} accessibilityRole="button" accessibilityLabel={status.playing ? 'Pause' : 'Afspil'} style={styles.btn}>
        <Text style={styles.btnText}>{status.playing ? '❚❚' : '▶'}</Text>
      </Pressable>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>
          {title || 'Lydklip'}
        </Text>
        {subtitle ? (
          <Text variant="small" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${progress * 100}%` }]} />
        </View>
      </View>
      <Text variant="mono" style={styles.time}>
        {fmt(status.currentTime)} / {fmt(status.duration)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: border,
    borderColor: colors.ink,
    backgroundColor: colors.card,
    padding: 10,
  },
  btn: {
    width: 44,
    height: 44,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { color: colors.yellow, fontSize: 16, lineHeight: 20 },
  body: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 20 },
  track: { height: 6, backgroundColor: colors.soft, marginTop: 4 },
  fill: { height: 6, backgroundColor: colors.accent },
  time: { color: colors.muted, fontSize: 11 },
});
