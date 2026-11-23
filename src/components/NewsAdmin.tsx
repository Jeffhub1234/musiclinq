import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { fetchNews, newsDate, type News } from '@/lib/news';
import { supabase } from '@/lib/supabase';

import { Button } from './Button';
import { Input } from './Input';
import { Text } from './Text';

// Admin: skriv og slet nyheder
export function NewsAdmin() {
  const { session } = useSession();
  const [news, setNews] = useState<News[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    fetchNews().then(setNews);
  }, []);
  useEffect(load, [load]);

  async function publish() {
    if (title.trim().length < 3) return setError('Skriv en overskrift.');
    setBusy(true);
    setError('');
    const { error: err } = await supabase.from('news').insert({ title: title.trim(), body: body.trim(), created_by: session?.user.id });
    setBusy(false);
    if (err) return setError('Kunne ikke gemme. Er migration 0036 kørt?');
    setTitle('');
    setBody('');
    load();
  }

  async function remove(id: string) {
    await supabase.from('news').delete().eq('id', id);
    load();
  }

  return (
    <View style={styles.wrap}>
      <Text variant="small">Nyheder vises på forsiden (den nyeste) og på siden “Nyheder”.</Text>
      <Input label="Overskrift" value={title} onChangeText={setTitle} maxLength={120} placeholder="Fx “Nu kan du linke til SoundCloud”" />
      <Input label="Tekst (valgfri)" value={body} onChangeText={setBody} multiline maxLength={4000} placeholder="Hvad er nyt, og hvad betyder det for brugerne?" />
      {error ? (
        <Text variant="mono" color={colors.danger}>
          → {error}
        </Text>
      ) : null}
      <View style={styles.row}>
        <Button title="Udgiv nyhed" size="sm" onPress={publish} loading={busy} />
      </View>

      {news.map((n) => (
        <View key={n.id} style={styles.item}>
          <Text variant="label">{newsDate(n.created_at)}</Text>
          <Text style={styles.title}>{n.title}</Text>
          {n.body ? <Text variant="small">{n.body}</Text> : null}
          <Pressable onPress={() => remove(n.id)}>
            <Text variant="mono" style={styles.delete}>
              Slet
            </Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  row: { flexDirection: 'row' },
  item: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, padding: 12, gap: 4 },
  title: { fontFamily: fonts.bold, fontSize: 16 },
  delete: { textDecorationLine: 'underline', color: colors.danger },
});
