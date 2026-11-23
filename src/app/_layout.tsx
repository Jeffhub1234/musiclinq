import { FontDisplay, useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { colors } from '@/constants/theme';
import { SessionProvider, useSession } from '@/lib/auth';
import { FavoritesProvider } from '@/lib/favorites';
import { UnreadProvider } from '@/lib/unread';

import '../global.css';

SplashScreen.preventAutoHideAsync();

// font-display: swap – teksten vises med det samme i en reserveskrift, mens skrifttypen hentes.
// Uden det holder browseren teksten usynlig, hvis skrifttypen ikke er nået frem.
const swap = (uri: number) => ({ uri, display: FontDisplay.SWAP });

// Web: dansk sprog og en beskrivelse til Google og delinger på fx Facebook og Messenger
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  document.documentElement.lang = 'da';
  const desc = 'Find den musiker du mangler – eller bliv fundet. Undervisning, livemusik, produktion og bands samlet ét sted.';
  const setMeta = (attr: 'name' | 'property', key: string, value: string) => {
    let m = document.querySelector(`meta[${attr}="${key}"]`);
    if (!m) {
      m = document.createElement('meta');
      m.setAttribute(attr, key);
      document.head.appendChild(m);
    }
    m.setAttribute('content', value);
  };
  setMeta('name', 'description', desc);
  setMeta('property', 'og:title', 'Musiclinq');
  setMeta('property', 'og:description', desc);
  setMeta('property', 'og:type', 'website');
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    'ArchivoExtraCondensed-Black': swap(require('@/assets/fonts/ArchivoExtraCondensed-Black.ttf')),
    'ArchivoCondensed-Black': swap(require('@/assets/fonts/ArchivoCondensed-Black.ttf')),
    'ArchivoCondensed-ExtraBold': swap(require('@/assets/fonts/ArchivoCondensed-ExtraBold.ttf')),
    'ArchivoCondensed-Bold': swap(require('@/assets/fonts/ArchivoCondensed-Bold.ttf')),
    'Archivo-Regular': swap(require('@/assets/fonts/Archivo-Regular.ttf')),
    'Archivo-Medium': swap(require('@/assets/fonts/Archivo-Medium.ttf')),
    'Archivo-SemiBold': swap(require('@/assets/fonts/Archivo-SemiBold.ttf')),
    'Archivo-Bold': swap(require('@/assets/fonts/Archivo-Bold.ttf')),
    // Skrifttyperne er skåret ned til latinske tegn (ca. 25 kB hver) – så siden starter hurtigt
    'DMMono-Regular': swap(require('@/assets/fonts/DMMono-Regular.ttf')),
    'DMMono-Medium': swap(require('@/assets/fonts/DMMono-Medium.ttf')),
    // Ikonerne ligger sammen med de andre skrifttyper – Netlify Drop springer filer i node_modules/@expo over
    feather: swap(require('@/assets/fonts/Feather.ttf')),
  });

  // Vent højst 2,5 sek. på skrifttyperne – derefter vises siden med reserveskrift, til de er hentet
  const [waitedLongEnough, setWaitedLongEnough] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setWaitedLongEnough(true), 2500);
    return () => clearTimeout(t);
  }, []);

  if (!fontsLoaded && !fontError && !waitedLongEnough) return null;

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
