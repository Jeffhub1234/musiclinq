import { useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';
import { agreementError, proposeAgreement } from '@/lib/agreements';
import { addDaysIso, formatDateDa, todayIso } from '@/lib/dates';

import { Button } from './Button';
import { Chip, ChipRow } from './Chip';
import { Input } from './Input';
import { SegmentedTabs } from './SegmentedTabs';
import { Text } from './Text';

const kr = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 0 });

export type AgreementDefaults = {
  role?: 'seller' | 'buyer';
  title?: string;
  price?: number | null;
};

/** Det, aftalen kan udfyldes ud fra, når samtalen handler om et opslag */
export type ListingContext = {
  /** Fx "450 kr. pr. lektion (60 min.)" */
  priceText: string;
  /** Pris pr. enhed (lektion, show …) eller samlet pris; null = aftales */
  unitPrice: number | null;
  /** Undervisning: man kan aftale flere lektioner */
  lessons: boolean;
  /** Min rolle udledt af opslaget */
  myRole: 'seller' | 'buyer';
};

// Formular til at foreslå en aftale fra en samtale
export function AgreementForm({
  conversationId,
  defaults,
  listing,
  onDone,
  onCancel,
}: {
  conversationId: string;
  defaults?: AgreementDefaults;
  listing?: ListingContext | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [role, setRole] = useState<'seller' | 'buyer'>(listing?.myRole ?? defaults?.role ?? 'seller');
  const [title, setTitle] = useState(defaults?.title ?? '');
  const startPrice = defaults?.price ?? listing?.unitPrice ?? null;
  const [price, setPrice] = useState(startPrice != null ? String(startPrice) : '');
  const [priceTouched, setPriceTouched] = useState(defaults?.price != null);
  const [lessons, setLessons] = useState(1);
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function pickLessons(n: number) {
    setLessons(n);
    // Foreslå prisen ud fra opslaget, så længe man ikke selv har rettet den
    if (!priceTouched && listing?.unitPrice != null) setPrice(String(listing.unitPrice * n));
  }

  async function submit() {
    if (title.trim().length < 3) return setError('Skriv, hvad aftalen går ud på.');
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError('Datoen skal skrives som ÅÅÅÅ-MM-DD.');
    const timeOk = (t: string) => !t || /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
    if (!timeOk(startTime) || !timeOk(endTime)) return setError('Tidspunkt skal skrives som TT:MM, fx 14:00.');
    if ((startTime || endTime) && !date) return setError('Vælg en dato, når du angiver et tidspunkt.');
    if (endTime && !startTime) return setError('Angiv også et starttidspunkt.');
    if (startTime && endTime && endTime <= startTime) return setError('Sluttidspunktet skal være efter starttidspunktet.');
    if (lessons > 1 && !date) return setError('Vælg datoen for første lektion.');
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
        lessons,
      });
      onDone();
    } catch (e) {
      setError(agreementError(e));
      setBusy(false);
    }
  }

  const lastLesson = lessons > 1 && /^\d{4}-\d{2}-\d{2}$/.test(date) ? addDaysIso(date, (lessons - 1) * 7) : null;

  return (
    <View style={styles.box}>
      <Text variant="h3">Foreslå en aftale</Text>
      <Text variant="small">Når den anden part accepterer, er I enige. Bagefter markerer I begge aftalen som udført.</Text>

      {/* Rollen følger af opslaget – kun i samtaler uden opslag skal man vælge */}
      {listing ? (
        <Text variant="label">{listing.myRole === 'seller' ? 'Du udfører opgaven' : 'Du køber opgaven'}</Text>
      ) : (
        <SegmentedTabs
          segments={[
            { key: 'seller', label: 'Jeg udfører' },
            { key: 'buyer', label: 'Jeg køber' },
          ]}
          value={role}
          onChange={setRole}
        />
      )}

      <Input label="Hvad skal laves?" value={title} onChangeText={setTitle} maxLength={120} placeholder="Fx “Mix og master af 3 numre”" />

      {listing?.lessons ? (
        <View style={styles.field}>
          <Text variant="label">Antal lektioner</Text>
          <ChipRow>
            {[1, 2, 4, 6, 8, 10].map((n) => (
              <Chip key={n} label={n === 1 ? '1 lektion' : `${n} lektioner`} selected={lessons === n} onPress={() => pickLessons(n)} />
            ))}
          </ChipRow>
          {lessons > 1 ? <Text variant="small">Samme dag og tid hver uge. De kommer i kalenderen som hver sin dag.</Text> : null}
        </View>
      ) : null}

      <View style={styles.field}>
        <Input
          label={lessons > 1 ? `Pris i alt for ${lessons} lektioner (kr.)` : 'Pris i alt (kr.)'}
          value={price}
          onChangeText={(t) => {
            setPriceTouched(true);
            setPrice(t.replace(/[^0-9]/g, ''));
          }}
          keyboardType="number-pad"
          placeholder="Tom = aftales"
          hint={listing ? `Opslagets pris: ${listing.priceText}. Du kan foreslå en anden pris.` : 'Skriv den pris, I er enige om – eller dit bud.'}
        />
        {price ? <Text variant="small">= {kr.format(Number(price))} kr.</Text> : null}
      </View>

      <DateField label={lessons > 1 ? 'Første lektion' : 'Dato (valgfri)'} value={date} onChange={setDate} />
      {lastLesson ? <Text variant="small">Sidste lektion: {formatDateDa(lastLesson)}</Text> : null}

      <View style={styles.times}>
        <TimeField label="Fra kl." value={startTime} onChange={setStartTime} />
        <TimeField label="Til kl." value={endTime} onChange={setEndTime} />
      </View>
      <Input label="Detaljer (valgfri)" value={description} onChangeText={setDescription} multiline placeholder="Fx sted, hvad der er med, hvad I skal øve på." />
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

function DateField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  if (Platform.OS === 'web') {
    return (
      <View style={styles.field}>
        <Text variant="label">{label}</Text>
        <input
          type="date"
          value={value}
          min={todayIso()}
          onChange={(e: { target: { value: string } }) => onChange(e.target.value)}
          style={{ font: 'inherit', fontSize: 17, padding: 8, border: `${border}px solid ${colors.ink}`, background: 'transparent', color: colors.ink, maxWidth: 240 }}
        />
        {value ? <Text variant="small">{formatDateDa(value)}</Text> : null}
      </View>
    );
  }
  return (
    <View style={styles.field}>
      <Text variant="label">{label}</Text>
      <TextInput
        value={value}
        onChangeText={(t) => onChange(t.replace(/[^0-9-]/g, '').slice(0, 10))}
        placeholder="ÅÅÅÅ-MM-DD"
        placeholderTextColor={colors.placeholder}
        keyboardType="numbers-and-punctuation"
        style={styles.dateInput}
      />
      {/^\d{4}-\d{2}-\d{2}$/.test(value) ? <Text variant="small">{formatDateDa(value)}</Text> : null}
    </View>
  );
}

const hours = Array.from({ length: 18 }, (_, i) => String(i + 6).padStart(2, '0'));
const minutes = ['00', '15', '30', '45'];

// To enkle felter: time og minut i 24-timers format
function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [h = '', m = ''] = value ? value.split(':') : [];
  if (Platform.OS === 'web') {
    const sel = { font: 'inherit', fontSize: 17, padding: 8, border: `${border}px solid ${colors.ink}`, background: colors.card, color: colors.ink } as const;
    return (
      <View style={styles.field}>
        <Text variant="label">{label}</Text>
        <View style={styles.timeRow}>
          <select
            value={h}
            onChange={(e: { target: { value: string } }) => onChange(e.target.value ? `${e.target.value}:${m || '00'}` : '')}
            style={sel}
            aria-label={`${label} time`}>
            <option value="">--</option>
            {hours.map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
          <Text style={styles.colon}>:</Text>
          <select value={m || '00'} onChange={(e: { target: { value: string } }) => onChange(`${h || '12'}:${e.target.value}`)} style={sel} aria-label={`${label} minut`} disabled={!h}>
            {minutes.map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
          {value ? (
            <Pressable onPress={() => onChange('')}>
              <Text variant="mono" style={styles.link}>
                Ryd
              </Text>
            </Pressable>
          ) : null}
        </View>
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
  times: { flexDirection: 'row', gap: 24, flexWrap: 'wrap' },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  colon: { fontFamily: fonts.bold, fontSize: 18 },
  box: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, padding: 16, gap: 14 },
  field: { gap: 8 },
  dateInput: { borderBottomWidth: border, borderColor: colors.ink, fontFamily: fonts.regular, fontSize: 17, paddingVertical: 8, color: colors.ink, maxWidth: 240 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  link: { textDecorationLine: 'underline' },
});
