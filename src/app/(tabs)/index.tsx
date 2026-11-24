import Feather from '@expo/vector-icons/Feather';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/Button';
import { Container, Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { VerifyEmailBanner } from '@/components/VerifyEmailBanner';
import { departments, type Department, type DepartmentKey } from '@/constants/departments';
import { colors, fonts, maxWidth, pagePadding } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { fetchNews, newsDate, type News } from '@/lib/news';
import { supabase } from '@/lib/supabase';

type Counts = Partial<Record<DepartmentKey, number>> & { profiles?: number };

export default function HomeScreen() {
  const router = useRouter();
  const [latest, setLatest] = useState<News | null>(null);
  useEffect(() => {
    fetchNews(1).then((n) => setLatest(n[0] ?? null));
  }, []);
  const { session } = useSession();
  const { width, height } = useWindowDimensions();
  const wide = width >= 900;
  // Overskrift og bokse skaleres efter både bredde og højde, så forsiden passer i vinduet
  // (også på bærbare med Windows-skalering, hvor vinduet kun er ca. 550–650 px højt)
  const short = wide && height < 760;
  const displaySize = width >= 760 ? Math.round(Math.max(48, Math.min(76, width * 0.065, height * 0.09))) : undefined;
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

  // Kortene ligger i samme kolonne som overskriften, så alt flugter (fire på række, to og to på telefonen)
  const gap = wide ? 12 : 10;
  const inner = Math.min(width, maxWidth + pagePadding * 2) - pagePadding * 2;
  const tileWidth = (inner - gap * (wide ? 3 : 1)) / (wide ? 4 : 2);
  // Det længste navn (UNDERVISNING) skal kunne være på én linje
  const nameSize = Math.min(wide ? 40 : 30, Math.floor((tileWidth - (wide ? 36 : 28)) / 5.8));

  return (
    <Screen fullBleed>
      <View style={[styles.hero, short && styles.heroShort]}>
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

          {/* Søg efter en person – ligner et søgefelt og fører til søgesiden */}
          <Pressable
            accessibilityRole="search"
            onPress={() => router.push('/musikere')}
            style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [
              styles.findPeople,
              (hovered || pressed) && styles.findPeopleHover,
            ]}>
            <Feather name="search" size={22} color={colors.ink} />
            <Text style={styles.findPeopleText} numberOfLines={1}>
              {wide ? 'Søg efter en musiker – navn, instrument eller by' : 'Søg efter en musiker'}
            </Text>
            <View style={styles.findPeopleBtn}>
              <Text style={styles.findPeopleBtnText}>Søg</Text>
            </View>
          </Pressable>

          <View style={[styles.tiles, { gap, marginTop: short ? 28 : 40 }]}>
            {departments.map((d) => (
              <DepartmentTile key={d.key} dept={d} width={tileWidth} wide={wide} nameSize={nameSize} count={showStats ? counts[d.key] : undefined} />
            ))}
          </View>
          {showStats ? (
            <Text variant="label" color={colors.soft} style={styles.stats}>
              {totalListings} aktive opslag · {counts.profiles ?? 0} musikere
            </Text>
          ) : null}
        </Container>
      </View>

      {session ? (
        <Container style={styles.verify}>
          <VerifyEmailBanner closable />
        </Container>
      ) : null}

      {/* Nyt fra Musiclinq – den nyeste nyhed */}
      {latest ? (
        <Container>
          <Pressable
            onPress={() => router.push('/nyheder')}
            style={({ hovered }: { hovered?: boolean }) => [styles.news, hovered && styles.newsHover]}
            accessibilityRole="link">
            <Text variant="label" color={colors.ink} style={styles.newsTag}>
              Nyt · {newsDate(latest.created_at)}
            </Text>
            <Text style={styles.newsTitle} numberOfLines={1}>
              {latest.title}
            </Text>
            <Text variant="label" color={colors.ink}>
              Alle nyheder →
            </Text>
          </Pressable>
        </Container>
      ) : null}

      <Container style={styles.promises}>
        <Pledge icon="star" text="Anmeldelser fra rigtige aftaler" />
        <Pledge icon="message-circle" text="Beskeder, tilbud og aftaler ét sted" />
      </Container>
    </Screen>
  );
}

// Kategorikort: navn øverst, rund pileknap nederst til højre – hele kortet er et link
function DepartmentTile({
  dept,
  width,
  wide,
  nameSize,
  count,
}: {
  dept: Department;
  width: number;
  wide: boolean;
  nameSize: number;
  count?: number;
}) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push({ pathname: '/afdeling/[dept]', params: { dept: dept.key } })}
      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [
        styles.tile,
        wide ? styles.tileWide : styles.tilePhone,
        { width, backgroundColor: dept.color },
        (hovered || pressed) && styles.tileHover,
      ]}>
      {({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => (
        <>
          <View style={styles.tileText}>
            {count !== undefined ? (
              <Text variant="label" color={colors.paper} style={styles.count}>
                {count} opslag
              </Text>
            ) : null}
            <Text style={[styles.name, { fontSize: nameSize, lineHeight: Math.round(nameSize * 0.95) }]} numberOfLines={1}>
              {dept.name}
            </Text>
            <Text style={styles.sub}>{dept.title}</Text>
            {wide ? <Text style={styles.examples}>{dept.examples}</Text> : null}
          </View>
          <View style={styles.ctaRow}>
            <Text style={[styles.ctaText, (hovered || pressed) && styles.ctaTextHover]}>Se opslag</Text>
            <View style={[styles.circle, (hovered || pressed) && styles.circleHover]}>
              <Feather name="arrow-right" size={18} color={dept.color} />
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
  verify: { marginTop: 20 },
  news: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
    borderWidth: 2,
    borderColor: colors.ink,
    backgroundColor: colors.yellow,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 20,
  },
  newsHover: { transform: [{ translateY: -2 }] },
  newsTag: { fontFamily: fonts.bold },
  newsTitle: { flex: 1, minWidth: 160, fontFamily: fonts.bold, fontSize: 15, color: colors.ink },
  hero: { backgroundColor: colors.ink, paddingTop: 44, paddingBottom: 44 },
  heroShort: { paddingTop: 28, paddingBottom: 28 },
  eyebrow: { marginBottom: 14 },
  heroActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 24 },
  stats: { marginTop: 16 },
  findPeople: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 24,
    maxWidth: 640,
    backgroundColor: colors.paper,
    borderWidth: 2,
    borderColor: colors.yellow,
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 6,
  },
  findPeopleHover: { transform: [{ translateY: -2 }] },
  findPeopleText: { flex: 1, fontFamily: fonts.semibold, fontSize: 17, color: colors.muted },
  findPeopleBtn: { backgroundColor: colors.yellow, paddingHorizontal: 18, paddingVertical: 10 },
  findPeopleBtnText: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },

  tiles: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: { justifyContent: 'space-between' },
  tileWide: { padding: 18, minHeight: 176 },
  tilePhone: { padding: 14, minHeight: 150 },
  tileHover: { transform: [{ translateY: -3 }] },
  tileText: { gap: 6 },
  count: { opacity: 0.85 },
  name: { fontFamily: fonts.display, textTransform: 'uppercase', color: colors.paper },
  sub: { fontFamily: fonts.semibold, color: colors.paper, fontSize: 14, lineHeight: 19, opacity: 0.95 },
  examples: { fontFamily: fonts.regular, color: colors.paper, fontSize: 13, lineHeight: 18, opacity: 0.75 },
  ctaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
  ctaText: { fontFamily: fonts.semibold, color: colors.paper, fontSize: 14, opacity: 0.9 },
  ctaTextHover: { opacity: 1, textDecorationLine: 'underline' },
  circle: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  circleHover: { transform: [{ scale: 1.1 }] },

  promises: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 32, rowGap: 12, paddingTop: 28 },
  promise: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  promiseText: { fontFamily: fonts.semibold, fontSize: 15 },
});
