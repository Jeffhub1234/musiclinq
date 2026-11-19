import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { genres as fixedGenres } from '@/constants/departments';
import { colors } from '@/constants/theme';

import { Button } from './Button';
import { Chip, ChipRow } from './Chip';
import { Input } from './Input';

const listed = fixedGenres.filter((g) => g !== 'Andet') as string[];

// Faste genrer + "Andet", der åbner et felt til egne genrer
export function GenrePicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const custom = value.filter((g) => !listed.includes(g) && g !== 'Andet');
  const [open, setOpen] = useState(custom.length > 0);
  const [text, setText] = useState('');

  function toggle(g: string) {
    onChange(value.includes(g) ? value.filter((x) => x !== g) : [...value, g]);
  }

  function add() {
    const g = text.trim().replace(/\s+/g, ' ');
    if (!g) return;
    const nice = g.charAt(0).toUpperCase() + g.slice(1);
    if (!value.some((x) => x.toLowerCase() === nice.toLowerCase())) onChange([...value.filter((x) => x !== 'Andet'), nice]);
    setText('');
  }

  return (
    <View style={styles.wrap}>
      <ChipRow>
        {listed.map((g) => (
          <Chip key={g} label={g} selected={value.includes(g)} onPress={() => toggle(g)} />
        ))}
        {custom.map((g) => (
          <Chip key={g} label={`${g} ✕`} selected onPress={() => toggle(g)} color={colors.accent} />
        ))}
        <Chip label={open ? 'Andet ▴' : 'Andet …'} selected={open} onPress={() => setOpen((o) => !o)} color={colors.muted} />
      </ChipRow>
      {open ? (
        <View style={styles.row}>
          <View style={styles.flex}>
            <Input value={text} onChangeText={setText} placeholder="Skriv en genre, fx Shoegaze" maxLength={30} onSubmitEditing={add} />
          </View>
          <Button title="Tilføj" size="sm" variant="ghost" onPress={add} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, maxWidth: 420 },
  flex: { flex: 1 },
});
