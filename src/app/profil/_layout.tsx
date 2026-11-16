import { Stack } from 'expo-router';

import { colors } from '@/constants/theme';

// Egne sider: redigér profil, portefølje, kalender. Kræver login (styres i rod-layoutet).
export default function ProfileLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }} />;
}
