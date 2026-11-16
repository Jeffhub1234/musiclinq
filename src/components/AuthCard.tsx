import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors } from '@/constants/theme';

import { Card } from './Card';
import { Logo, Screen } from './Screen';
import { Text } from './Text';

// Fælles ramme for login, oprettelse og glemt adgangskode: mørk baggrund, papirkort med blå skygge
export function AuthCard({
  title,
  sub,
  children,
}: {
  title: string;
  sub?: string;
  children: React.ReactNode;
}) {
  return (
    <Screen dark noTopBar centered contentStyle={styles.content}>
      <Link href="/" asChild>
        <Pressable style={styles.logo}>
          <Logo size={30} />
        </Pressable>
      </Link>
      <Card shadow padding={28}>
        <Text variant="h2">{title}</Text>
        {sub ? (
          <Text variant="small" style={styles.sub}>
            {sub}
          </Text>
        ) : null}
        <View style={styles.form}>{children}</View>
      </Card>
    </Screen>
  );
}

export function AuthLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href as never} asChild>
      <Pressable>
        <Text variant="mono" style={styles.link}>
          {children}
        </Text>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  content: { maxWidth: 520, alignSelf: 'center', width: '100%', paddingVertical: 40 },
  logo: { marginBottom: 24, alignSelf: 'flex-start' },
  sub: { marginTop: 6 },
  form: { marginTop: 22, gap: 18 },
  link: { textDecorationLine: 'underline', color: colors.ink },
});
