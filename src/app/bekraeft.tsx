import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { colors, narrowWidth, pagePadding } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { verifyEmail } from '@/lib/news';

// Linket fra bekræftelsesmailen lander her
export default function ConfirmEmailScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const router = useRouter();
  const { session, refreshProfile } = useSession();
  const [state, setState] = useState<'busy' | 'ok' | 'fail'>('busy');

  useEffect(() => {
    let active = true;
    (token ? verifyEmail(token) : Promise.resolve(false)).then(async (ok) => {
      if (!active) return;
      setState(ok ? 'ok' : 'fail');
      if (ok && session) await refreshProfile();
    });
    return () => {
      active = false;
    };
  }, [token, session, refreshProfile]);

  return (
    <Screen contentStyle={styles.content}>
      {state === 'busy' ? <ActivityIndicator color={colors.ink} /> : null}
      {state === 'ok' ? (
        <>
          <Text variant="h1">E-mail bekræftet ✓</Text>
          <Text>Tak! Nu får du mails om beskeder og aftaler, og din profil viser, at din e-mail er bekræftet.</Text>
          <Button title={session ? 'Gå til min profil' : 'Log ind'} onPress={() => router.replace(session ? '/mig' : '/login')} />
        </>
      ) : null}
      {state === 'fail' ? (
        <>
          <Text variant="h1">Linket virker ikke</Text>
          <Text>Linket er udløbet eller allerede brugt. Log ind, og tryk “Bekræft din e-mail” på Min profil for at få en ny mail.</Text>
          <Button title={session ? 'Gå til min profil' : 'Log ind'} onPress={() => router.replace(session ? '/mig' : '/login')} />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { maxWidth: narrowWidth + pagePadding * 2, gap: 16, paddingTop: 40 },
});
