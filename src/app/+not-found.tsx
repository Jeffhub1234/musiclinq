import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { narrowWidth, pagePadding } from '@/constants/theme';

// Adressen findes ikke – fx et gammelt link eller en tastefejl
export default function NotFound() {
  const router = useRouter();
  return (
    <Screen contentStyle={styles.content}>
      <Text variant="h1">Siden findes ikke</Text>
      <Text>Linket er måske gammelt, eller der er en tastefejl i adressen. Opslaget kan også være slettet eller udløbet.</Text>
      <Button title="Gå til forsiden" onPress={() => router.replace('/')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { maxWidth: narrowWidth + pagePadding * 2, gap: 16, paddingTop: 40 },
});
