import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import Feather from '@expo/vector-icons/Feather';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { LoginPrompt } from '@/components/LoginPrompt';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { border, colors, fonts, narrowWidth, pagePadding } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export default function MeScreen() {
  const router = useRouter();
  const { session, profile, signOut } = useSession();
  const [portfolioCount, setPortfolioCount] = useState<number | null>(null);
  const userId = session?.user.id;

  // Tæl porteføljen hver gang siden vises (så tallet passer, når man kommer tilbage)
  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let active = true;
      supabase
        .from('portfolio_items')
        .select('id', { count: 'exact', head: true })
        .eq('profile_id', userId)
        .then(({ count }) => {
          if (active) setPortfolioCount(count ?? 0);
        });
      return () => {
        active = false;
      };
    }, [userId]),
  );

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

      {/* De to vigtigste genveje */}
      <View style={styles.quick}>
        <Button title="Mine opslag" size="sm" onPress={() => router.push('/profil/opslag')} style={styles.quickBtn} />
        <Button title="+ Opret nyt opslag" size="sm" variant="yellow" onPress={() => router.push('/profil/opslag/ny')} style={styles.quickBtn} />
      </View>

      {/* Anmeldelser og portefølje – det andre ser først */}
      <View style={styles.stats}>
        <StatBox
          color={colors.yellow}
          value={profile && profile.rating_count > 0 ? `★ ${profile.rating_avg?.toFixed(1).replace('.', ',')}` : '★ –'}
          label={profile?.rating_count === 1 ? '1 anmeldelse' : `${profile?.rating_count ?? 0} anmeldelser`}
          hint={profile?.rating_count ? 'Se dem på din profil' : 'Kommer efter dine første aftaler'}
          onPress={profile?.username ? () => router.push({ pathname: '/p/[username]', params: { username: profile.username! } }) : undefined}
        />
        <StatBox
          color={colors.accent}
          value={portfolioCount === null ? '…' : String(portfolioCount)}
          label="i din portefølje"
          hint={portfolioCount ? 'Tilføj eller ret' : 'Tilføj lydklip, billeder og links'}
          onPress={() => router.push('/profil/portefolje')}
        />
      </View>

      <View style={styles.menu}>
        <MenuRow icon="users" title="Mine aftaler" sub="Aftaler du har lavet med andre – aktive og afsluttede" onPress={() => router.push('/profil/aftaler')} />
        <MenuRow icon="file-text" title="Mine opslag" sub="Opret nye, redigér eller sæt dine opslag på pause" onPress={() => router.push('/profil/opslag')} />
        <MenuRow icon="music" title="Min portefølje" sub="Lydklip, billeder og links, der vises på din profil" onPress={() => router.push('/profil/portefolje')} />
        <MenuRow icon="calendar" title="Mine optagede dage" sub="Markér de dage, du ikke kan tage opgaver" onPress={() => router.push('/profil/kalender')} />
        <MenuRow icon="heart" title="Gemte opslag" sub="Opslag du har gemt med ♡" onPress={() => router.push('/profil/gemte')} />
        <MenuRow icon="alert-circle" title="Rapportér en fejl eller mangel" sub="Fortæl os, hvis noget ikke virker, eller du savner noget" onPress={() => router.push('/feedback')} />
        <MenuRow icon="settings" title="Indstillinger og konto" sub="E-mails, adgangskode og slet profil" onPress={() => router.push('/profil/indstillinger')} />
        {profile?.is_admin ? <MenuRow icon="shield" title="Admin" sub="Rapporter og moderation" onPress={() => router.push('/admin')} /> : null}
      </View>

      <View style={styles.footer}>
        <Text variant="small">{session.user.email}</Text>
        <Button title="Log ud" variant="ghost" size="sm" onPress={signOut} />
      </View>
    </Screen>
  );
}

function StatBox({ color, value, label, hint, onPress }: { color: string; value: string; label: string; hint: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button" style={({ pressed }) => [styles.statBox, pressed && styles.rowPressed]}>
      <View style={[styles.statBand, { backgroundColor: color }]} />
      <View style={styles.statBody}>
        <Text style={styles.statValue}>{value}</Text>
        <Text style={styles.rowTitle}>{label}</Text>
        <Text variant="small">{hint} →</Text>
      </View>
    </Pressable>
  );
}

function MenuRow({ icon, title, sub, onPress }: { icon: React.ComponentProps<typeof Feather>['name']; title: string; sub: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button" style={({ pressed }) => [styles.row, !onPress && styles.rowOff, pressed && styles.rowPressed]}>
      <View style={styles.icon}>
        <Feather name={icon} size={20} color={colors.paper} />
      </View>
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
  content: { maxWidth: narrowWidth + pagePadding * 2, gap: 20 },
  title: {},
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  handle: { color: colors.muted, marginTop: 4 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16, flexWrap: 'wrap' },
  quick: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  quickBtn: { flexGrow: 1 },
  icon: { width: 40, height: 40, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  statBox: { flex: 1, minWidth: 200, borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, flexDirection: 'row' },
  statBand: { width: 10, borderRightWidth: border, borderRightColor: colors.ink },
  statBody: { padding: 14, gap: 2, flex: 1 },
  statValue: { fontFamily: fonts.display, fontSize: 40, lineHeight: 40 },
  menu: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: colors.soft },
  rowOff: { opacity: 0.5 },
  rowPressed: { backgroundColor: colors.paper },
  rowTitle: { fontFamily: fonts.bold },
  arrow: { fontSize: 18, lineHeight: 22 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
});
