import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Container, Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { departments, type Department } from '@/constants/departments';
import { border, colors, fonts } from '@/constants/theme';

export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const wide = width >= 760;

  return (
    <Screen fullBleed>
      <View style={styles.hero}>
        <Container>
          <Text variant="label" color={colors.yellow} style={styles.eyebrow}>
            ● Find folk til din musik
          </Text>
          <Text variant="display" color={colors.paper} style={wide && styles.displayBig}>
            Find den musiker du mangler.{' '}
            <Text variant="display" color={colors.yellow} style={wide && styles.displayBig}>
              Eller bliv fundet.
            </Text>
          </Text>
        </Container>
      </View>

      {/* De fire afdelinger som bjælker i fuld bredde */}
      <View style={styles.bars}>
        {departments.map((d) => (
          <DepartmentBar key={d.key} dept={d} wide={wide} />
        ))}
      </View>
    </Screen>
  );
}

function DepartmentBar({ dept, wide }: { dept: Department; wide: boolean }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push({ pathname: '/afdeling/[dept]', params: { dept: dept.key } })}
      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [
        styles.bar,
        { backgroundColor: dept.color },
        (hovered || pressed) && styles.barHover,
      ]}>
      {({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => (
        <Container style={[styles.barInner, wide && styles.barInnerWide]}>
          <View style={styles.flex}>
            <Text style={[styles.barName, wide && styles.barNameWide]}>{dept.name}</Text>
            <Text style={styles.barSub}>{dept.title}</Text>
          </View>
          <Text style={[styles.arrow, (hovered || pressed) && styles.arrowHover]}>→</Text>
        </Container>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { backgroundColor: colors.ink, paddingVertical: 36 },
  eyebrow: { marginBottom: 14 },
  displayBig: { fontSize: 88, lineHeight: 76 },
  bars: { borderTopWidth: border, borderTopColor: colors.ink },
  bar: { borderBottomWidth: border, borderBottomColor: colors.ink },
  barHover: { opacity: 0.94 },
  barInner: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingTop: 22, paddingBottom: 22 },
  barInnerWide: { paddingTop: 34, paddingBottom: 34 },
  barName: { fontFamily: fonts.display, textTransform: 'uppercase', color: colors.paper, fontSize: 52, lineHeight: 48 },
  barNameWide: { fontSize: 96, lineHeight: 86 },
  barSub: { fontFamily: fonts.semibold, color: colors.paper, fontSize: 17, lineHeight: 22, marginTop: 6, opacity: 0.92 },
  arrow: { fontFamily: fonts.display, color: colors.paper, fontSize: 48, lineHeight: 52 },
  arrowHover: { transform: [{ translateX: 6 }] },
});
