import { useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';
import { agreementError, proposeAgreement } from '@/lib/agreements';
import { formatDateDa, todayIso } from '@/lib/dates';

import { Button } from './Button';
import { Input } from './Input';
import { SegmentedTabs } from './SegmentedTabs';
import { Text } from './Text';

export type AgreementDefaults = {
  role?: 'seller' | 'buyer';
  title?: string;
  price?: number | null;
};

// Formular til at foreslå en aftale fra en samtale
export function AgreementForm({
  conversationId,
  defaults,
  onDone,
  onCancel,
}: {
  conversationId: string;
  defaults?: AgreementDefaults;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [role, setRole] = useState<'seller' | 'buyer'>(defaults?.role ?? 'seller');
  const [title, setTitle] = useState(defaults?.title ?? '');
  const [price, setPrice] = useState(defaults?.price != null ? String(defaults.price) : '');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (title.trim().length < 3) return setError('Skriv, hvad aftalen går ud på.');
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError('Datoen skal skrives som ÅÅÅÅ-MM-DD.');
    const timeOk = (t: string) => !t || /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
    if (!timeOk(startTime) || !timeOk(endTime)) return setError('Tidspunkt skal skrives som TT:MM, fx 14:00.');
    if ((startTime || endTime) && !date) return setError('Vælg en dato, når du angiver et tidspunkt.');
    if (endTime && !startTime) return setError('Angiv også et starttidspunkt.');
    if (startTime && endTime && endTime <= startTime) return setError('Sluttidspunktet skal være efter starttidspunktet.');
    setBusy(true);
    setError('');
    try {
      await proposeAgreement({
        conversationId,
        role,
        title: title.trim(),
        description: description.trim(),
        price: price ? Number(price) : null,
        date: date || null,
        startTime: startTime || null,
        endTime: endTime || null,
      });
      onDone();
    } catch (e) {
      setError(agreementError(e));
      setBusy(false);
    }
  }

  return (
    <View style={styles.box}>
      <Text variant="h3">Foreslå en aftale</Text>
      <Text variant="small">Når den anden part accepterer, er I enige. Bagefter markerer I begge aftalen som udført og kan anmelde hinanden.</Text>
      <SegmentedTabs
        segments={[
          { key: 'seller', label: 'Jeg udfører' },
          { key: 'buyer', label: 'Jeg køber' },
        ]}
        value={role}
        onChange={setRole}
      />
      <Input label="Hvad skal laves?" value={title} onChangeText={setTitle} maxLength={120} placeholder="Fx “Mix og master af 3 numre”" />
      <Input
        label="Pris i alt (kr.)"
        value={price}
        onChangeText={(t) => setPrice(t.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
        placeholder="Tom = aftales"
      />
      {Platform.OS === 'web' ? (
        <View style={styles.field}>
          <Text variant="label">Dato (valgfri)</Text>
          <input
            type="date"
            value={date}
            min={todayIso()}
            onChange={(e: { target: { value: string } }) => setDate(e.target.value)}
            style={{ font: 'inherit', fontSize: 17, padding: 8, border: `${border}px solid ${colors.ink}`, background: 'transparent', color: colors.ink, maxWidth: 240 }}
          />
        </View>
      ) : (
        <View style={styles.field}>
          <Text variant="label">Dato (valgfri)</Text>
          <TextInput
            value={date}
            onChangeText={(t) => setDate(t.replace(/[^0-9-]/g, '').slice(0, 10))}
            placeholder="ÅÅÅÅ-MM-DD"
            placeholderTextColor={colors.placeholder}
            keyboardType="numbers-and-punctuation"
            style={styles.dateInput}
          />
          {/^\d{4}-\d{2}-\d{2}$/.test(date) ? <Text variant="small">{formatDateDa(date)}</Text> : null}
        </View>
      )}
      <View style={styles.times}>
        <TimeField label="Fra kl. (valgfri)" value={startTime} onChange={setStartTime} />
        <TimeField label="Til kl. (valgfri)" value={endTime} onChange={setEndTime} />
      </View>
      <Input label="Detaljer (valgfri)" value={description} onChangeText={setDescription} multiline placeholder="Fx antal timer, sted, hvad der er med." />
      {error ? (
        <Text variant="mono" color={colors.danger}>
          → {error}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button title="Send aftaleforslag" onPress={submit} loading={busy} />
        <Pressable onPress={onCancel}>
          <Text variant="mono" style={styles.link}>
            Annullér
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  if (Platform.OS === 'web') {
    return (
      <View style={styles.field}>
        <Text variant="label">{label}</Text>
        <input
          type="time"
          step={900}
          value={value}
          onChange={(e: { target: { value: string } }) => onChange(e.target.value)}
          style={{ font: 'inherit', fontSize: 17, padding: 8, border: `${border}px solid ${colors.ink}`, background: 'transparent', color: colors.ink, width: 140 }}
        />
      </View>
    );
  }
  return (
    <View style={styles.field}>
      <Text variant="label">{label}</Text>
      <TextInput
        value={value}
        onChangeText={(t) => {
          const digits = t.replace(/[^0-9]/g, '').slice(0, 4);
          onChange(digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits);
        }}
        placeholder="TT:MM"
        placeholderTextColor={colors.placeholder}
        keyboardType="number-pad"
        style={[styles.dateInput, { width: 120 }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  times: { flexDirection: 'row', gap: 20, flexWrap: 'wrap' },
  box: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, padding: 16, gap: 14 },
  field: { gap: 8 },
  dateInput: { borderBottomWidth: border, borderColor: colors.ink, fontFamily: fonts.regular, fontSize: 17, paddingVertical: 8, color: colors.ink, maxWidth: 240 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  link: { textDecorationLine: 'underline' },
});
