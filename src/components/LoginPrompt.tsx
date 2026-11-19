import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from './Button';
import { Card } from './Card';
import { Text } from './Text';

// Vises på faner, der kræver login, når man ikke er logget ind
export function LoginPrompt({ title, text }: { title: string; text: string }) {
  const router = useRouter();
  return (
    <Card shadow style={styles.card}>
      <Text variant="h2">{title}</Text>
      <Text style={styles.text}>{text}</Text>
      <View style={styles.actions}>
        <Button title="Opret profil – det er gratis" variant="yellow" onPress={() => router.push('/signup')} />
        <Button title="Log ind" variant="ghost" onPress={() => router.push('/login')} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { maxWidth: 520 },
  text: { marginTop: 8, marginBottom: 20 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
