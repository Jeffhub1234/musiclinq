import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';
import type { PublicReview } from '@/lib/types';

import { Avatar } from './Avatar';
import { ReportButton } from './ReportButton';
import { Stars } from './Stars';
import { Text } from './Text';

export function ReviewList({ reviews }: { reviews: PublicReview[] }) {
  const router = useRouter();
  return (
    <View style={styles.list}>
      {reviews.map((r) => (
        <View key={r.id} style={styles.review}>
          <View style={styles.head}>
            <Pressable
              disabled={!r.from_username}
              onPress={() => router.push({ pathname: '/p/[username]', params: { username: r.from_username! } })}
              style={styles.who}>
              <Avatar name={r.from_name} url={r.from_avatar_url} size={36} />
              <View>
                <Text style={styles.name}>{r.from_name}</Text>
                <Text variant="small">
                  {new Date(r.created_at).toLocaleDateString('da-DK', { day: 'numeric', month: 'long', year: 'numeric' })}
                </Text>
              </View>
            </Pressable>
            <Stars value={r.rating} size={16} />
          </View>
          {r.body ? <Text>“{r.body}”</Text> : null}
          <Text variant="label">{r.agreement_title}</Text>
          <ReportButton targetType="review" targetId={r.id} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12, maxWidth: 720 },
  review: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, padding: 14, gap: 10 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  name: { fontFamily: fonts.bold },
});
