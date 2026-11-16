import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { LoginPrompt } from '@/components/LoginPrompt';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { colors, fonts } from '@/constants/theme';
import { useSession } from '@/lib/auth';

export default function MeScreen() {
  const { session, profile, signOut } = useSession();

  if (!session) {
    return (
      <Screen>
        <Text variant="h1" style={styles.title}>
          Din profil
        </Text>
        <LoginPrompt title="Velkommen til Musiclinq" text="Opret en profil for at lave opslag, skrive til folk og gemme dem, du vil huske." />
      </Screen>
    );
  }

  const name = profile?.name || session.user.email || '';
  const where = [profile?.headline, profile?.city].filter(Boolean).join(' · ');

  return (
    <Screen>
      <Text variant="h1" style={styles.title}>
        Mig
      </Text>
      <Card style={styles.card}>
        <View style={styles.head}>
          <View style={styles.avatar}>
            <Text style={styles.initials}>{initials(name)}</Text>
          </View>
          <View style={styles.flex}>
            <Text variant="h3">{name}</Text>
            {where ? <Text variant="small">{where}</Text> : null}
          </View>
        </View>
        <Text variant="small" style={styles.email}>
          {session.user.email}
        </Text>
      </Card>

      <View style={styles.actions}>
        <Button title="Redigér profil" variant="ghost" disabled />
        <Button title="Log ud" variant="ghost" onPress={signOut} />
      </View>
      <Text variant="small" style={styles.note}>
        Redigering af profil, portefølje og egne opslag kommer i næste etape.
      </Text>
    </Screen>
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  title: { marginBottom: 16 },
  card: { maxWidth: 520 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 56,
    height: 56,
    backgroundColor: colors.green,
    borderWidth: 2,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { fontFamily: fonts.condensed, fontSize: 22, color: colors.paper },
  email: { marginTop: 12 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 20, flexWrap: 'wrap' },
  note: { marginTop: 12 },
});
