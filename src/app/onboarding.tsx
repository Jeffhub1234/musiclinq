import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';

import { AuthCard } from '@/components/AuthCard';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { Text } from '@/components/Text';
import { colors } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { PostalCode } from '@/lib/types';

// Første gang man er logget ind: navn, hvad man laver, og hvor man bor
export default function OnboardingScreen() {
  const router = useRouter();
  const { session, profile, refreshProfile } = useSession();
  const [name, setName] = useState(profile?.name ?? '');
  const [headline, setHeadline] = useState(profile?.headline ?? '');
  const [postal, setPostal] = useState(profile?.postal_code ?? '');
  const [place, setPlace] = useState<PostalCode | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Slå byen op, så snart der står fire cifre
  const lookup = useRef(0);
  function onPostalChange(text: string) {
    setPostal(text);
    const code = text.trim();
    const id = ++lookup.current;
    if (!/^\d{4}$/.test(code)) {
      setPlace(null);
      return;
    }
    supabase
      .from('postal_codes')
      .select('*')
      .eq('code', code)
      .maybeSingle()
      .then(({ data }) => {
        // Ignorér svar på en ældre indtastning
        if (id === lookup.current) setPlace((data as PostalCode | null) ?? null);
      });
  }

  async function submit() {
    if (!session) return;
    if (!name.trim()) return setError('Skriv dit navn.');
    if (postal.trim() && !place) return setError('Vi kender ikke det postnummer.');

    setBusy(true);
    setError('');
    const { error } = await supabase
      .from('profiles')
      .update({
        name: name.trim(),
        headline: headline.trim() || null,
        postal_code: place?.code ?? null,
        city: place?.city ?? null,
        region: place?.region ?? null,
        onboarded: true,
      })
      .eq('id', session.user.id);
    setBusy(false);
    if (error) return setError('Kunne ikke gemme. Prøv igen.');
    await refreshProfile();
    router.replace('/');
  }

  return (
    <AuthCard title="Fortæl lidt om dig" sub="Det her står på din profil. Du kan altid ændre det.">
      <Input label="Navn" value={name} onChangeText={setName} placeholder="Dit navn" />
      <Input
        label="Hvad laver du?"
        value={headline}
        onChangeText={setHeadline}
        placeholder="Fx guitarist, sangunderviser, producer"
        hint="Kort – det står under dit navn."
      />
      <Input
        label="Postnummer"
        value={postal}
        onChangeText={onPostalChange}
        placeholder="Fx 8000"
        keyboardType="number-pad"
        maxLength={4}
        hint={place ? `${place.city} · ${place.region}` : 'Valgfrit. Bruges til at vise, hvor du er.'}
      />
      {error ? (
        <Text variant="mono" color={colors.danger}>
          → {error}
        </Text>
      ) : null}
      <Button title="Gem og kom i gang" onPress={submit} loading={busy} full />
    </AuthCard>
  );
}
