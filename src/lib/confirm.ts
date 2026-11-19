import { Alert, Platform } from 'react-native';

/** Spørg "Er du sikker?" – browserens dialog på web, en rigtig dialog på telefonen */
export function confirmAsync(title: string, message: string, okText = 'Slet'): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(typeof window !== 'undefined' ? window.confirm(`${title}\n\n${message}`) : true);
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Fortryd', style: 'cancel', onPress: () => resolve(false) },
      { text: okText, style: 'destructive', onPress: () => resolve(true) },
    ]);
  });
}
