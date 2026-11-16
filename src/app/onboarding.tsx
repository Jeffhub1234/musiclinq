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
import { suggestUsername, usernameAvailable, usernameProblem } from '@/lib/username';

// Første gang man er logget ind: navn, brugernavn, hvad man laver, og hvor man bor
export default function OnboardingScreen() {
  const router = useRouter();
  const { session, profile, refreshProfile } = useSession();
  const [name, setName] = useState(profile?.name ?? '');
  const [username, setUsername] = useState(profile?.username ?? suggestUsername(profile?.name ?? ''));
  const [usernameNote, setUsernameNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [usernameTouched, setUsernameTouched] = useState(!!profile?.username);
  const [headline, setHeadline] = useState(profile?.headline ?? '');
  const [postal, setPostal] = useState(profile?.postal_code ?? '');
  const [place, setPlace] = useState<PostalCode | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const lookup = useRef(0);
  const usernameCheck = useRef(0);

  function checkUsername(u: string) {
    const id = ++usernameCheck.current;
    const problem = usernameProblem(u);
    if (problem) {
      setUsernameNote({ ok: false, text: problem });
      return;
    }
    setUsernameNote(null);
    usernameAvailable(u, session?.user.id).then((free) => {
      if (id === usernameCheck.current) setUsernameNote(free ? { ok: true, text: 'Ledigt ✓' } : { ok: false, text: 'Det brugernavn er optaget.' });
    });
  }

  function onNameChange(text: string) {
    setName(text);
    // Foreslå brugernavn ud fra navnet, indtil man selv har rettet det
    if (!usernameTouched) {
      const u = suggestUsername(text);
      setUsername(u);
      if (u.length >= 3) checkUsername(u);
      else setUsernameNote(null);
    }
  }

  function onUsernameChange(text: string) {
    setUsernameTouched(true);
    const u = text.toLowerCase().replace(/[^a-z0-9_]/g, '');
    setUsername(u);
    checkUsername(u);
  }

  // Slå byen op, så snart der står fire cifre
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
    const problem = usernameProblem(username);
    if (problem) return setError(`Brugernavn: ${problem}`);
    if (!(await usernameAvailable(username, session.user.id))) return setError('Det brugernavn er optaget.');
    if (postal.trim() && !place) return setError('Vi kender ikke det postnummer.');

    setBusy(true);
    setError('');
    const { error } = await supabase
      .from('profiles')
      .update({
        name: name.trim(),
        username,
        headline: headline.trim() || null,
        postal_code: place?.code ?? null,
        city: place?.city ?? null,
        region: place?.region ?? null,
        onboarded: true,
      })
      .eq('id', session.user.id);
    setBusy(false);
    if (error) return setError(error.code === '23505' ? 'Det brugernavn er optaget.' : 'Kunne ikke gemme. Prøv igen.');
    await refreshProfile();
    router.replace('/');
  }

  return (
    <AuthCard title="Fortæl lidt om dig" sub="Det her står på din profil. Du kan altid ændre det.">
      <Input label="Navn" value={name} onChangeText={onNameChange} placeholder="Dit navn" />
      <Input
        label="Brugernavn"
        value={username}
        onChangeText={onUsernameChange}
        placeholder="fx majalindholm"
        autoCapitalize="none"
        autoCorrect={false}
        hint={usernameNote?.ok ? usernameNote.text : `Din profil får adressen musiclinq.me/p/${username || '…'}`}
        error={usernameNote && !usernameNote.ok ? usernameNote.text : undefined}
      />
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
