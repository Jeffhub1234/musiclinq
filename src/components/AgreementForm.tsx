import { useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';
import { acceptOffer, agreementError, counterAgreement, proposeAgreement } from '@/lib/agreements';
import { findConflicts } from '@/lib/conflicts';
import { addDaysIso, formatDateDa, todayIso } from '@/lib/dates';

import { Button } from './Button';
import { Chip, ChipRow } from './Chip';
import { DateField } from './DateField';
import { Input } from './Input';
import { SegmentedTabs } from './SegmentedTabs';
import { Text } from './Text';

const kr = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 0 });

export type AgreementDefaults = {
  role?: 'seller' | 'buyer';
  title?: string;
  price?: number | null;
  date?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  lessons?: number;
  description?: string;
  /** Hvad formularen gør: nyt forslag, acceptér et tilbud eller foreslå en ændring */
  mode?: { kind: 'new' } | { kind: 'offer'; offerId: string } | { kind: 'counter'; agreementId: string };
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
  me,
  otherId,
  onDone,
  onCancel,
}: {
  conversationId: string;
  defaults?: AgreementDefaults;
  listing?: ListingContext | null;
  /** Til advarsler om optagede dage og dobbeltbooking */
  me: string;
  otherId?: string | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const mode = defaults?.mode ?? { kind: 'new' };
  const [role, setRole] = useState<'seller' | 'buyer'>(listing?.myRole ?? defaults?.role ?? 'seller');
  const [title, setTitle] = useState(defaults?.title ?? '');
  const startPrice = defaults?.price ?? listing?.unitPrice ?? null;
  const [price, setPrice] = useState(startPrice != null ? String(startPrice) : '');
  const [priceTouched, setPriceTouched] = useState(defaults?.price != null);
  const [lessons, setLessons] = useState(defaults?.lessons ?? 1);
  const [date, setDate] = useState(defaults?.date ?? '');
  const [startTime, setStartTime] = useState(defaults?.startTime?.slice(0, 5) ?? '');
  const [endTime, setEndTime] = useState(defaults?.endTime?.slice(0, 5) ?? '');
  const [description, setDescription] = useState(defaults?.description ?? '');
  const [warnings, setWarnings] = useState<string[]>([]);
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
    if (date && date < todayIso()) return setError('Datoen er allerede passeret.');
    setBusy(true);
    setError('');

    // Advar om optagede dage og dobbeltbooking – første tryk viser advarslen, andet tryk sender alligevel
    if (date && !warnings.length) {
      const dates = Array.from({ length: lessons }, (_, i) => addDaysIso(date, i * 7));
      const found = await findConflicts({ me, otherId, dates, start: startTime || null, end: endTime || null });
      if (found.length) {
        setWarnings(found);
        setBusy(false);
        return;
      }
    }

    const fields = {
      title: title.trim(),
      description: description.trim(),
      price: price ? Number(price) : null,
      date: date || null,
      startTime: startTime || null,
      endTime: endTime || null,
      lessons,
    };
    try {
      if (mode.kind === 'offer') await acceptOffer(mode.offerId, fields);
      else if (mode.kind === 'counter') await counterAgreement(mode.agreementId, fields);
      else await proposeAgreement({ conversationId, role, ...fields });
      onDone();
    } catch (e) {
      setError(agreementError(e));
      setBusy(false);
    }
  }

  const lastLesson = lessons > 1 && /^\d{4}-\d{2}-\d{2}$/.test(date) ? addDaysIso(date, (lessons - 1) * 7) : null;

  return (
    <View style={styles.box}>
      <Text variant="h3">{mode.kind === 'offer' ? 'Acceptér tilbuddet' : mode.kind === 'counter' ? 'Foreslå en ændring' : 'Foreslå en aftale'}</Text>
      <Text variant="small">
        {mode.kind === 'offer'
          ? 'Aftalen er godkendt, så snart du trykker – den anden har allerede sagt ja til sin pris. Tilføj gerne dato og tidspunkt.'
          : mode.kind === 'counter'
            ? 'Ret det, der ikke passer. Det gamle forslag bliver erstattet, og den anden skal svare på det nye.'
            : 'Når den anden part accepterer, er I enige. Bagefter markerer I begge aftalen som udført.'}
      </Text>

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

      {listing?.lessons && mode.kind !== 'offer' ? (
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

      <DateField
        label={lessons > 1 ? 'Første lektion' : 'Dato (valgfri)'}
        value={date}
        onChange={(v) => {
          setDate(v);
          setWarnings([]);
        }}
      />
      {lastLesson ? <Text variant="small">Sidste lektion: {formatDateDa(lastLesson)}</Text> : null}

      <View style={styles.times}>
        <TimeField label="Fra kl." value={startTime} onChange={(v) => { setStartTime(v); setWarnings([]); }} />
        <TimeField label="Til kl." value={endTime} onChange={(v) => { setEndTime(v); setWarnings([]); }} />
      </View>
      <Input label="Detaljer (valgfri)" value={description} onChangeText={setDescription} multiline placeholder="Fx sted, hvad der er med, hvad I skal øve på." />
      {warnings.length ? (
        <View style={styles.warn}>
          <Text style={styles.warnTitle}>Er du sikker?</Text>
          {warnings.map((w) => (
            <Text key={w} variant="small" color={colors.ink}>
              • {w}
            </Text>
          ))}
          <Text variant="small" color={colors.ink}>
            Tryk igen for at sende alligevel – eller ret datoen.
          </Text>
        </View>
      ) : null}
      {error ? (
        <Text variant="mono" color={colors.danger}>
          → {error}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button
          title={
            warnings.length
              ? 'Send alligevel'
              : mode.kind === 'offer'
                ? 'Acceptér tilbuddet'
                : mode.kind === 'counter'
                  ? 'Send nyt forslag'
                  : 'Send aftaleforslag'
          }
          onPress={submit}
          loading={busy}
        />
        <Pressable onPress={onCancel}>
          <Text variant="mono" style={styles.link}>
            Annullér
          </Text>
        </Pressable>
      </View>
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
  warn: { backgroundColor: colors.yellow, borderWidth: border, borderColor: colors.ink, padding: 12, gap: 4 },
  warnTitle: { fontFamily: fonts.bold },
});
