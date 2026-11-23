import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { requestEmailVerification } from '@/lib/news';

import { Button } from './Button';
import { Text } from './Text';

// Bekræft e-mail, når det passer dig – vises, indtil den er bekræftet (migration 0036)
export function VerifyEmailBanner() {
  const { session, profile } = useSession();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  // Kun når feltet findes (migration kørt) og ikke er sat
  if (!session || !profile || !('email_verified_at' in profile) || profile.email_verified_at) return null;

  async function send() {
    setBusy(true);
    const err = await requestEmailVerification();
    setBusy(false);
    setNote(err ?? `Sendt til ${session?.user.email} ✓ Tryk på linket i mailen (tjek også spam).`);
  }

  return (
    <View style={styles.box}>
      <Text style={styles.title}>Bekræft din e-mail</Text>
      <Text variant="small" color={colors.ink}>
        Så får du mails, når nogen skriver eller laver en aftale med dig – og et flueben på din profil, så andre kan se, at du er ægte.
      </Text>
      {note ? (
        <Text variant="small" color={colors.ink}>
          {note}
        </Text>
      ) : (
        <View style={styles.row}>
          <Button title="Send bekræftelsesmail" size="sm" onPress={send} loading={busy} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.yellow, padding: 14, gap: 8 },
  title: { fontFamily: fonts.bold, fontSize: 16 },
  row: { flexDirection: 'row' },
});
