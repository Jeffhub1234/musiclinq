import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { colors } from '@/constants/theme';
import { SessionProvider, useSession } from '@/lib/auth';
import { FavoritesProvider } from '@/lib/favorites';
import { UnreadProvider } from '@/lib/unread';

import '../global.css';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    'ArchivoExtraCondensed-Black': require('@/assets/fonts/ArchivoExtraCondensed-Black.ttf'),
    'ArchivoCondensed-Black': require('@/assets/fonts/ArchivoCondensed-Black.ttf'),
    'ArchivoCondensed-ExtraBold': require('@/assets/fonts/ArchivoCondensed-ExtraBold.ttf'),
    'ArchivoCondensed-Bold': require('@/assets/fonts/ArchivoCondensed-Bold.ttf'),
    'Archivo-Regular': require('@/assets/fonts/Archivo-Regular.ttf'),
    'Archivo-Medium': require('@/assets/fonts/Archivo-Medium.ttf'),
    'Archivo-SemiBold': require('@/assets/fonts/Archivo-SemiBold.ttf'),
    'Archivo-Bold': require('@/assets/fonts/Archivo-Bold.ttf'),
    // Skrifttyperne er skåret ned til latinske tegn (ca. 25 kB hver) – så siden starter hurtigt
    'DMMono-Regular': require('@/assets/fonts/DMMono-Regular.ttf'),
    'DMMono-Medium': require('@/assets/fonts/DMMono-Medium.ttf'),
  });

  if (!fontsLoaded && !fontError) return null;

  return (
    <SessionProvider>
      <SplashController />
      <FavoritesProvider>
        <UnreadProvider>
          <RootNavigator />
        </UnreadProvider>
      </FavoritesProvider>
    </SessionProvider>
  );
}

// Splash-skærmen bliver, til vi ved om der er en gemt session
function SplashController() {
  const { loading } = useSession();
  useEffect(() => {
    if (!loading) SplashScreen.hideAsync();
  }, [loading]);
  return null;
}

function RootNavigator() {
  const { session, profile, loading } = useSession();
  const router = useRouter();
  const segments = useSegments();

  // Nye brugere skal igennem onboarding, før de kan bruge resten
  useEffect(() => {
    if (loading || !session || !profile) return;
    if (!profile.onboarded && segments[0] !== 'onboarding') router.replace('/onboarding');
  }, [loading, session, profile, segments, router]);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.paper },
        animation: Platform.OS === 'web' ? 'none' : 'default',
      }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      {/* Mens den gemte session hentes, må siden gerne vises – ellers giver et genindlæst link "Unmatched Route" på web */}
      <Stack.Protected guard={loading || !!session}>
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="profil" />
        <Stack.Screen name="samtale/[id]" />
        <Stack.Screen name="admin" />
      </Stack.Protected>
    </Stack>
  );
}
