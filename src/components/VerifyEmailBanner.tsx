import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { requestEmailVerification } from '@/lib/news';

import { Button } from './Button';
import { Text } from './Text';

// Lukket i denne browser (forsiden og Beskeder) – kommer igen næste gang appen åbnes
let dismissed = false;

// "Bekræft din e-mail" – vises, indtil e-mailen er bekræftet (migration 0036).
// closable: lille linje med kryds (forsiden, Beskeder). Ellers en fast boks (Min profil, Indstillinger, efter oprettelse).
export function VerifyEmailBanner({ closable }: { closable?: boolean }) {
  const { session, profile } = useSession();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [closed, setClosed] = useState(dismissed);
  // Kun når feltet findes (migration kørt) og ikke er sat
  if (!session || !profile || !('email_verified_at' in profile) || profile.email_verified_at || (closable && closed)) return null;

  async function send() {
    setBusy(true);
    const err = await requestEmailVerification();
    setBusy(false);
    setNote(err ?? 'Mailen er sendt ✓ Tryk på linket i den (tjek også spam).');
  }

  return (
    <View style={[styles.box, closable && styles.slim]}>
      <Text style={styles.title}>Bekræft din e-mail</Text>
      {note ? (
        <Text variant="small" color={colors.ink} style={styles.note}>
          {note}
        </Text>
      ) : (
        <Button title="Send bekræftelsesmail" size="sm" onPress={send} loading={busy} />
      )}
      {closable ? (
        <Pressable
          onPress={() => {
            dismissed = true;
            setClosed(true);
          }}
          hitSlop={10}
          accessibilityLabel="Luk"
          style={styles.close}>
          <Text style={styles.closeText}>×</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, borderWidth: border, borderColor: colors.ink, backgroundColor: colors.yellow, padding: 12 },
  slim: { paddingVertical: 8 },
  title: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  note: { flex: 1, minWidth: 180 },
  close: { marginLeft: 'auto', paddingHorizontal: 6 },
  closeText: { fontSize: 22, lineHeight: 24, color: colors.ink },
});
