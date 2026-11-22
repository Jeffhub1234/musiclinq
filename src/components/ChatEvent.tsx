import Feather from '@expo/vector-icons/Feather';
import { Pressable, StyleSheet, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';

import { Text } from './Text';
import { WhoDot } from './WhoDot';

type Kind = 'proposed' | 'accepted' | 'declined' | 'cancelled' | 'done' | 'completed' | 'info';

const look: Record<Kind, { icon: keyof typeof Feather.glyphMap; color: string; bg: string }> = {
  proposed: { icon: 'file-text', color: colors.ink, bg: colors.card },
  accepted: { icon: 'check-circle', color: colors.green, bg: '#e6efe7' },
  done: { icon: 'check', color: colors.green, bg: colors.card },
  completed: { icon: 'award', color: colors.green, bg: '#e6efe7' },
  declined: { icon: 'x-circle', color: colors.muted, bg: colors.card },
  cancelled: { icon: 'slash', color: colors.danger, bg: '#f6e4e2' },
  info: { icon: 'info', color: colors.muted, bg: colors.card },
};

/** Gør beskedens tekst om til en type, en overskrift og resten (fx titlen) */
function parse(body: string): { kind: Kind; head: string; rest: string } {
  const rules: [RegExp, Kind, string][] = [
    [/^Ændring foreslået: /, 'proposed', 'Ændring foreslået'],
    [/^Aftale foreslået: /, 'proposed', 'Aftale foreslået'],
    [/^Ændring accepteret: /, 'accepted', 'Ændring accepteret'],
    [/^Aftale accepteret: /, 'accepted', 'Aftale accepteret'],
    [/^Tilbud accepteret: /, 'accepted', 'Tilbud accepteret'],
    [/^Ændring afvist – den gamle aftale gælder stadig: /, 'declined', 'Ændring afvist – den gamle aftale gælder'],
    [/^Aftale afvist: /, 'declined', 'Forslag afvist'],
    [/^Aftale annulleret: /, 'cancelled', 'Aftale annulleret'],
    [/^Lektion aflyst: /, 'cancelled', 'Lektion aflyst'],
    [/^Markeret som udført: /, 'done', 'Markeret som udført'],
  ];
  for (const [re, kind, head] of rules) if (re.test(body)) return { kind, head, rest: body.replace(re, '') };
  if (body.startsWith('Aftalen er gennemført')) return { kind: 'completed', head: 'Aftalen er gennemført', rest: body.replace(/^Aftalen er gennemført[^–]*– ?/, '') };
  return { kind: 'info', head: body, rest: '' };
}

// En hændelse i samtalen (aftale foreslået, accepteret, aflyst …) som en lille farvet kasse
export function ChatEvent({ body, who, mine, time, onPress }: { body: string; who: string; mine: boolean; time: string; onPress?: () => void }) {
  const { kind, head, rest } = parse(body);
  const l = look[kind];
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ hovered }: { hovered?: boolean }) => [styles.box, { backgroundColor: l.bg, borderLeftColor: l.color }, hovered && onPress && styles.hover]}>
      <View style={[styles.icon, { backgroundColor: l.color }]}>
        <Feather name={l.icon} size={14} color={colors.paper} />
      </View>
      <View style={styles.flex}>
        <View style={styles.headRow}>
          <WhoDot mine={mine} />
          <Text style={styles.head} numberOfLines={2}>
            {mine ? 'Du' : who} · {head}
          </Text>
        </View>
        {rest ? (
          <Text variant="small" color={colors.ink} numberOfLines={2}>
            {rest}
          </Text>
        ) : null}
      </View>
      <Text variant="mono" style={styles.time}>
        {time}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: colors.soft,
    borderLeftWidth: 4,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginVertical: 6,
  },
  hover: { borderColor: colors.ink },
  icon: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: border, borderColor: colors.ink },
  flex: { flex: 1, gap: 2 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  head: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 19, color: colors.ink, flexShrink: 1 },
  time: { fontSize: 11, color: colors.muted },
});
