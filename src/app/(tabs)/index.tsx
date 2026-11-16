import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Container, Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { departments, type Department } from '@/constants/departments';
import { border, colors, fonts } from '@/constants/theme';

export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const wide = width >= 900;

  return (
    <Screen fullBleed>
      <View style={styles.hero}>
        <Container>
          <Text variant="label" color={colors.yellow} style={styles.eyebrow}>
            ● Find folk til din musik
          </Text>
          <Text variant="display" color={colors.paper} style={width >= 760 && styles.displayBig}>
            Find den musiker du mangler.{' '}
            <Text variant="display" color={colors.yellow} style={width >= 760 && styles.displayBig}>
              Eller bliv fundet.
            </Text>
          </Text>
        </Container>
      </View>

      {/* Én bjælke med de fire afdelinger side om side (to og to på telefonen) */}
      <View style={[styles.bar, !wide && styles.barWrap]}>
        {departments.map((d, i) => (
          <DepartmentCell key={d.key} dept={d} wide={wide} first={wide ? i === 0 : i % 2 === 0} />
        ))}
      </View>
    </Screen>
  );
}

function DepartmentCell({ dept, wide, first }: { dept: Department; wide: boolean; first: boolean }) {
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
          <Text style={[styles.name, wide && styles.nameWide]} numberOfLines={1} adjustsFontSizeToFit>
            {dept.name}
          </Text>
          <Text style={styles.sub}>{dept.title}</Text>
          <Text style={[styles.arrow, (hovered || pressed) && styles.arrowHover]}>→</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.ink, paddingVertical: 36 },
  eyebrow: { marginBottom: 14 },
  displayBig: { fontSize: 88, lineHeight: 76 },
  bar: { flexDirection: 'row', borderTopWidth: border, borderBottomWidth: border, borderColor: colors.ink },
  barWrap: { flexWrap: 'wrap' },
  cell: { padding: 20, gap: 8, justifyContent: 'flex-end' },
  cellWide: { flex: 1, minHeight: 380 },
  cellHalf: { width: '50%', minHeight: 190, borderBottomWidth: border, borderBottomColor: colors.ink },
  cellDivider: { borderLeftWidth: border, borderLeftColor: colors.ink },
  cellHover: { opacity: 0.92 },
  name: { fontFamily: fonts.display, textTransform: 'uppercase', color: colors.paper, fontSize: 34, lineHeight: 32 },
  nameWide: { fontSize: 48, lineHeight: 44 },
  sub: { fontFamily: fonts.semibold, color: colors.paper, fontSize: 15, lineHeight: 20, opacity: 0.92 },
  arrow: { fontFamily: fonts.display, color: colors.paper, fontSize: 36, lineHeight: 40, marginTop: 6 },
  arrowHover: { transform: [{ translateX: 6 }] },
});
