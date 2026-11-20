import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AuthCard, AuthLink } from '@/components/AuthCard';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { Text } from '@/components/Text';
import { PRIVACY_VERSION } from '@/constants/privacy';
import { border, colors, fonts } from '@/constants/theme';
import { authErrorMessage, emailRedirect, resendConfirmation } from '@/lib/auth';
import { logEvent } from '@/lib/events';
import { supabase } from '@/lib/supabase';

export default function SignupScreen() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [checkMail, setCheckMail] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [exists, setExists] = useState(false);
  const [resendNote, setResendNote] = useState('');

  async function submit() {
    if (!name.trim()) return setError('Skriv dit navn.');
    if (!email.trim()) return setError('Skriv din e-mail.');
    if (password.length < 8) return setError('Adgangskoden skal være mindst 8 tegn.');
    if (password !== password2) return setError('De to adgangskoder er ikke ens.');
    if (!accepted) return setError('Sæt flueben ved privatlivspolitikken for at oprette en profil.');

    setBusy(true);
    setError('');
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      // Hvornår og hvilken version af privatlivspolitikken der er accepteret, gemmes på brugeren
      options: {
        data: { name: name.trim(), privacy_version: PRIVACY_VERSION, privacy_accepted_at: new Date().toISOString() },
        // Linket i mailen fører tilbage hertil (også localhost under test)
        emailRedirectTo: emailRedirect(),
      },
    });
    setBusy(false);
    if (error) return setError(authErrorMessage(error));
    // Findes e-mailen allerede, svarer Supabase som om det lykkedes – men uden identiteter og uden mail
    if (data.user && data.user.identities?.length === 0) {
      setExists(true);
      return;
    }
    logEvent('signup');

    // Uden session skal e-mailen bekræftes først
    if (!data.session) {
      setCheckMail(true);
      return;
    }
    router.replace('/onboarding');
  }

  async function resend() {
    setResendNote('Sender …');
    const err = await resendConfirmation(email);
    setResendNote(err || 'Sendt igen ✓ – tjek din indbakke og spam.');
  }

  if (exists) {
    return (
      <AuthCard title="Du har allerede en profil" sub={`Der findes allerede en profil med ${email.trim()}. Log ind, eller nulstil adgangskoden, hvis du har glemt den.`}>
        <Button title="Log ind" onPress={() => router.replace('/login')} full />
        <View style={styles.links}>
          <AuthLink href="/forgot">Glemt adgangskode?</AuthLink>
          <Pressable onPress={() => setExists(false)}>
            <Text variant="mono" style={styles.link}>
              Brug en anden e-mail
            </Text>
          </Pressable>
        </View>
      </AuthCard>
    );
  }

  if (checkMail) {
    return (
      <AuthCard title="Tjek din mail" sub={`Vi har sendt et link til ${email.trim()}. Klik på det for at bekræfte din e-mail – så er du logget ind.`}>
        <Text variant="small">Kan du ikke finde mailen? Den kan tage et par minutter. Tjek også spam og reklamer.</Text>
        <Button title="Send mailen igen" variant="ghost" onPress={resend} full />
        {resendNote ? <Text variant="mono">{resendNote}</Text> : null}
        <Button title="Gå til log ind" onPress={() => router.replace('/login')} full />
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Opret profil" sub="Det tager et øjeblik. Du vælger ikke side – du kan både tilbyde og søge.">
      <Input label="Navn" value={name} onChangeText={setName} placeholder="Dit navn" autoComplete="name" textContentType="name" />
      <Input
        label="E-mail"
        value={email}
        onChangeText={setEmail}
        placeholder="dig@mail.dk"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <Input
        label="Adgangskode"
        value={password}
        onChangeText={setPassword}
        placeholder="Mindst 8 tegn"
        password
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <Input
        label="Gentag adgangskode"
        value={password2}
        onChangeText={setPassword2}
        placeholder="Skriv den igen"
        password
        autoComplete="new-password"
        textContentType="newPassword"
        onSubmitEditing={submit}
        error={password2 && password !== password2 ? 'Adgangskoderne er ikke ens.' : undefined}
      />
      <Pressable onPress={() => setAccepted((v) => !v)} style={styles.check} accessibilityRole="checkbox" accessibilityState={{ checked: accepted }}>
        <View style={[styles.box, accepted && styles.boxOn]}>{accepted ? <Text style={styles.boxMark}>✓</Text> : null}</View>
        <Text variant="small" style={styles.flex}>
          Jeg har læst{' '}
          <Text variant="small" style={styles.link} onPress={() => router.push('/privatliv')}>
            privatlivspolitikken
          </Text>{' '}
          og accepterer, at Musiclinq gemmer mine oplysninger, så længe jeg har en profil. Jeg er mindst 13 år.
        </Text>
      </Pressable>
      {error ? (
        <Text variant="mono" color={colors.danger}>
          → {error}
        </Text>
      ) : null}
      <Button title="Opret profil" onPress={submit} loading={busy} full />
      <View style={styles.links}>
        <AuthLink href="/login">Har du allerede en profil? Log ind</AuthLink>
      </View>
    </AuthCard>
  );
}

const styles = StyleSheet.create({
  link: { textDecorationLine: 'underline' },
  flex: { flex: 1 },
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  box: { width: 22, height: 22, borderWidth: border, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  boxOn: { backgroundColor: colors.ink },
  boxMark: { color: colors.paper, fontFamily: fonts.bold, fontSize: 13, lineHeight: 15 },
  links: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 },
});
