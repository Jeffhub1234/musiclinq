import { useLocalSearchParams } from 'expo-router';
import { StyleSheet } from 'react-native';

import { ListingForm } from '@/components/ListingForm';
import { PageHead } from '@/components/PageHead';
import { Screen } from '@/components/Screen';
import type { DepartmentKey } from '@/constants/departments';
import type { ListingType } from '@/lib/types';

export default function NewListingScreen() {
  const { type, department } = useLocalSearchParams<{ type?: ListingType; department?: DepartmentKey }>();
  return (
    <Screen contentStyle={styles.content}>
      <PageHead title="Nyt opslag" back="/opslag" backLabel="Opslag" />
      <ListingForm initialType={type === 'request' ? 'request' : 'offer'} initialDepartment={department} />
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { maxWidth: 720 } });
