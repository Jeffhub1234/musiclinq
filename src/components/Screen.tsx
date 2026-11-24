import Feather from '@expo/vector-icons/Feather';
import { Link, useRouter, useSegments } from 'expo-router';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts, maxWidth, pagePadding } from '@/constants/theme';
import { useSession } from '@/lib/auth';

import { FeedbackFab } from './FeedbackFab';
import { Footer } from './Footer';
import { Text } from './Text';

type Props = {
  children: React.ReactNode;
  /** Til at rulle siden programmatisk (fx ned til anmeldelser) */
  scrollRef?: React.Ref<ScrollViewInstance>;
  /** Mørk baggrund (blæk) i stedet for papir */
  dark?: boolean;
  /** Skjul den lille mørke topbjælke med logoet (bruges på telefonen) */
  noTopBar?: boolean;
  /** Indhold der skal fylde hele bredden (fx hero-sektioner) lægges udenom containeren */
  fullBleed?: boolean;
  contentStyle?: ViewStyle;
  /** Centrér indholdet lodret (login-skærme) */
  centered?: boolean;
  /** Footeren sidder direkte under indholdet (når siden selv slutter med en farvet sektion) */
  flushFooter?: boolean;
};

export function Screen({ children, dark, noTopBar, fullBleed, contentStyle, centered, flushFooter, scrollRef }: Props) {
  const insets = useSafeAreaInsets();
  const segments = useSegments();
  const bg = dark ? colors.ink : colors.paper;
  // Inde i fanerne tegner fane-layoutet selv bjælken; udenfor skal skærmen selv have én
  const inTabs = segments[0] === '(tabs)';

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {Platform.OS !== 'web' && !noTopBar ? <TopBar inset={insets.top} showBack={!inTabs} /> : null}
      {Platform.OS === 'web' && !noTopBar && !inTabs ? <WebHeader /> : null}
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={[styles.scroll, centered && styles.centered, { paddingBottom: noTopBar ? insets.bottom + 32 : 0 }]}
        keyboardShouldPersistTaps="handled">
        <View style={[styles.flexGrow, centered && styles.centered]}>
          {fullBleed ? children : <Container style={contentStyle}>{children}</Container>}
        </View>
        {/* Footer på alle almindelige sider (ikke login-skærmene) */}
        {!noTopBar ? <Footer flush={flushFooter} /> : null}
      </ScrollView>
      {/* Ønsker & idéer – lille knap nederst til højre (kun på computer) */}
      {!noTopBar && !inTabs ? <FeedbackFab /> : null}
    </KeyboardAvoidingView>
  );
}

/** Centreret kolonne med samme maksbredde som landingssiden */
export function Container({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.container, style]}>{children}</View>;
}

function TopBar({ inset, showBack }: { inset: number; showBack: boolean }) {
  const router = useRouter();
  return (
    <View style={[styles.topBar, { paddingTop: inset + 10 }]}>
      <Link href="/" asChild>
        <Pressable>
          <Text style={styles.logo}>Musiclinq</Text>
        </Pressable>
      </Link>
      <View style={styles.slimRight}>
        <Pressable onPress={() => router.push('/musikere')} style={styles.slimSearch} accessibilityLabel="Søg efter musikere" hitSlop={10}>
          <Feather name="search" size={20} color={colors.paper} />
          <Text variant="label" color={colors.paper}>
            Søg
          </Text>
        </Pressable>
        {showBack ? (
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" hitSlop={10}>
            <Text variant="label" color={colors.paper}>
              ← Tilbage
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const linksIn = [
  { label: 'Forside', href: '/' },
  { label: 'Søg efter musikere', href: '/musikere' },
  { label: 'Beskeder', href: '/beskeder' },
  { label: 'Min kalender', href: '/kalender' },
  { label: 'Min profil', href: '/mig' },
] as const;

const linksOut = [
  { label: 'Forside', href: '/' },
  { label: 'Søg efter musikere', href: '/musikere' },
  { label: 'Log ind', href: '/login' },
] as const;

// Samme bjælke som på fanerne, til sider udenfor (profil, redigér, portefølje …)
function WebHeader() {
  const { session } = useSession();
  const { width } = useWindowDimensions();
  const webLinks = session ? linksIn : linksOut;
  // Telefon i browseren: logo + én knap i én linje i stedet for fire knapper over to linjer
  if (width < 700) {
    return (
      <View style={styles.webBar}>
        <View style={[styles.webInner, styles.webSlim]}>
          <Link href="/" asChild>
            <Pressable>
              <Logo size={24} />
            </Pressable>
          </Link>
          <View style={styles.slimRight}>
            <Link href="/musikere" asChild>
              <Pressable style={styles.slimSearch} accessibilityLabel="Søg efter musikere" hitSlop={8}>
                <Feather name="search" size={20} color={colors.paper} />
                <Text variant="label" color={colors.paper}>
                  Søg
                </Text>
              </Pressable>
            </Link>
            <Link href={session ? '/mig' : '/login'} asChild>
              <Pressable style={styles.pill}>
                <Text variant="label" color={colors.paper}>
                  {session ? 'Min profil' : 'Log ind'}
                </Text>
              </Pressable>
            </Link>
          </View>
        </View>
      </View>
    );
  }
  return (
    <View style={styles.webBar}>
      <View style={styles.webInner}>
        <Link href="/" asChild>
          <Pressable>
            <Logo size={28} />
          </Pressable>
        </Link>
        <View style={styles.webLinks}>
          {webLinks.map((l) => (
            <Link key={l.href} href={l.href} asChild>
              <Pressable style={styles.pill}>
                <Text variant="label" color={colors.paper}>
                  {l.label}
                </Text>
              </Pressable>
            </Link>
          ))}
          {!session ? (
            <Link href="/signup" asChild>
              <Pressable style={StyleSheet.flatten([styles.pill, styles.signup])}>
                <Text variant="label" color={colors.ink}>
                  Opret profil
                </Text>
              </Pressable>
            </Link>
          ) : null}
        </View>
      </View>
    </View>
  );
}

export function Logo({ size = 24 }: { size?: number }) {
  return <Text style={[styles.logo, { fontSize: size, lineHeight: size }]}>Musiclinq</Text>;
}

const styles = StyleSheet.create({
  slimRight: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  slimSearch: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flex: { flex: 1 },
  scroll: { flexGrow: 1 },
  flexGrow: { flexGrow: 1 },
  centered: { justifyContent: 'center' },
  container: {
    width: '100%',
    maxWidth: maxWidth + pagePadding * 2,
    alignSelf: 'center',
    paddingHorizontal: pagePadding,
    paddingTop: 24,
  },
  topBar: {
    backgroundColor: colors.ink,
    paddingHorizontal: pagePadding,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.inkLine,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  webBar: { backgroundColor: colors.ink, borderBottomWidth: 1, borderBottomColor: colors.inkLine },
  webInner: {
    width: '100%',
    maxWidth: maxWidth + pagePadding * 2,
    alignSelf: 'center',
    paddingHorizontal: pagePadding,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  webSlim: { paddingVertical: 10, flexWrap: 'nowrap' },
  webLinks: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', flexShrink: 1 },
  pill: { borderWidth: 2, borderColor: colors.paper, paddingVertical: 6, paddingHorizontal: 12 },
  signup: { backgroundColor: colors.yellow, borderColor: colors.yellow },
  logo: {
    fontFamily: fonts.display,
    fontSize: 24,
    lineHeight: 24,
    textTransform: 'uppercase',
    color: colors.paper,
  },
});
