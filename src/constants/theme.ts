// Samme palet og typografi som landingssiden (musiclinq.me)
import { Platform } from 'react-native';

/** Netlifys "Powered by Netlify"-mærke ligger fast nederst til højre på web (ca. 40 px højt, 18 px fra bunden).
 *  Det, der sidder nederst til højre på web, holdes fri af det. */
export const webBadgeSpace = Platform.OS === 'web' ? 62 : 0;

export const colors = {
  paper: '#efe9dd',
  card: '#f7f3ea',
  ink: '#161513',
  muted: '#6b665d',
  soft: '#c9c2b4',
  accent: '#2f4fd1',
  yellow: '#ffcf3f',
  green: '#3c7a4f',
  purple: '#7a3c7a',
  brown: '#8a5a1f',
  danger: '#b3261e',
  inkLine: '#3a3833',
  placeholder: '#9a948a',
} as const;

// Nøglerne her er dem, vi registrerer i useFonts i rod-layoutet
export const fonts = {
  display: 'ArchivoExtraCondensed-Black', // h1, logo (landingssidens font-stretch 62 %)
  condensed: 'ArchivoCondensed-Black', // h2/h3 (70–75 %)
  condensedBold: 'ArchivoCondensed-ExtraBold', // knapper, citater
  condensedSemi: 'ArchivoCondensed-Bold',
  regular: 'Archivo-Regular',
  medium: 'Archivo-Medium',
  semibold: 'Archivo-SemiBold',
  bold: 'Archivo-Bold',
  mono: 'DMMono-Regular',
  monoMedium: 'DMMono-Medium',
} as const;

export const maxWidth = 1120;
export const pagePadding = 20;
/** Smal kolonne til formularer, lister og tekst – samme bredde på alle smalle sider */
export const narrowWidth = 760;
export const border = 2;
