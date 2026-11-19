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
  const { width } = useWindowDimensions();
  const wide = width >= 900;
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
    <Screen fullBleed flushFooter>
      {/* Hero */}
      <View style={styles.hero}>
        <Container>
          <Text variant="label" color={colors.yellow} style={styles.eyebrow}>
            ● Musikere, undervisere, producere og bands
          </Text>
          <Text variant="display" color={colors.paper} style={width >= 760 && styles.displayBig}>
            Find den musiker du mangler.{' '}
            <Text variant="display" color={colors.yellow} style={width >= 760 && styles.displayBig}>
              Eller bliv fundet.
            </Text>
          </Text>
          <Text variant="lead" color={colors.soft} style={styles.heroLead}>
            Ét sted til timer, livemusik, produktion og bandmedlemmer – med anmeldelser fra rigtige aftaler i stedet for opslag i en Facebook-gruppe.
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
            nameSize={wide ? 48 : Math.min(34, Math.floor((width / 2 - 40) / 5.6))}
          />
        ))}
      </View>

      {/* Sådan virker det */}
      <Container style={styles.section}>
        <Text variant="label">Sådan virker det</Text>
        <Text variant="h1" style={styles.sectionTitle}>
          Fra opslag til aftale på tre trin
        </Text>
        <View style={[styles.steps, wide && styles.row]}>
          <Step n={1} title="Lav en profil" text="Vis hvem du er, hvad du spiller, og læg lydklip, videoer og links i din portefølje." />
          <Step n={2} title="Find eller bliv fundet" text="Lav et opslag, når du tilbyder noget eller mangler nogen – eller skriv direkte til folk, du kan lide." />
          <Step n={3} title="Lav aftalen her" text="Aftal pris og tidspunkt i beskederne. Når jobbet er gjort, anmelder køberen – så andre kan se, du er til at stole på." />
        </View>
      </Container>

      {/* Tryghed */}
      <View style={styles.trustBand}>
        <Container style={styles.trustInner}>
          <View style={[wide && styles.row, styles.trustHead]}>
            <View style={styles.flex}>
              <Text variant="label" color={colors.yellow}>
                Tryghed først
              </Text>
              <Text variant="h1" color={colors.paper} style={styles.sectionTitle}>
                Tryggere end en Facebook-gruppe
              </Text>
            </View>
            <Text color={colors.soft} style={[styles.trustLead, wide && styles.trustLeadWide]}>
              I en gruppe kan alle skrive hvad som helst. På Musiclinq kan du se, hvem der har leveret før – og hvordan det gik.
            </Text>
          </View>
          <View style={[styles.points, wide && styles.row]}>
            <Point icon="star" title="Ægte anmeldelser" text="Kun den, der har købt, kan anmelde – og kun efter en aftale, som begge har markeret som udført." />
            <Point icon="shield" title="Tryghedsmærke" text="Hver profil viser gennemførte aftaler, bedømmelser, portefølje og bekræftet e-mail." />
            <Point icon="message-circle" title="Alt samlet ét sted" text="Beskeder, tilbud, aftaler og kalender – så intet forsvinder i en tråd." />
            <Point icon="flag" title="Rapportér med ét tryk" text="Spam og falske profiler kan rapporteres og bliver fjernet." />
          </View>
        </Container>
      </View>

      {/* Ofte stillede spørgsmål */}
      <Container style={styles.section}>
        <Text variant="label">Spørgsmål og svar</Text>
        <Text variant="h1" style={styles.sectionTitle}>
          Godt at vide
        </Text>
        <View style={styles.faq}>
          <Faq q="Koster det noget?" a="Nej. Det er gratis at oprette en profil, lave opslag og skrive med andre." />
          <Faq q="Hvordan betaler man?" a="Det aftaler I selv – fx MobilePay eller kontant. Musiclinq holder ikke på pengene." />
          <Faq q="Skal jeg vælge, om jeg tilbyder eller søger?" a="Nej. Din profil er bare dig. Du kan både lave opslag, hvor du tilbyder noget, og opslag, hvor du søger nogen." />
          <Faq q="Hvem står bag?" a="Musiclinq er lavet af tre studerende på HA(it.) ved CBS som et projekt i Innovation og ny teknologi." />
        </View>
      </Container>

      {/* Afslutning */}
      <View style={styles.cta}>
        <Container style={styles.ctaInner}>
          <Text variant="h1" style={styles.ctaTitle}>
            {session ? 'Har du noget at tilbyde – eller mangler du nogen?' : 'Klar? Det tager et minut.'}
          </Text>
          <Button
            title={session ? '+ Opret et opslag' : 'Opret profil'}
            onPress={() => router.push(session ? '/profil/opslag/ny' : '/signup')}
          />
        </Container>
      </View>
    </Screen>
  );
}

function DepartmentCell({ dept, wide, first, count, nameSize }: { dept: Department; wide: boolean; first: boolean; count?: number; nameSize: number }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push({ pathname: '/afdeling/[dept]', params: { dept: dept.key } })}
      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [
        styles.cell,
        wide ? styles.cellWide : styles.cellHalf,
        !first && styles.cellDivider,
        { backgroundColor: dept.color },
        (hovered || pressed) && styles.cellHover,
      ]}>
      {({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => (
        <>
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
          <Text style={[styles.arrow, (hovered || pressed) && styles.arrowHover]}>→</Text>
        </>
      )}
    </Pressable>
  );
}

function Step({ n, title, text }: { n: number; title: string; text: string }) {
  return (
    <View style={styles.step}>
      <Text style={styles.stepNo}>{n}</Text>
      <Text variant="h3">{title}</Text>
      <Text variant="small" style={styles.stepText}>
        {text}
      </Text>
    </View>
  );
}

function Point({ icon, title, text }: { icon: React.ComponentProps<typeof Feather>['name']; title: string; text: string }) {
  return (
    <View style={styles.point}>
      <View style={styles.pointIcon}>
        <Feather name={icon} size={22} color={colors.ink} />
      </View>
      <Text style={styles.pointTitle}>{title}</Text>
      <Text color={colors.soft} style={styles.pointText}>
        {text}
      </Text>
    </View>
  );
}

function Faq({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Pressable onPress={() => setOpen((o) => !o)} style={styles.faqItem} accessibilityRole="button" accessibilityState={{ expanded: open }}>
      <View style={styles.faqHead}>
        <Text style={styles.faqQ}>{q}</Text>
        <Text style={styles.faqToggle}>{open ? '−' : '+'}</Text>
      </View>
      {open ? <Text style={styles.faqA}>{a}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row' },
  hero: { backgroundColor: colors.ink, paddingTop: 36, paddingBottom: 40 },
  eyebrow: { marginBottom: 14 },
  displayBig: { fontSize: 88, lineHeight: 76 },
  heroLead: { marginTop: 18, maxWidth: 640 },
  heroActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 24 },
  stats: { marginTop: 18 },

  bar: { flexDirection: 'row', borderTopWidth: border, borderBottomWidth: border, borderColor: colors.ink },
  barWrap: { flexWrap: 'wrap' },
  cell: { padding: 20, gap: 8, justifyContent: 'flex-end' },
  cellWide: { flex: 1, minHeight: 380 },
  cellHalf: { width: '50%', minHeight: 190, borderBottomWidth: border, borderBottomColor: colors.ink },
  cellDivider: { borderLeftWidth: border, borderLeftColor: colors.ink },
  cellHover: { opacity: 0.92 },
  count: { opacity: 0.85 },
  name: { fontFamily: fonts.display, textTransform: 'uppercase', color: colors.paper, fontSize: 34, lineHeight: 32 },
  nameWide: { fontSize: 48, lineHeight: 44 },
  sub: { fontFamily: fonts.semibold, color: colors.paper, fontSize: 15, lineHeight: 20, opacity: 0.92 },
  examples: { fontFamily: fonts.regular, color: colors.paper, fontSize: 13, lineHeight: 18, opacity: 0.75 },
  arrow: { fontFamily: fonts.display, color: colors.paper, fontSize: 36, lineHeight: 40, marginTop: 6 },
  arrowHover: { transform: [{ translateX: 6 }] },

  section: { paddingTop: 56, paddingBottom: 8 },
  sectionTitle: { marginTop: 6, marginBottom: 24 },
  steps: { gap: 16 },
  step: { flex: 1, borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, padding: 20, gap: 8 },
  stepNo: { fontFamily: fonts.display, fontSize: 56, lineHeight: 52, color: colors.accent },
  stepText: { color: colors.ink, fontSize: 15, lineHeight: 22 },

  trustBand: { backgroundColor: colors.ink, marginTop: 56 },
  trustInner: { paddingTop: 48, paddingBottom: 48 },
  trustHead: { gap: 24, alignItems: 'flex-end', marginBottom: 8 },
  trustLead: { fontSize: 17, lineHeight: 25, marginBottom: 24 },
  trustLeadWide: { maxWidth: 420 },
  points: { gap: 16, flexWrap: 'wrap' },
  point: { flex: 1, minWidth: 220, borderTopWidth: border, borderTopColor: colors.yellow, paddingTop: 16, gap: 8 },
  pointIcon: { width: 44, height: 44, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center' },
  pointTitle: { fontFamily: fonts.condensed, fontSize: 24, lineHeight: 26, color: colors.paper },
  pointText: { fontSize: 15, lineHeight: 22 },

  faq: { borderTopWidth: border, borderTopColor: colors.ink, maxWidth: 820 },
  faqItem: { borderBottomWidth: border, borderBottomColor: colors.ink, paddingVertical: 16, gap: 8 },
  faqHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  faqQ: { flex: 1, fontFamily: fonts.condensed, fontSize: 22, lineHeight: 26 },
  faqToggle: { fontFamily: fonts.display, fontSize: 28, lineHeight: 30 },
  faqA: { fontSize: 16, lineHeight: 24, maxWidth: 680 },

  cta: { backgroundColor: colors.yellow, borderTopWidth: border, borderBottomWidth: border, borderColor: colors.ink, marginTop: 56 },
  ctaInner: { paddingTop: 40, paddingBottom: 40, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  ctaTitle: { flexShrink: 1 },
});
