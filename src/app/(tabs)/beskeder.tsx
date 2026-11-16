import { StyleSheet } from 'react-native';

import { LoginPrompt } from '@/components/LoginPrompt';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useSession } from '@/lib/auth';

export default function MessagesScreen() {
  const { session } = useSession();

  return (
    <Screen>
      <Text variant="h1" style={styles.title}>
        Beskeder
      </Text>
      {session ? (
        <Text variant="small">Du har ingen samtaler endnu. Når du skriver til nogen fra et opslag, dukker samtalen op her.</Text>
      ) : (
        <LoginPrompt title="Log ind for at se dine beskeder" text="Samtaler, tilbud og aftaler samles her, når du er logget ind." />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ title: { marginBottom: 16 } });
