import Feather from '@expo/vector-icons/Feather';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/Button';
import { Container, Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { departments, type Department, type DepartmentKey } from '@/constants/departments';
import { border, colors, fonts } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

type Counts = Partial<Record<DepartmentKey, number>> & { profiles?: number };

export default function HomeScreen() {
  const router = useRouter();
  const { session } = useSession();
  const { width, height } = useWindowDimensions();
  const wide = width >= 900;
  // Overskrift og bokse skaleres efter både bredde og højde, så forsiden passer i vinduet
  // (også på bærbare med Windows-skalering, hvor vinduet kun er ca. 550–650 px højt)
  const short = wide && height < 760;
  const displaySize = width >= 760 ? Math.round(Math.max(48, Math.min(88, width * 0.07, height * 0.11))) : undefined;
  const displayStyle = displaySize ? { fontSize: displaySize, lineHeight: Math.round(displaySize * 0.86) } : undefined;
  const [counts, setCounts] = useState<Counts>({});

  // Antal aktive opslag pr. afdeling og antal musikere – vises kun, når der er nok til at give mening
  useEffect(() => {
    let active = true;
    Promise.all([
      ...departments.map((d) =>
        supabase
          .from('listings_feed')
          .select('id', { count: 'exact', head: true })
          .eq('department', d.key)
          .eq('status', 'active')
          .then(({ count }) => [d.key, count ?? 0] as const),
      ),
      supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .not('username', 'is', null)
        .then(({ count }) => ['profiles', count ?? 0] as const),
    ]).then((pairs) => {
      if (active) setCounts(Object.fromEntries(pairs));
    });
    return () => {
      active = false;
    };
  }, []);

  const totalListings = departments.reduce((s, d) => s + (counts[d.key] ?? 0), 0);
  const showStats = totalListings >= 10;

  return (
    <Screen fullBleed>
      {/* Hero */}
      <View style={styles.hero}>
        <Container>
          <Text variant="label" color={colors.yellow} style={styles.eyebrow}>
            ● Musikere, undervisere, producere og bands
          </Text>
          <Text variant="display" color={colors.paper} style={displayStyle}>
            Find den musiker du mangler.{wide ? '\n' : ' '}
            <Text variant="display" color={colors.yellow} style={displayStyle}>
              Eller bliv fundet.
            </Text>
          </Text>
          <View style={styles.heroActions}>
            {session ? (
              <>
                <Button title="+ Opret et opslag" variant="yellow" onPress={() => router.push('/profil/opslag/ny')} />
                <Button title="Min profil" variant="ghostLight" onPress={() => router.push('/mig')} />
              </>
            ) : (
              <>
                <Button title="Opret profil – det er gratis" variant="yellow" onPress={() => router.push('/signup')} />
                <Button title="Log ind" variant="ghostLight" onPress={() => router.push('/login')} />
              </>
            )}
          </View>
          {showStats ? (
            <Text variant="label" color={colors.soft} style={styles.stats}>
              {totalListings} aktive opslag · {counts.profiles ?? 0} musikere
            </Text>
          ) : null}
        </Container>
      </View>

      {/* Én bjælke med de fire afdelinger side om side (to og to på telefonen) */}
      <View style={[styles.bar, !wide && styles.barWrap]}>
        {departments.map((d, i) => (
          <DepartmentCell
            key={d.key}
            dept={d}
            wide={wide}
            first={wide ? i === 0 : i % 2 === 0}
            count={showStats ? counts[d.key] : undefined}
            // På telefonen skal det længste navn (UNDERVISNING) kunne være i en halv bredde
            short={short}
            nameSize={wide ? (short ? 38 : 48) : Math.min(34, Math.floor((width / 2 - 40) / 5.6))}
          />
        ))}
      </View>

      {/* Tre korte løfter – ikke mere */}
      <Container style={styles.promises}>
        <Pledge icon="star" text="Anmeldelser fra rigtige aftaler" />
        <Pledge icon="message-circle" text="Beskeder, tilbud og aftaler ét sted" />
      </Container>
    </Screen>
  );
}

function DepartmentCell({
  dept,
  wide,
  short,
  first,
  count,
  nameSize,
}: {
  dept: Department;
  wide: boolean;
  short: boolean;
  first: boolean;
  count?: number;
  nameSize: number;
}) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push({ pathname: '/afdeling/[dept]', params: { dept: dept.key } })}
      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [
        styles.cell,
        wide ? styles.cellWide : styles.cellHalf,
        short && styles.cellShort,
        !first && styles.cellDivider,
        { backgroundColor: dept.color },
      ]}>
      {({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => (
        <>
          {/* Navnet står øverst i boksen, så det kan ses uden at rulle */}
          <View style={styles.cellText}>
            {count !== undefined ? (
              <Text variant="label" color={colors.paper} style={styles.count}>
                {count} {count === 1 ? 'opslag' : 'opslag'}
              </Text>
            ) : null}
            <Text style={[styles.name, { fontSize: nameSize, lineHeight: Math.round(nameSize * 0.94) }]} numberOfLines={1}>
              {dept.name}
            </Text>
            <Text style={styles.sub}>{dept.title}</Text>
            {wide ? <Text style={styles.examples}>{dept.examples}</Text> : null}
          </View>
          {/* Rund pileknap i hjørnet (som kategorikort hos fx Spotify og Airbnb) viser, at hele boksen kan klikkes */}
          <View style={styles.ctaRow}>
            <Text style={[styles.ctaText, (hovered || pressed) && styles.ctaTextHover]}>Se opslag</Text>
            <View style={[styles.circle, (hovered || pressed) && styles.circleHover]}>
              <Feather name="arrow-right" size={22} color={dept.color} />
            </View>
          </View>
        </>
      )}
    </Pressable>
  );
}

function Pledge({ icon, text }: { icon: React.ComponentProps<typeof Feather>['name']; text: string }) {
  return (
    <View style={styles.promise}>
      <Feather name={icon} size={18} color={colors.ink} />
      <Text style={styles.promiseText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.ink, paddingTop: 28, paddingBottom: 28 },
  eyebrow: { marginBottom: 14 },
  heroActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 24 },
  stats: { marginTop: 18 },

  bar: { flexDirection: 'row', borderTopWidth: border, borderBottomWidth: border, borderColor: colors.ink },
  barWrap: { flexWrap: 'wrap' },
  cell: { padding: 20, justifyContent: 'space-between' },
  cellText: { gap: 8 },
  cellWide: { flex: 1, minHeight: 260 },
  cellShort: { minHeight: 0, paddingVertical: 16 },
  cellHalf: { width: '50%', minHeight: 170, borderBottomWidth: border, borderBottomColor: colors.ink },
  cellDivider: { borderLeftWidth: border, borderLeftColor: colors.ink },
  count: { opacity: 0.85 },
  name: { fontFamily: fonts.display, textTransform: 'uppercase', color: colors.paper, fontSize: 34, lineHeight: 32 },
  nameWide: { fontSize: 48, lineHeight: 44 },
  sub: { fontFamily: fonts.semibold, color: colors.paper, fontSize: 15, lineHeight: 20, opacity: 0.92 },
  examples: { fontFamily: fonts.regular, color: colors.paper, fontSize: 13, lineHeight: 18, opacity: 0.75 },
  ctaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 },
  ctaText: { fontFamily: fonts.semibold, color: colors.paper, fontSize: 15, opacity: 0.9 },
  ctaTextHover: { opacity: 1, textDecorationLine: 'underline' },
  circle: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  circleHover: { transform: [{ scale: 1.1 }] },

  promises: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 32, rowGap: 12, paddingTop: 28 },
  promise: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  promiseText: { fontFamily: fonts.semibold, fontSize: 15 },
});
