import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { LoginPrompt } from '@/components/LoginPrompt';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { border, colors, fonts } from '@/constants/theme';
import { useSession } from '@/lib/auth';

export default function MeScreen() {
  const router = useRouter();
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
    <Screen contentStyle={styles.content}>
      <Text variant="h1" style={styles.title}>
        Min profil
      </Text>

      <Card>
        <View style={styles.head}>
          <Avatar name={name} url={profile?.avatar_url} size={64} />
          <View style={styles.flex}>
            <Text variant="h3">{name}</Text>
            {where ? <Text variant="small">{where}</Text> : null}
            {profile?.username ? <Text variant="mono" style={styles.handle}>musiclinq.me/p/{profile.username}</Text> : null}
          </View>
        </View>
        <View style={styles.actions}>
          {profile?.username ? (
            <Button title="Se min offentlige profil" size="sm" onPress={() => router.push({ pathname: '/p/[username]', params: { username: profile.username! } })} />
          ) : null}
          <Button title="Redigér profil" variant="ghost" size="sm" onPress={() => router.push('/profil/rediger')} />
        </View>
      </Card>

      <View style={styles.menu}>
        <MenuRow title="Mine aftaler" sub="Aftaler du har lavet med andre – aktive og afsluttede" onPress={() => router.push('/profil/aftaler')} />
        <MenuRow title="Mine opslag" sub="Opret nye, redigér eller sæt dine opslag på pause" onPress={() => router.push('/profil/opslag')} />
        <MenuRow title="Min portefølje" sub="Lydklip, billeder og links, der vises på din profil" onPress={() => router.push('/profil/portefolje')} />
        <MenuRow title="Mine optagede dage" sub="Markér de dage, du ikke kan tage opgaver" onPress={() => router.push('/profil/kalender')} />
        <MenuRow title="Gemte opslag" sub="Opslag du har gemt med ♡" onPress={() => router.push('/profil/gemte')} />
        <MenuRow title="Indstillinger og konto" sub="E-mails, adgangskode og slet profil" onPress={() => router.push('/profil/indstillinger')} />
        {profile?.is_admin ? <MenuRow title="Admin" sub="Rapporter og moderation" onPress={() => router.push('/admin')} /> : null}
      </View>

      <View style={styles.footer}>
        <Text variant="small">{session.user.email}</Text>
        <Button title="Log ud" variant="ghost" size="sm" onPress={signOut} />
      </View>
    </Screen>
  );
}

function MenuRow({ title, sub, onPress }: { title: string; sub: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button" style={({ pressed }) => [styles.row, !onPress && styles.rowOff, pressed && styles.rowPressed]}>
      <View style={styles.flex}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text variant="small">{sub}</Text>
      </View>
      {onPress ? <Text style={styles.arrow}>→</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { maxWidth: 640, gap: 20 },
  title: {},
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  handle: { color: colors.muted, marginTop: 4 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16, flexWrap: 'wrap' },
  menu: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: colors.soft },
  rowOff: { opacity: 0.5 },
  rowPressed: { backgroundColor: colors.paper },
  rowTitle: { fontFamily: fonts.bold },
  arrow: { fontSize: 18, lineHeight: 22 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
});
