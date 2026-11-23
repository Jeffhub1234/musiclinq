import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { PageHead } from '@/components/PageHead';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { border, colors, fonts, narrowWidth, pagePadding } from '@/constants/theme';
import { fetchNews, newsDate, type News } from '@/lib/news';

// Nyheder fra Musiclinq – nye funktioner, rettelser og andet, brugerne skal vide
export default function NewsScreen() {
  const [news, setNews] = useState<News[] | null>(null);
  useEffect(() => {
    fetchNews().then(setNews);
  }, []);

  return (
    <Screen contentStyle={styles.content}>
      <PageHead title="Nyheder" back="/" backLabel="Forside" />
      <Text>Nyt fra Musiclinq – hvad vi har lavet, og hvad der er på vej.</Text>
      {news === null ? <ActivityIndicator color={colors.ink} /> : null}
      {news?.length === 0 ? <Text variant="small">Der er ingen nyheder endnu.</Text> : null}
      {news?.map((n) => (
        <View key={n.id} style={styles.item}>
          <Text variant="label">{newsDate(n.created_at)}</Text>
          <Text style={styles.title}>{n.title}</Text>
          {n.body ? <Text style={styles.body}>{n.body}</Text> : null}
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { maxWidth: narrowWidth + pagePadding * 2, gap: 16, paddingBottom: 40 },
  item: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, padding: 16, gap: 6 },
  title: { fontFamily: fonts.condensed, fontSize: 24, lineHeight: 28 },
  body: { fontSize: 16, lineHeight: 24 },
});
