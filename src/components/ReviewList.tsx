import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { departmentByKey } from '@/constants/departments';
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
          {/* Hvad anmeldelsen handler om – og at den kommer fra en rigtig aftale */}
          <View style={styles.context}>
            <View style={styles.contextHead}>
              {r.department ? (
                <View style={[styles.dept, { backgroundColor: departmentByKey[r.department]?.color ?? colors.ink }]}>
                  <Text variant="label" color={colors.paper}>
                    {departmentByKey[r.department]?.name ?? r.department}
                  </Text>
                </View>
              ) : null}
              <Text variant="label">✓ Gennemført aftale på Musiclinq</Text>
            </View>
            <Text style={styles.job}>
              {r.agreement_title}
              {r.lesson_count && r.lesson_count > 1 ? ` · ${r.lesson_count} lektioner` : ''}
              {r.agreement_date ? ` · ${new Date(r.agreement_date).toLocaleDateString('da-DK', { month: 'long', year: 'numeric' })}` : ''}
            </Text>
            {r.listing_title && r.listing_title !== r.agreement_title ? (
              <Pressable
                disabled={!r.listing_id}
                onPress={() => r.listing_id && router.push({ pathname: '/o/[id]', params: { id: r.listing_id } })}>
                <Text variant="small" style={r.listing_id ? styles.link : undefined}>
                  Fra opslaget “{r.listing_title}”
                </Text>
              </Pressable>
            ) : null}
          </View>
          <ReportButton targetType="review" targetId={r.id} label="⚑ Falsk eller upassende? Rapportér anmeldelsen" />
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
  context: { borderTopWidth: 1, borderTopColor: colors.soft, paddingTop: 10, gap: 4 },
  contextHead: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  dept: { paddingHorizontal: 6, paddingVertical: 2 },
  job: { fontFamily: fonts.semibold, fontSize: 15 },
  link: { textDecorationLine: 'underline' },
});
