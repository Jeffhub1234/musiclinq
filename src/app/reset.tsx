import { useRouter } from 'expo-router';
import { useState } from 'react';

import { AuthCard, AuthLink } from '@/components/AuthCard';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { Text } from '@/components/Text';
import { colors } from '@/constants/theme';
import { authErrorMessage, useSession } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

// Man lander her fra linket i "glemt adgangskode"-mailen (linket logger én ind midlertidigt)
export default function ResetScreen() {
  const router = useRouter();
  const { session, loading } = useSession();
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (pw.length < 6) return setError('Mindst 6 tegn.');
    setBusy(true);
    setError('');
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setError(authErrorMessage(error));
    router.replace('/');
  }

  if (!loading && !session) {
    return (
      <AuthCard title="Linket er udløbet" sub="Bed om et nyt link til at vælge en ny adgangskode.">
        <AuthLink href="/forgot">Send nyt link</AuthLink>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Vælg ny adgangskode">
      <Input label="Ny adgangskode" value={pw} onChangeText={setPw} secureTextEntry autoComplete="new-password" placeholder="Mindst 6 tegn" onSubmitEditing={submit} />
      {error ? (
        <Text variant="mono" color={colors.danger}>
          → {error}
        </Text>
      ) : null}
      <Button title="Gem adgangskode" onPress={submit} loading={busy} full />
    </AuthCard>
  );
}
