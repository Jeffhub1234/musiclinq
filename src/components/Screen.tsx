import { Link } from 'expo-router';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts, maxWidth, pagePadding } from '@/constants/theme';

import { Text } from './Text';

type Props = {
  children: React.ReactNode;
  /** Mørk baggrund (blæk) i stedet for papir */
  dark?: boolean;
  /** Skjul den lille mørke topbjælke med logoet (bruges på telefonen) */
  noTopBar?: boolean;
  /** Indhold der skal fylde hele bredden (fx hero-sektioner) lægges udenom containeren */
  fullBleed?: boolean;
  contentStyle?: ViewStyle;
  /** Centrér indholdet lodret (login-skærme) */
  centered?: boolean;
};

export function Screen({ children, dark, noTopBar, fullBleed, contentStyle, centered }: Props) {
  const insets = useSafeAreaInsets();
  const bg = dark ? colors.ink : colors.paper;

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {Platform.OS !== 'web' && !noTopBar ? <TopBar inset={insets.top} /> : null}
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.scroll,
          centered && styles.centered,
          { paddingBottom: insets.bottom + 32 },
        ]}
        keyboardShouldPersistTaps="handled">
        {fullBleed ? children : <Container style={contentStyle}>{children}</Container>}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Centreret kolonne med samme maksbredde som landingssiden */
export function Container({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.container, style]}>{children}</View>;
}

function TopBar({ inset }: { inset: number }) {
  return (
    <View style={[styles.topBar, { paddingTop: inset + 10 }]}>
      <Link href="/" asChild>
        <Pressable>
          <Text style={styles.logo}>Musiclinq</Text>
        </Pressable>
      </Link>
    </View>
  );
}

export function Logo({ size = 24 }: { size?: number }) {
  return <Text style={[styles.logo, { fontSize: size, lineHeight: size }]}>Musiclinq</Text>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { flexGrow: 1 },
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
  },
  logo: {
    fontFamily: fonts.display,
    fontSize: 24,
    lineHeight: 24,
    textTransform: 'uppercase',
    color: colors.paper,
  },
});
