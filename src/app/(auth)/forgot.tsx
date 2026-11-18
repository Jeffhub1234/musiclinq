import { useState } from 'react';
import { Platform } from 'react-native';

import { AuthCard, AuthLink } from '@/components/AuthCard';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { Text } from '@/components/Text';
import { colors } from '@/constants/theme';
import { authErrorMessage } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export default function ForgotScreen() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit() {
    if (!email.trim()) return setError('Skriv din e-mail.');
    setBusy(true);
    setError('');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      // På web lander man tilbage i appen; på telefonen via app-linket
      redirectTo: Platform.OS === 'web' && typeof window !== 'undefined' ? `${window.location.origin}/reset` : 'musiclinq://reset',
    });
    setBusy(false);
    if (error) return setError(authErrorMessage(error));
    setSent(true);
  }

  if (sent) {
    return (
      <AuthCard title="Tjek din mail" sub={`Hvis ${email.trim()} findes hos os, har vi sendt et link til at vælge en ny adgangskode.`}>
        <AuthLink href="/login">Tilbage til login</AuthLink>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Glemt adgangskode" sub="Skriv din e-mail, så sender vi et link til at vælge en ny.">
      <Input
        label="E-mail"
        value={email}
        onChangeText={setEmail}
        placeholder="dig@mail.dk"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        onSubmitEditing={submit}
      />
      {error ? (
        <Text variant="mono" color={colors.danger}>
          → {error}
        </Text>
      ) : null}
      <Button title="Send link til ny adgangskode" onPress={submit} loading={busy} full />
      <AuthLink href="/login">Tilbage til login</AuthLink>
    </AuthCard>
  );
}
