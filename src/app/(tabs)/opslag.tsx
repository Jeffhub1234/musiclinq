import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { ListingBrowser } from '@/components/ListingBrowser';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { departmentByKey, departments, type DepartmentKey } from '@/constants/departments';
import { border, colors, fonts } from '@/constants/theme';
import { useSession } from '@/lib/auth';

// Opslag er altid delt op i afdelinger – de blandes aldrig sammen
export default function ListingsScreen() {
  const router = useRouter();
  const { session } = useSession();
  const params = useLocalSearchParams<{ afdeling?: DepartmentKey }>();
  const current: DepartmentKey = params.afdeling && departmentByKey[params.afdeling] ? params.afdeling : departments[0]!.key;
  const dept = departmentByKey[current];

  return (
    <Screen>
      <View style={styles.head}>
        <Text variant="h1">Opslag</Text>
        <Button
          title="+ Nyt opslag"
          size="sm"
          onPress={() => (session ? router.push({ pathname: '/profil/opslag/ny', params: { department: current } }) : router.push('/login'))}
        />
      </View>

      <View style={styles.tabs}>
        {departments.map((d) => {
          const active = d.key === current;
          return (
            <Pressable
              key={d.key}
              onPress={() => router.setParams({ afdeling: d.key })}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[styles.tab, { borderColor: d.color }, active && { backgroundColor: d.color }]}>
              <Text variant="label" color={active ? colors.paper : d.color} style={styles.tabText}>
                {d.name}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.deptHead, { borderLeftColor: dept.color }]}>
        <Text variant="h1" color={dept.color}>
          {dept.name}
        </Text>
        <Text style={styles.deptSub}>{dept.title}</Text>
      </View>

      {/* key: start forfra med filtre, når man skifter afdeling */}
      <ListingBrowser key={current} department={current} placeholder={dept.placeholder} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginBottom: 16, flexWrap: 'wrap' },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  tab: { borderWidth: border, paddingVertical: 10, paddingHorizontal: 16, flexGrow: 1, alignItems: 'center' },
  tabText: { fontSize: 13 },
  deptHead: { borderLeftWidth: 8, paddingLeft: 12, marginBottom: 16, gap: 4 },
  deptSub: { fontFamily: fonts.semibold },
});
