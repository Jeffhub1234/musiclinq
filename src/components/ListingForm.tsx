import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { departmentByKey, departments, genres as allGenres, priceUnitLabel, type DepartmentKey, type PriceUnit } from '@/constants/departments';
import { border, colors, fonts } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { formatDateDa, todayIso } from '@/lib/dates';
import { supabase } from '@/lib/supabase';
import type { Listing, ListingStatus, ListingType, PostalCode } from '@/lib/types';

import { Button } from './Button';
import { Chip, ChipRow } from './Chip';
import { ImagePickerField } from './ImagePickerField';
import { Input } from './Input';
import { SegmentedTabs } from './SegmentedTabs';
import { Text } from './Text';

type Props = {
  existing?: Listing;
  initialType?: ListingType;
  initialDepartment?: DepartmentKey;
};

// Opret og redigér opslag. Felterne tilpasser sig type og afdeling.
export function ListingForm({ existing, initialType, initialDepartment }: Props) {
  const router = useRouter();
  const { session, profile } = useSession();

  const [type, setType] = useState<ListingType>(existing?.type ?? initialType ?? 'offer');
  const [department, setDepartment] = useState<DepartmentKey | null>(existing?.department ?? initialDepartment ?? null);
  const [subcategory, setSubcategory] = useState<string | null>(existing?.subcategory ?? null);
  const [showAllSubs, setShowAllSubs] = useState(false);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [genres, setGenres] = useState<string[]>(existing?.genres ?? []);
  const [images, setImages] = useState<string[]>(existing?.images ?? []);
  const [priceUnit, setPriceUnit] = useState<PriceUnit | null>(existing?.price_unit ?? null);
  const [price, setPrice] = useState(existing?.price != null ? String(existing.price) : '');
  const [negotiable, setNegotiable] = useState(existing ? existing.price === null && existing.price_unit !== 'none' : false);
  const [priceFrom, setPriceFrom] = useState(existing?.price_from ?? false);
  const [eventDate, setEventDate] = useState(existing?.event_date ?? '');
  const [online, setOnline] = useState(existing?.online ?? false);
  // Sted: brug profilens postnummer som udgangspunkt
  const [postal, setPostal] = useState(existing?.postal_code ?? profile?.postal_code ?? '');
  const [place, setPlace] = useState<PostalCode | null>(() => {
    const src = existing ?? profile;
    return src?.postal_code && src.city && src.region ? { code: src.postal_code, city: src.city, region: src.region } : null;
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lookup = useRef(0);

  if (!session) return null;

  const dept = department ? departmentByKey[department] : null;
  const units = dept?.priceUnits ?? [];
  const effectiveUnit: PriceUnit | null = priceUnit && units.includes(priceUnit) ? priceUnit : (units[0] ?? null);
  const unpaid = effectiveUnit === 'none';
  const showDate = type === 'request' || department === 'livemusik';

  function onPostalChange(text: string) {
    setPostal(text);
    const code = text.trim();
    const id = ++lookup.current;
    if (!/^\d{4}$/.test(code)) {
      setPlace(null);
      return;
    }
    supabase
      .from('postal_codes')
      .select('*')
      .eq('code', code)
      .maybeSingle()
      .then(({ data }) => {
        if (id === lookup.current) setPlace((data as PostalCode | null) ?? null);
      });
  }

  function pickDepartment(k: DepartmentKey) {
    setDepartment(k);
    setSubcategory(null);
    setShowAllSubs(false);
    setPriceUnit(null);
  }

  async function save(status: ListingStatus = existing?.status ?? 'active') {
    if (!dept) return setError('Vælg en afdeling.');
    if (!subcategory) return setError('Vælg en kategori.');
    if (title.trim().length < 3) return setError('Giv opslaget en titel (mindst 3 tegn).');
    let priceValue: number | null = null;
    if (!unpaid && !negotiable) {
      const n = Number(price.replace(/[.\s]/g, '').replace(',', '.'));
      if (!price.trim()) return setError(type === 'offer' ? 'Skriv en pris, eller vælg “Pris aftales”.' : 'Skriv et budget, eller vælg “Budget aftales”.');
      if (!Number.isFinite(n) || n < 0) return setError('Prisen skal være et tal.');
      priceValue = Math.round(n);
    }
    if (showDate && eventDate && !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) return setError('Datoen skal skrives som ÅÅÅÅ-MM-DD.');
    if (showDate && eventDate && eventDate < todayIso()) return setError('Datoen er allerede passeret.');
    if (postal.trim() && !place) return setError('Vi kender ikke det postnummer.');

    const row = {
      type,
      department: dept.key,
      subcategory,
      title: title.trim(),
      description: description.trim(),
      genres,
      images,
      price: priceValue,
      price_unit: effectiveUnit ?? 'none',
      price_from: type === 'offer' && !unpaid && !negotiable ? priceFrom : false,
      event_date: showDate && eventDate ? eventDate : null,
      online,
      postal_code: place?.code ?? null,
      city: place?.city ?? null,
      region: place?.region ?? null,
      status,
    };

    setBusy(true);
    setError('');
    const res = existing
      ? await supabase.from('listings').update(row).eq('id', existing.id).select('id').single()
      : await supabase.from('listings').insert({ ...row, profile_id: session!.user.id }).select('id').single();
    setBusy(false);
    if (res.error || !res.data) return setError('Kunne ikke gemme opslaget. Prøv igen.');
    router.replace({ pathname: '/o/[id]', params: { id: res.data.id } });
  }

  async function remove() {
    if (!existing) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined' && !window.confirm('Slet opslaget for altid?')) return;
    setBusy(true);
    const { error } = await supabase.from('listings').delete().eq('id', existing.id);
    setBusy(false);
    if (error) return setError('Kunne ikke slette. Prøv igen.');
    router.replace('/profil/opslag');
  }

  const subs = dept ? (showAllSubs ? [...dept.subs, ...dept.moreSubs] : dept.subs) : [];
  const priceLabel = type === 'offer' ? 'Pris (kr.)' : 'Budget (kr.)';

  return (
    <View style={styles.form}>
      <Step n={1} title="Hvad vil du?">
        <SegmentedTabs
          segments={[
            { key: 'offer', label: 'Tilbyde noget' },
            { key: 'request', label: 'Søge nogen' },
          ]}
          value={type}
          onChange={setType}
        />
        <Text variant="small">
          {type === 'offer' ? 'Du tilbyder det, du er god til – fx undervisning, mix eller at spille til fester.' : 'Du leder efter nogen – fx en bassist, en producer eller et band til et bryllup.'}
        </Text>
      </Step>

      <Step n={2} title="Afdeling og kategori">
        <ChipRow>
          {departments.map((d) => (
            <Chip key={d.key} label={d.name} selected={department === d.key} onPress={() => pickDepartment(d.key)} />
          ))}
        </ChipRow>
        {dept ? (
          <ChipRow>
            {subs.map((s) => (
              <Chip key={s} label={s} selected={subcategory === s} onPress={() => setSubcategory(s)} color={dept.color} />
            ))}
            <Chip label={showAllSubs ? 'Færre' : `+ ${dept.moreSubs.length} flere`} onPress={() => setShowAllSubs((v) => !v)} color={colors.muted} />
          </ChipRow>
        ) : null}
      </Step>

      {dept ? (
        <>
          <Step n={3} title="Fortæl om det">
            <Input
              label="Titel"
              value={title}
              onChangeText={setTitle}
              maxLength={90}
              placeholder={type === 'offer' ? 'Fx “Sangtimer for begyndere og øvede”' : 'Fx “Bassist til indie-band i Aarhus”'}
            />
            <Input
              label="Beskrivelse"
              value={description}
              onChangeText={setDescription}
              multiline
              maxLength={4000}
              placeholder={
                type === 'offer'
                  ? 'Hvad tilbyder du, hvem passer det til, og hvad har du lavet før?'
                  : 'Hvad skal der ske, hvornår, og hvad forventer du af den, du finder?'
              }
            />
            <View style={styles.field}>
              <Text variant="label">Genrer (valgfrit)</Text>
              <ChipRow>
                {allGenres.map((g) => (
                  <Chip key={g} label={g} selected={genres.includes(g)} onPress={() => setGenres((cur) => (cur.includes(g) ? cur.filter((x) => x !== g) : [...cur, g]))} />
                ))}
              </ChipRow>
            </View>
          </Step>

          <Step n={4} title="Billeder">
            <ImagePickerField userId={session.user.id} value={images} onChange={setImages} />
          </Step>

          <Step n={5} title={type === 'offer' ? 'Pris' : 'Budget'}>
            {units.length > 1 ? (
              <ChipRow>
                {units.map((u) => (
                  <Chip key={u} label={u === 'none' ? 'Ulønnet' : priceUnitLabel[u]} selected={effectiveUnit === u} onPress={() => setPriceUnit(u)} />
                ))}
              </ChipRow>
            ) : null}
            {unpaid ? (
              <Text variant="small">Ingen betaling – fx et bandmedlem eller et fællesprojekt.</Text>
            ) : (
              <>
                {!negotiable ? (
                  <View style={styles.priceRow}>
                    <View style={styles.flex}>
                      <Input
                        label={priceLabel}
                        value={price}
                        onChangeText={(t) => setPrice(t.replace(/[^0-9]/g, ''))}
                        keyboardType="number-pad"
                        placeholder="Fx 450"
                        hint={effectiveUnit && effectiveUnit !== 'fixed' ? priceUnitLabel[effectiveUnit] : 'Samlet pris'}
                      />
                    </View>
                  </View>
                ) : null}
                <ChipRow>
                  <Chip label={type === 'offer' ? 'Pris aftales' : 'Budget aftales'} selected={negotiable} onPress={() => setNegotiable((v) => !v)} />
                  {type === 'offer' && !negotiable ? <Chip label="Vis som “fra”-pris" selected={priceFrom} onPress={() => setPriceFrom((v) => !v)} /> : null}
                </ChipRow>
                <Text variant="small">I aftaler selv antal timer og betaling med hinanden.</Text>
              </>
            )}
          </Step>

          <Step n={6} title="Hvor og hvornår">
            <Input
              label="Postnummer"
              value={postal}
              onChangeText={onPostalChange}
              keyboardType="number-pad"
              maxLength={4}
              placeholder="Fx 8000"
              hint={place ? `${place.city} · ${place.region}` : 'Tomt = hele landet.'}
            />
            <ChipRow>
              <Chip label="Kan foregå online" selected={online} onPress={() => setOnline((v) => !v)} />
            </ChipRow>
            {showDate ? <DateField value={eventDate} onChange={setEventDate} optional={type === 'offer'} /> : null}
            {type === 'request' ? (
              <Text variant="small">Opslaget lukker af sig selv dagen efter datoen – eller efter 60 dage, hvis der ikke er nogen dato.</Text>
            ) : null}
          </Step>
        </>
      ) : null}

      {error ? (
        <Text variant="mono" color={colors.danger}>
          → {error}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <Button title={existing ? 'Gem ændringer' : 'Slå opslaget op'} onPress={() => save(existing?.status === 'active' || !existing ? 'active' : existing.status)} loading={busy} disabled={!dept} />
        {existing ? (
          <>
            {existing.status === 'active' ? (
              <Button title="Sæt på pause" variant="ghost" onPress={() => save('paused')} disabled={busy} />
            ) : (
              <Button title="Gør aktiv igen" variant="ghost" onPress={() => save('active')} disabled={busy} />
            )}
            {existing.type === 'request' && existing.status !== 'filled' ? (
              <Button title="Markér som fundet" variant="ghost" onPress={() => save('filled')} disabled={busy} />
            ) : null}
            <Pressable onPress={remove} disabled={busy}>
              <Text variant="mono" color={colors.danger} style={styles.delete}>
                Slet opslag
              </Text>
            </Pressable>
          </>
        ) : null}
      </View>
    </View>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <View style={styles.step}>
      <View style={styles.stepHead}>
        <View style={styles.stepNo}>
          <Text variant="label" color={colors.paper}>
            {n}
          </Text>
        </View>
        <Text variant="h3">{title}</Text>
      </View>
      <View style={styles.stepBody}>{children}</View>
    </View>
  );
}

// Enkel datovælger: browserens egen på web, tekstfelt (ÅÅÅÅ-MM-DD) på telefonen
function DateField({ value, onChange, optional }: { value: string; onChange: (v: string) => void; optional?: boolean }) {
  const label = optional ? 'Dato (valgfri)' : 'Dato (hvis der er en)';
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

const styles = StyleSheet.create({
  flex: { flex: 1 },
  form: { gap: 28 },
  step: { gap: 12 },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepNo: { width: 26, height: 26, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  stepBody: { gap: 14, paddingLeft: 36 },
  field: { gap: 8 },
  priceRow: { flexDirection: 'row', gap: 16, maxWidth: 320 },
  dateInput: { borderBottomWidth: border, borderColor: colors.ink, fontFamily: fonts.regular, fontSize: 17, paddingVertical: 8, color: colors.ink, maxWidth: 240 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  delete: { textDecorationLine: 'underline', marginLeft: 8 },
});
