import { TabList, TabSlot, TabTrigger, Tabs, type TabListProps, type TabTriggerSlotProps } from 'expo-router/ui';
import { usePathname, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, useWindowDimensions, View, type PressableStateCallbackType } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Feather from '@expo/vector-icons/Feather';

import { FeedbackFab } from '@/components/FeedbackFab';
import { Logo } from '@/components/Screen';
import { Text } from '@/components/Text';
import { border, colors, maxWidth, pagePadding, webBadgeSpace } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { useUnread } from '@/lib/unread';

const isWeb = Platform.OS === 'web';

/** Web på en smal skærm (telefon i browseren): bundbjælke som i appen i stedet for knapper øverst */
export function useCompactWeb() {
  const { width } = useWindowDimensions();
  return isWeb && width < 700;
}

// Én navigation til begge platforme: topbjælke på web, bundbjælke på telefonen
export default function TabsLayout() {
  const { session } = useSession();
  const { unread } = useUnread();
  const compact = useCompactWeb();
  const top = isWeb && !compact;

  // Rækkefølgen i bundmenuen – så markeringen kan glide hen til den aktive fane
  const routes = session ? ['/', '/beskeder', '/kalender', '/mig', '/feedback'] : ['/', '/mig', '/feedback', '/signup'];

  const bar = (
    <TabList asChild>
      <Bar routes={routes}>
        <TabTrigger name="index" href="/" asChild>
          <Tab icon="home">Forside</Tab>
        </TabTrigger>
        {/* Søgning efter folk – i topbjælken på web; på telefonen som forstørrelsesglas øverst */}
        <TabTrigger name="musikere" href="/musikere" asChild>
          <Tab icon="search" hidden={!top}>
            Søg efter musikere
          </Tab>
        </TabTrigger>
        {/* Beskeder og kalender giver kun mening, når man er logget ind */}
        <TabTrigger name="beskeder" href="/beskeder" asChild>
          <Tab icon="message-circle" badge={unread} hidden={!session}>
            Beskeder
          </Tab>
        </TabTrigger>
        <TabTrigger name="kalender" href="/kalender" asChild>
          <Tab icon="calendar" hidden={!session}>
            Min kalender
          </Tab>
        </TabTrigger>
        <TabTrigger name="mig" href="/mig" asChild>
          <Tab icon={session ? 'user' : 'log-in'}>{session ? 'Min profil' : 'Log ind'}</Tab>
        </TabTrigger>
        <TabTrigger name="feedback" href="/feedback" asChild>
          <Tab icon="star" short="Ønsker" hidden={top}>
            {'Ønsker & idéer'}
          </Tab>
        </TabTrigger>
        {!session ? <SignupTab /> : null}
      </Bar>
    </TabList>
  );

  return (
    <Tabs style={styles.flex}>
      {top ? bar : null}
      {/* Telefon i browseren: kun logoet øverst */}
      {compact ? (
        <View style={styles.slimBar}>
          <Logo size={24} />
          <SearchIcon />
        </View>
      ) : null}
      <TabSlot style={styles.flex} />
      {!top ? bar : null}
      {top ? <FeedbackFab /> : null}
    </Tabs>
  );
}

type ViewRef = React.ComponentProps<typeof View>['ref'];
type PressableRef = React.ComponentProps<typeof Pressable>['ref'];

function Bar({ children, ref, routes, ...rest }: TabListProps & { ref?: ViewRef; routes: string[] }) {
  const insets = useSafeAreaInsets();
  const compact = useCompactWeb();
  const pathname = usePathname();
  const active = routes.findIndex((r) => (r === '/' ? pathname === '/' : pathname.startsWith(r)));
  const [width, setWidth] = useState(0);
  const [x] = useState(() => new Animated.Value(0));
  const cell = width / routes.length;
  // Markeringen glider til den aktive fane i stedet for at springe
  useEffect(() => {
    if (!width || active < 0) return;
    Animated.spring(x, { toValue: active * cell, useNativeDriver: !isWeb, speed: 18, bounciness: 5 }).start();
  }, [active, cell, width, x]);
  if (isWeb && !compact) {
    return (
      <View {...rest} ref={ref as ViewRef} style={styles.webBar}>
        <View style={styles.webInner}>
          <Logo size={28} />
          <View style={styles.webLinks}>{children}</View>
        </View>
      </View>
    );
  }
  return (
    <View
      {...rest}
      ref={ref as ViewRef}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.nativeBar, { paddingBottom: isWeb ? webBadgeSpace : Math.max(insets.bottom, 10) }]}>
      {width > 0 && active >= 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.slider, isWeb && { bottom: webBadgeSpace - 4 }, { width: cell, transform: [{ translateX: x }] }]}
        />
      ) : null}
      {children}
    </View>
  );
}

// Forstørrelsesglas øverst til højre på telefonen – fører til søgningen efter musikere
function SearchIcon() {
  const router = useRouter();
  const pathname = usePathname();
  const here = pathname.startsWith('/musikere');
  return (
    <Pressable
      onPress={() => router.push('/musikere')}
      accessibilityRole="link"
      accessibilityLabel="Søg efter musikere"
      hitSlop={10}
      style={styles.searchIcon}>
      <Feather name="search" size={20} color={here ? colors.yellow : colors.paper} />
      <Text variant="label" color={here ? colors.yellow : colors.paper}>
        Søg efter musikere
      </Text>
    </Pressable>
  );
}

// Tydelig gul knap til nye brugere
function SignupTab() {
  const router = useRouter();
  const compact = useCompactWeb();
  if (isWeb && !compact) {
    return (
      <Pressable onPress={() => router.push('/signup')} style={[styles.pill, styles.signup]} accessibilityRole="link">
        <Text variant="label" color={colors.ink}>
          Opret profil
        </Text>
      </Pressable>
    );
  }
  return (
    <Pressable onPress={() => router.push('/signup')} style={styles.nativeTab} accessibilityRole="link">
      <Feather name="user-plus" size={20} color={colors.yellow} />
      <Text variant="label" color={colors.yellow} style={styles.nativeTabText} numberOfLines={1}>
        Opret profil
      </Text>
      <View style={styles.dot} />
    </Pressable>
  );
}

function Tab({
  children,
  isFocused,
  highlight,
  badge,
  hidden,
  ref,
  icon,
  short,
  ...props
}: TabTriggerSlotProps & {
  children: string;
  highlight?: boolean;
  badge?: number;
  hidden?: boolean;
  icon?: keyof typeof Feather.glyphMap;
  /** Kort navn i bundmenuen */
  short?: string;
}) {
  const compact = useCompactWeb();
  if (hidden) return null;
  // I bundmenuen er der ikke plads til "Min …" – der står "Kalender" og "Profil"
  const text = isWeb && !compact ? children : (short ?? children.replace(/^Min /, ''));
  const label = badge ? `${text} · ${badge > 9 ? '9+' : badge}` : text;
  if (isWeb && !compact) {
    const active = isFocused || highlight;
    return (
      <Pressable
        {...props}
        ref={ref as PressableRef}
        style={({ hovered }: PressableStateCallbackType & { hovered?: boolean }) => [
          styles.pill,
          highlight && styles.pillHighlight,
          (hovered || isFocused) && styles.pillActive,
        ]}>
        <Text variant="label" color={active || badge ? colors.yellow : colors.paper} style={styles.pillText}>
          {label}
        </Text>
      </Pressable>
    );
  }
  return (
    <Pressable {...props} ref={ref as PressableRef} style={styles.nativeTab}>
      {icon ? <Feather name={icon} size={20} color={isFocused || highlight || badge ? colors.yellow : colors.paper} /> : null}
      <Text
        variant="label"
        color={isFocused || highlight || badge ? colors.yellow : colors.paper}
        style={styles.nativeTabText}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}>
        {label}
      </Text>
      <View style={[styles.dot, isFocused && styles.dotActive]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },

  // Web
  webBar: {
    backgroundColor: colors.ink,
    borderBottomWidth: 1,
    borderBottomColor: colors.inkLine,
  },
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
  webLinks: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', flexShrink: 1 },
  pill: {
    borderWidth: border,
    borderColor: colors.paper,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  pillHighlight: { borderColor: colors.yellow },
  signup: { backgroundColor: colors.yellow, borderColor: colors.yellow },
  pillActive: { borderColor: colors.yellow },
  pillText: { color: colors.paper },

  slimBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.ink,
    paddingHorizontal: pagePadding,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.inkLine,
  },

  searchIcon: { flexDirection: 'row', alignItems: 'center', gap: 6 },

  // Telefon
  nativeBar: {
    flexDirection: 'row',
    backgroundColor: colors.ink,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.inkLine,
  },
  nativeTab: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 6, marginHorizontal: 2 },
  // Markeringen bag den aktive fane – glider mellem fanerne
  slider: { position: 'absolute', left: 0, top: 6, bottom: 6, backgroundColor: colors.inkLine, borderTopWidth: 2, borderTopColor: colors.yellow },
  nativeTabText: { fontSize: 11, letterSpacing: 0.6 },
  dot: { width: 6, height: 6, backgroundColor: 'transparent' },
  dotActive: { backgroundColor: colors.yellow },
});
