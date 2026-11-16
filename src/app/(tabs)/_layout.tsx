import { TabList, TabSlot, TabTrigger, Tabs, type TabListProps, type TabTriggerSlotProps } from 'expo-router/ui';
import { Platform, Pressable, StyleSheet, View, type PressableStateCallbackType } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Logo } from '@/components/Screen';
import { Text } from '@/components/Text';
import { border, colors, maxWidth, pagePadding } from '@/constants/theme';
import { useSession } from '@/lib/auth';

const isWeb = Platform.OS === 'web';

// Én navigation til begge platforme: topbjælke på web, bundbjælke på telefonen
export default function TabsLayout() {
  const { session } = useSession();

  const bar = (
    <TabList asChild>
      <Bar>
        <TabTrigger name="index" href="/" asChild>
          <Tab>Forside</Tab>
        </TabTrigger>
        <TabTrigger name="opslag" href="/opslag" asChild>
          <Tab>Opslag</Tab>
        </TabTrigger>
        <TabTrigger name="beskeder" href="/beskeder" asChild>
          <Tab>Beskeder</Tab>
        </TabTrigger>
        <TabTrigger name="mig" href="/mig" asChild>
          <Tab highlight={!session}>{session ? 'Mig' : 'Log ind'}</Tab>
        </TabTrigger>
      </Bar>
    </TabList>
  );

  return (
    <Tabs style={styles.flex}>
      {isWeb ? bar : null}
      <TabSlot style={styles.flex} />
      {!isWeb ? bar : null}
    </Tabs>
  );
}

type ViewRef = React.ComponentProps<typeof View>['ref'];
type PressableRef = React.ComponentProps<typeof Pressable>['ref'];

function Bar({ children, ref, ...rest }: TabListProps & { ref?: ViewRef }) {
  const insets = useSafeAreaInsets();
  if (isWeb) {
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
    <View {...rest} ref={ref as ViewRef} style={[styles.nativeBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {children}
    </View>
  );
}

function Tab({
  children,
  isFocused,
  highlight,
  ref,
  ...props
}: TabTriggerSlotProps & { children: string; highlight?: boolean }) {
  if (isWeb) {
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
        <Text variant="label" color={active ? colors.yellow : colors.paper} style={styles.pillText}>
          {children}
        </Text>
      </Pressable>
    );
  }
  return (
    <Pressable {...props} ref={ref as PressableRef} style={styles.nativeTab}>
      <Text
        variant="label"
        color={isFocused ? colors.yellow : highlight ? colors.yellow : colors.paper}
        style={styles.nativeTabText}>
        {children}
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
    gap: 16,
  },
  webLinks: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'flex-end' },
  pill: {
    borderWidth: border,
    borderColor: colors.paper,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  pillHighlight: { borderColor: colors.yellow },
  pillActive: { borderColor: colors.yellow },
  pillText: { color: colors.paper },

  // Telefon
  nativeBar: {
    flexDirection: 'row',
    backgroundColor: colors.ink,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.inkLine,
  },
  nativeTab: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 4 },
  nativeTabText: { fontSize: 11, letterSpacing: 0.6 },
  dot: { width: 6, height: 6, backgroundColor: 'transparent' },
  dotActive: { backgroundColor: colors.yellow },
});
