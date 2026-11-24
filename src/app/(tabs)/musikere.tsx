import Feather from '@expo/vector-icons/Feather';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Input } from '@/components/Input';
import { PageHead } from '@/components/PageHead';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { border, colors, fonts, narrowWidth, pagePadding } from '@/constants/theme';
import { supabase } from '@/lib/supabase';

type Person = {
  id: string;
  username: string;
  name: string;
  avatar_url: string | null;
  headline: string | null;
  city: string | null;
  rating_avg: number | null;
  rating_count: number | null;
};

// Tegn, der ville ødelægge søgefilteret, fjernes – resten deles op i ord
const words = (q: string) =>
  q
    .replace(/[%*,()\\"'.:]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length >= 2)
    .slice(0, 5);

// Søg efter brugere på navn, brugernavn, overskrift eller by. Uden søgning vises de nyeste profiler.
export default function PeopleSearchScreen() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [people, setPeople] = useState<Person[] | null>(null);

  useEffect(() => {
    let active = true;
    const t = setTimeout(async () => {
      let query = supabase
        .from('profiles')
        .select('id, username, name, avatar_url, headline, city, rating_avg, rating_count')
        .not('username', 'is', null);
      const ws = words(q);
      // Hvert ord skal passe på mindst ét af felterne
      for (const w of ws) query = query.or(`name.ilike.%${w}%,username.ilike.%${w}%,headline.ilike.%${w}%,city.ilike.%${w}%`);
      query = ws.length ? query.order('rating_count', { ascending: false }).order('name') : query.order('created_at', { ascending: false });
      const { data } = await query.limit(40);
      if (active) setPeople((data as Person[] | null) ?? []);
    }, 250);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [q]);

  const searching = words(q).length > 0;

  return (
    <Screen contentStyle={styles.content}>
      <PageHead title="Søg efter musikere" back="/" backLabel="Forside" />
      <Input
        value={q}
        onChangeText={setQ}
        placeholder="Søg på navn, brugernavn, instrument eller by"
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus
        returnKeyType="search"
      />
      <Text variant="label" color={colors.muted}>
        {people === null ? ' ' : searching ? `${people.length}${people.length === 40 ? '+' : ''} fundet` : 'Nyeste profiler'}
      </Text>
      {people === null ? <ActivityIndicator color={colors.ink} /> : null}
      {people?.length === 0 ? <Text variant="small">Ingen profiler passer på søgningen. Prøv med færre eller andre ord.</Text> : null}
      <View style={styles.list}>
        {people?.map((p) => (
          <Pressable
            key={p.id}
            accessibilityRole="link"
            onPress={() => router.push({ pathname: '/p/[username]', params: { username: p.username } })}
            style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [styles.row, (hovered || pressed) && styles.rowHover]}>
            <Avatar name={p.name || p.username} url={p.avatar_url} size={52} />
            <View style={styles.text}>
              <Text style={styles.name} numberOfLines={1}>
                {p.name || p.username}
              </Text>
              {p.headline ? (
                <Text variant="small" numberOfLines={1}>
                  {p.headline}
                </Text>
              ) : null}
              <Text variant="label" color={colors.muted} numberOfLines={1}>
                @{p.username}
                {p.city ? ` · ${p.city}` : ''}
                {p.rating_count ? ` · ★ ${Number(p.rating_avg ?? 0).toFixed(1)} (${p.rating_count})` : ''}
              </Text>
            </View>
            <Feather name="chevron-right" size={20} color={colors.ink} />
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { maxWidth: narrowWidth + pagePadding * 2, gap: 14, paddingBottom: 40 },
  list: { gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: border,
    borderColor: colors.ink,
    backgroundColor: colors.card,
    padding: 12,
  },
  rowHover: { transform: [{ translateY: -2 }] },
  text: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.bold, fontSize: 17 },
});
