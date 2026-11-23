import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip, ChipRow } from '@/components/Chip';
import { Input } from '@/components/Input';
import { PageHead } from '@/components/PageHead';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { VerifyEmailBanner } from '@/components/VerifyEmailBanner';
import { border, colors, narrowWidth, pagePadding } from '@/constants/theme';
import { authErrorMessage, useSession } from '@/lib/auth';
import { confirmAsync } from '@/lib/confirm';
import { supabase } from '@/lib/supabase';

export default function SettingsScreen() {
  const router = useRouter();
  const { session, profile, refreshProfile, signOut } = useSession();

  const [emails, setEmails] = useState(profile?.email_notifications ?? true);
  const [reminders, setReminders] = useState(profile?.reminder_emails ?? true);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pwBusy, setPwBusy] = useState(false);

  const [confirm, setConfirm] = useState('');
  const [delBusy, setDelBusy] = useState(false);
  const [delError, setDelError] = useState('');
  const [showDelete, setShowDelete] = useState(false);

  if (!session) return null;

  async function toggleEmails(value: boolean) {
    setEmails(value);
    const { error } = await supabase.from('profiles').update({ email_notifications: value }).eq('id', session!.user.id);
    if (error) setEmails(!value);
    else refreshProfile();
  }

  async function toggleReminders(value: boolean) {
    setReminders(value);
    const { error } = await supabase.from('profiles').update({ reminder_emails: value }).eq('id', session!.user.id);
    if (error) setReminders(!value);
    else refreshProfile();
  }

  async function changePassword() {
    if (pw.length < 8) return setPwMsg({ ok: false, text: 'Mindst 8 tegn.' });
    if (pw !== pw2) return setPwMsg({ ok: false, text: 'De to adgangskoder er ikke ens.' });
    setPwBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setPwBusy(false);
    if (error) return setPwMsg({ ok: false, text: authErrorMessage(error) });
    setPw('');
    setPw2('');
    setPwMsg({ ok: true, text: 'Adgangskoden er skiftet ✓' });
  }

  async function deleteAccount() {
    if (confirm.trim().toUpperCase() !== 'SLET') return setDelError('Skriv SLET for at bekræfte.');
    if (!(await confirmAsync('Slet din profil?', 'Din profil, dine opslag, din portefølje og dine billeder slettes for altid.'))) return;
    setDelBusy(true);
    setDelError('');
    const uid = session!.user.id;
    try {
      // Filer i Storage skal slettes via Storage-API'et, før selve brugeren slettes
      for (const bucket of ['avatars', 'portfolio', 'listing-media'] as const) {
        const { data } = await supabase.storage.from(bucket).list(uid, { limit: 1000 });
        const paths = (data ?? []).map((f) => `${uid}/${f.name}`);
        if (paths.length) await supabase.storage.from(bucket).remove(paths);
      }
      const { error } = await supabase.rpc('delete_my_account');
      if (error) throw error;
      await signOut();
      router.replace('/');
    } catch {
      setDelError('Profilen kunne ikke slettes. Prøv igen, eller skriv til support@musiclinq.me.');
      setDelBusy(false);
    }
  }

  return (
    <Screen contentStyle={styles.content}>
      <PageHead title="Indstillinger og konto" />

      <Section title="E-mails">
        <VerifyEmailBanner />
        <Text variant="small">Få en mail, når du får et tilbud eller en opdatering på en aftale. Beskeder samles i én mail om dagen kl. 17, hvis du har ulæste.</Text>
        <ChipRow>
          <Chip label="Til" selected={emails} onPress={() => toggleEmails(true)} />
          <Chip label="Fra" selected={!emails} onPress={() => toggleEmails(false)} />
        </ChipRow>
      </Section>

      <Section title="Påmindelser">
        <Text variant="small">Få en mail dagen før en aftale – med tidspunkt og hvem du skal mødes med.</Text>
        <ChipRow>
          <Chip label="Til" selected={reminders} onPress={() => toggleReminders(true)} />
          <Chip label="Fra" selected={!reminders} onPress={() => toggleReminders(false)} />
        </ChipRow>
      </Section>

      <Section title="Skift adgangskode">
        <Input label="Ny adgangskode" value={pw} onChangeText={setPw} password autoComplete="new-password" placeholder="Mindst 8 tegn" />
        <Input label="Gentag" value={pw2} onChangeText={setPw2} password autoComplete="new-password" />
        {pwMsg ? (
          <Text variant="mono" color={pwMsg.ok ? colors.green : colors.danger}>
            → {pwMsg.text}
          </Text>
        ) : null}
        <Button title="Skift adgangskode" size="sm" variant="ghost" onPress={changePassword} loading={pwBusy} />
      </Section>

      <Section title="Konto">
        <Text variant="small">Logget ind som {session.user.email}</Text>
        <Button title="Log ud" size="sm" variant="ghost" onPress={signOut} />
      </Section>

      <Section title="Slet profil">
        <Text variant="small">
          Sletter din profil, dine opslag, din portefølje, dine anmeldelser og dit login med det samme. Det kan ikke fortrydes. I andres samtaler står
          dine beskeder som fra “Slettet bruger”.
        </Text>
        {showDelete ? (
          <>
            <Input label="Skriv SLET for at bekræfte" value={confirm} onChangeText={setConfirm} autoCapitalize="characters" />
            {delError ? (
              <Text variant="mono" color={colors.danger}>
                → {delError}
              </Text>
            ) : null}
            <Button title="Slet min profil" size="sm" onPress={deleteAccount} loading={delBusy} style={styles.danger} />
          </>
        ) : (
          <Button title="Slet profil…" size="sm" variant="ghost" onPress={() => setShowDelete(true)} />
        )}
      </Section>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="h3">{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { maxWidth: narrowWidth + pagePadding * 2, gap: 28 },
  section: { gap: 12, borderBottomWidth: 1, borderBottomColor: colors.soft, paddingBottom: 24 },
  danger: { backgroundColor: colors.danger, borderColor: colors.danger, borderWidth: border },
});
