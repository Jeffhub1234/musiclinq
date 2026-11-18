import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';
import { memberSince, trustChecks, trustLevel, type Trust } from '@/lib/trust';

import { Text } from './Text';

type Props = {
  trust: Trust;
  /** Fornavn – bruges i overskriften */
  name: string;
  /** Ejeren ser links til at rette det, der mangler */
  own?: boolean;
  /** Kort udgave til opslag: kun punkter, ingen forklaringer */
  compact?: boolean;
};

// Det, der gør profilen troværdig – i fokus på profil og opslag
export function TrustPanel({ trust, name, own, compact }: Props) {
  const router = useRouter();
  // Opfyldte punkter først, så fluebenene står samlet øverst
  const checks = [...trustChecks(trust)].sort((a, b) => Number(b.ok) - Number(a.ok));
  const { score, max, label } = trustLevel(trust);

  return (
    <View style={[styles.panel, compact && styles.panelCompact]}>
      <View style={styles.head}>
        <View style={styles.flex}>
          <Text variant="label">{own ? 'Din tryghed' : `Tryghed · ${name}`}</Text>
          <Text style={[styles.level, compact && styles.levelCompact]}>{label}</Text>
        </View>
        <Text style={styles.score}>
          {score}/{max}
        </Text>
      </View>
      <View style={styles.bar}>
        {/* Bjælken fyldes op fra venstre */}
        {checks.map((c, i) => (
          <View key={c.key} style={[styles.seg, i < score && styles.segOn]} />
        ))}
      </View>

      <View style={[styles.list, !compact && styles.listWide]}>
        {checks.map((c) => (
          <View key={c.key} style={[styles.item, !compact && styles.itemWide]}>
            <View style={[styles.mark, c.ok ? styles.markOn : styles.markOff]}>
              <Text style={[styles.markText, c.ok && styles.markTextOn]}>{c.ok ? '✓' : '–'}</Text>
            </View>
            <View style={styles.flex}>
              <Text style={[styles.itemTitle, !c.ok && styles.itemTitleOff]}>{c.title}</Text>
              {!compact ? <Text variant="small">{c.detail}</Text> : null}
              {own && !c.ok && c.fix ? (
                <Pressable onPress={() => router.push(c.fix!)}>
                  <Text variant="mono" style={styles.fix}>
                    {c.fixLabel ?? 'Ret det'} →
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ))}
      </View>

      <Text variant="mono" style={styles.since}>
        På Musiclinq siden {memberSince(trust)}
      </Text>
      {!compact ? (
        <View style={styles.why}>
          <Text variant="small" style={styles.whyText}>
            Anmeldelser på Musiclinq kan kun gives efter en aftale, som begge har markeret som udført. Det kan ingen
            Facebook-gruppe garantere.
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  panel: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, padding: 18, gap: 12 },
  panelCompact: { padding: 0, borderWidth: 0, backgroundColor: 'transparent', gap: 10 },
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  level: { fontFamily: fonts.display, textTransform: 'uppercase', fontSize: 32, lineHeight: 32, marginTop: 2 },
  levelCompact: { fontSize: 22, lineHeight: 22 },
  score: { fontFamily: fonts.condensed, fontSize: 22, lineHeight: 24 },
  bar: { flexDirection: 'row', gap: 4 },
  seg: { flex: 1, height: 8, borderWidth: 1, borderColor: colors.ink, backgroundColor: colors.paper },
  segOn: { backgroundColor: colors.green },
  list: { gap: 10 },
  listWide: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, columnGap: 20 },
  item: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  itemWide: { flexBasis: 300, flexGrow: 1 },
  mark: { width: 22, height: 22, borderWidth: border, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  markOn: { backgroundColor: colors.green, borderColor: colors.ink },
  markOff: { backgroundColor: 'transparent', borderColor: colors.soft },
  markText: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 15, color: colors.muted },
  markTextOn: { color: colors.paper },
  itemTitle: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 20 },
  itemTitleOff: { color: colors.muted, fontFamily: fonts.regular },
  fix: { textDecorationLine: 'underline', color: colors.accent, fontSize: 12, marginTop: 2 },
  since: { color: colors.muted, fontSize: 12 },
  why: { borderTopWidth: 1, borderTopColor: colors.soft, paddingTop: 10 },
  whyText: { color: colors.ink },
});
