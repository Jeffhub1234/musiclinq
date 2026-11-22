import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { border, colors } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

import { Button } from './Button';
import { Chip, ChipRow } from './Chip';
import { Input } from './Input';
import { Text } from './Text';

type Target = 'listing' | 'profile' | 'review' | 'message';

const reasons = [
  { key: 'spam', label: 'Spam' },
  { key: 'svindel', label: 'Svindel' },
  { key: 'stoedende', label: 'Stødende' },
  { key: 'falsk', label: 'Falsk' },
  { key: 'andet', label: 'Andet' },
] as const;

const what: Record<Target, string> = {
  listing: 'opslaget',
  profile: 'profilen',
  review: 'anmeldelsen',
  message: 'beskeden',
};

// Lille "Anmeld"-link, der folder en formular ud
export function ReportButton({ targetType, targetId, light, label }: { targetType: Target; targetId: string; light?: boolean; label?: string }) {
  const router = useRouter();
  const { session } = useSession();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (!session) return router.push('/login');
    if (!reason) return setError('Vælg en grund.');
    setBusy(true);
    setError('');
    const { error } = await supabase
      .from('reports')
      .insert({ reporter_id: session.user.id, target_type: targetType, target_id: targetId, reason, details: details.trim() });
    setBusy(false);
    if (error) return setError('Kunne ikke sende. Prøv igen.');
    setDone(true);
  }

  if (done) {
    return (
      <Text variant="small" color={light ? colors.soft : colors.muted}>
        Tak – vi kigger på det.
      </Text>
    );
  }

  if (!open) {
    return (
      <Pressable onPress={() => (session ? setOpen(true) : router.push('/login'))} hitSlop={6}>
        <Text variant="mono" style={[styles.link, { color: light ? colors.soft : colors.muted }]}>
          {label ?? `Rapportér ${what[targetType]}`}
        </Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.box}>
      <Text variant="label">Hvorfor vil du anmelde {what[targetType]}?</Text>
      <ChipRow>
        {reasons.map((r) => (
          <Chip key={r.key} label={r.label} selected={reason === r.key} onPress={() => setReason(r.key)} />
        ))}
      </ChipRow>
      <Input label="Uddyb gerne (valgfrit)" value={details} onChangeText={setDetails} multiline maxLength={1000} />
      {error ? (
        <Text variant="mono" color={colors.danger}>
          → {error}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button title="Send rapport" size="sm" onPress={submit} loading={busy} />
        <Pressable onPress={() => setOpen(false)}>
          <Text variant="mono" style={styles.link}>
            Annullér
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  link: { textDecorationLine: 'underline', fontSize: 12 },
  box: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, padding: 14, gap: 12, maxWidth: 520 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 16 },
});
