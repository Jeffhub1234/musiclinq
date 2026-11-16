import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Container, Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { departments, type Department } from '@/constants/departments';
import { border, colors, fonts } from '@/constants/theme';

export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const twoColumns = width >= 760;

  return (
    <Screen fullBleed>
      <View style={styles.hero}>
        <Container>
          <Text variant="label" color={colors.yellow} style={styles.eyebrow}>
            ● Find folk til din musik
          </Text>
          <Text variant="display" color={colors.paper} style={twoColumns && styles.displayBig}>
            Find den musiker du mangler.{' '}
            <Text variant="display" color={colors.yellow} style={twoColumns && styles.displayBig}>
              Eller bliv fundet.
            </Text>
          </Text>
          <Text variant="lead" color="#ddd6c8" style={styles.lead}>
            Musiclinq samler producere, mixteknikere, sangere, musikere og undervisere ét sted.
          </Text>
        </Container>
      </View>

      <Container>
        <View style={styles.sectionHead}>
          <Text variant="h1">Hvad leder du efter?</Text>
        </View>
        <View style={[styles.grid, twoColumns && styles.gridTwo]}>
          {departments.map((d) => (
            <DepartmentCard key={d.key} dept={d} half={twoColumns} />
          ))}
        </View>
      </Container>
    </Screen>
  );
}

// Link med asChild smider funktions-styles væk, så vi navigerer selv
function DepartmentCard({ dept, half }: { dept: Department; half: boolean }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push({ pathname: '/afdeling/[dept]', params: { dept: dept.key } })}
      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [
        styles.card,
        half && styles.cardHalf,
        (hovered || pressed) && styles.cardHover,
      ]}>
        <View style={[styles.stripe, { backgroundColor: dept.color }]} />
        <View style={styles.cardBody}>
          <Text variant="h1" color={dept.color} style={styles.cardTitle}>
            {dept.name}
          </Text>
          <Text style={styles.cardSub}>{dept.title}</Text>
          <Text variant="small" style={styles.examples}>
            {dept.examples}
          </Text>
          <Text style={styles.more}>Se opslag →</Text>
        </View>
      </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.ink, paddingVertical: 40 },
  eyebrow: { marginBottom: 14 },
  displayBig: { fontSize: 96, lineHeight: 82 },
  lead: { marginTop: 20, maxWidth: 520 },
  sectionHead: {
    borderBottomWidth: border,
    borderBottomColor: colors.ink,
    paddingBottom: 10,
    marginBottom: 20,
    marginTop: 16,
  },
  grid: { gap: 16, paddingBottom: 24 },
  gridTwo: { flexDirection: 'row', flexWrap: 'wrap' },
  card: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderWidth: border,
    borderColor: colors.ink,
  },
  cardHalf: { width: '48.5%' },
  cardHover: { transform: [{ translateX: -3 }, { translateY: -3 }] },
  stripe: { width: 10 },
  cardBody: { flex: 1, padding: 22, gap: 10, justifyContent: 'space-between' },
  cardTitle: { fontSize: 52, lineHeight: 48 },
  cardSub: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24 },
  examples: { marginTop: 4 },
  more: { fontFamily: fonts.bold, marginTop: 8 },
});
