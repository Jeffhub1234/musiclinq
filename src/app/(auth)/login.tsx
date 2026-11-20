import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AuthCard, AuthLink } from '@/components/AuthCard';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { Text } from '@/components/Text';
import { colors } from '@/constants/theme';
import { authErrorMessage, resendConfirmation } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [resendNote, setResendNote] = useState('');

  async function submit() {
    if (!email.trim() || !password) {
      setError('Skriv både e-mail og adgangskode.');
      return;
    }
    setBusy(true);
    setError('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) {
      setError(authErrorMessage(error));
      setUnconfirmed(error.message.toLowerCase().includes('email not confirmed'));
      setResendNote('');
      return;
    }
    router.replace('/');
  }

  return (
    <AuthCard title="Log ind" sub="Velkommen tilbage.">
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
        placeholder="••••••••"
        password
        autoComplete="current-password"
        textContentType="password"
        onSubmitEditing={submit}
      />
      {error ? (
        <Text variant="mono" color={colors.danger}>
          → {error}
        </Text>
      ) : null}
      {unconfirmed ? (
        <View style={styles.resend}>
          <Pressable
            onPress={async () => {
              setResendNote('Sender …');
              const err = await resendConfirmation(email);
              setResendNote(err || 'Sendt igen ✓ – tjek din indbakke og spam.');
            }}>
            <Text variant="mono" style={styles.link}>
              Send bekræftelsesmailen igen
            </Text>
          </Pressable>
          {resendNote ? <Text variant="small">{resendNote}</Text> : null}
        </View>
      ) : null}
      <Button title="Log ind" onPress={submit} loading={busy} full />
      <View style={styles.links}>
        <AuthLink href="/forgot">Glemt adgangskode?</AuthLink>
        <AuthLink href="/signup">Opret profil</AuthLink>
      </View>
    </AuthCard>
  );
}

const styles = StyleSheet.create({
  links: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 },
  resend: { gap: 6 },
  link: { textDecorationLine: 'underline' },
});
