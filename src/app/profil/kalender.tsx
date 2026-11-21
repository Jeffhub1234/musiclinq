import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Calendar } from '@/components/Calendar';
import { PageHead } from '@/components/PageHead';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { colors, narrowWidth, pagePadding } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { todayIso } from '@/lib/dates';
import { supabase } from '@/lib/supabase';

export default function CalendarScreen() {
  const { session } = useSession();
  const userId = session?.user.id;
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [error, setError] = useState('');

  useEffect(() => {
    if (!userId) return;
    let active = true;
    supabase
      .from('availability_blocks')
      .select('date')
      .eq('profile_id', userId)
      .gte('date', todayIso())
      .then(({ data }) => {
        if (active) setBlocked(new Set(((data as { date: string }[]) ?? []).map((b) => b.date)));
      });
    return () => {
      active = false;
    };
  }, [userId]);

  if (!userId) return null;

  async function toggle(iso: string) {
    const wasBlocked = blocked.has(iso);
    // Opdater med det samme, og rul tilbage hvis databasen siger nej
    setBlocked((cur) => {
      const next = new Set(cur);
      if (wasBlocked) next.delete(iso);
      else next.add(iso);
      return next;
    });
    setError('');
    const { error } = wasBlocked
      ? await supabase.from('availability_blocks').delete().eq('profile_id', userId!).eq('date', iso)
      : await supabase.from('availability_blocks').insert({ profile_id: userId!, date: iso });
    if (error) {
      setError('Kunne ikke gemme. Prøv igen.');
      setBlocked((cur) => {
        const next = new Set(cur);
        if (wasBlocked) next.add(iso);
        else next.delete(iso);
        return next;
      });
    }
  }

  return (
    <Screen contentStyle={styles.content}>
      <PageHead title="Mine optagede dage" />
      <Text variant="small">
        Tryk på de dage, du er optaget. Alle andre dage står som ledige. Kalenderen vises på din profil, så snart du har markeret mindst én dag.
      </Text>
      {error ? (
        <Text variant="mono" color={colors.danger}>
          → {error}
        </Text>
      ) : null}
      <View>
        <Calendar blocked={blocked} onToggle={toggle} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { maxWidth: narrowWidth + pagePadding * 2, gap: 16 },
});
