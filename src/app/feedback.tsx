import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { PageHead } from '@/components/PageHead';
import { Screen } from '@/components/Screen';
import { SegmentedTabs } from '@/components/SegmentedTabs';
import { Text } from '@/components/Text';
import { border, colors, narrowWidth, pagePadding } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

type Kind = 'fejl' | 'mangel' | 'ide';

const hints: Record<Kind, { label: string; placeholder: string }> = {
  fejl: { label: 'Hvad skete der?', placeholder: 'Fx “Jeg trykkede på Send aftaleforslag, men intet skete. Jeg var på telefonen.”' },
  mangel: { label: 'Hvad mangler du?', placeholder: 'Fx “Jeg kan ikke se, hvor langt væk et opslag er fra mig.”' },
  ide: { label: 'Hvad er din idé?', placeholder: 'Fx “Det ville være fedt at kunne dele et opslag på Instagram.”' },
};

// Brugerne kan rapportere fejl, mangler og idéer – også uden login
export default function FeedbackScreen() {
  const router = useRouter();
  const { session } = useSession();
  const { fra } = useLocalSearchParams<{ fra?: string }>();
  const [kind, setKind] = useState<Kind>('fejl');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  async function submit() {
    if (message.trim().length < 5) return setError('Skriv lidt mere, så vi kan forstå det.');
    if (!session && email.trim() && !email.includes('@')) return setError('Tjek din e-mail.');
    setBusy(true);
    setError('');
    const { error: err } = await supabase.from('feedback').insert({
      kind,
      message: message.trim(),
      page: typeof fra === 'string' ? fra.slice(0, 200) : null,
      platform: Platform.OS === 'web' ? 'web' : `app (${Platform.OS})`,
      contact_email: !session && email.trim() ? email.trim() : null,
    });
    setBusy(false);
    if (err) return setError(err.message?.includes('mange rapporter') ? err.message : 'Det lykkedes ikke at sende. Prøv igen.');
    setSent(true);
  }

  if (sent) {
    return (
      <Screen contentStyle={styles.content}>
        <PageHead title="Tak!" back="/" backLabel="Forside" />
        <View style={styles.thanks}>
          <Text variant="h3">Vi har fået din besked</Text>
          <Text>Tak fordi du hjælper med at gøre Musiclinq bedre. Vi læser alt, der bliver sendt.</Text>
          <View style={styles.actions}>
            <Button title="Tilbage" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
            <Button
              title="Send en til"
              variant="ghost"
              onPress={() => {
                setMessage('');
                setSent(false);
              }}
            />
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen contentStyle={styles.content}>
      <PageHead title="Rapportér en fejl" back="/" backLabel="Tilbage" />
      <Text>Er der noget, der ikke virker, eller mangler du noget? Fortæl os det – Musiclinq er ny, og din besked hjælper.</Text>

      <SegmentedTabs
        segments={[
          { key: 'fejl', label: 'Noget virker ikke' },
          { key: 'mangel', label: 'Noget mangler' },
          { key: 'ide', label: 'Jeg har en idé' },
        ]}
        value={kind}
        onChange={setKind}
        wrap
      />

      <Input label={hints[kind].label} value={message} onChangeText={setMessage} multiline maxLength={2000} placeholder={hints[kind].placeholder} />
      {kind === 'fejl' ? <Text variant="small">Skriv gerne, hvad du trykkede på, og om du var på telefonen eller computeren.</Text> : null}

      {!session ? (
        <Input
          label="Din e-mail (valgfri)"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="Hvis du vil have svar"
        />
      ) : (
        <Text variant="small">Vi kan se, at beskeden er fra dig, og svarer på din mail, hvis det er relevant.</Text>
      )}

      {error ? (
        <Text variant="mono" color={colors.danger}>
          → {error}
        </Text>
      ) : null}
      <Button title="Send" onPress={submit} loading={busy} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { maxWidth: narrowWidth + pagePadding * 2, gap: 16 },
  thanks: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, padding: 18, gap: 10 },
  actions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', marginTop: 6 },
});
