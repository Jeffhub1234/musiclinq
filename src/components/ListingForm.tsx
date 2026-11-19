import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { departmentByKey, priceUnitLabel, type DepartmentKey, type PriceUnit } from '@/constants/departments';
import { border, colors, fonts } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { formatDateDa, todayIso } from '@/lib/dates';
import { supabase } from '@/lib/supabase';
import type { Listing, ListingStatus, ListingType, PostalCode } from '@/lib/types';

import { Button } from './Button';
import { Chip, ChipRow } from './Chip';
import { ImagePickerField } from './ImagePickerField';
import { confirmAsync } from '@/lib/confirm';
import { logEvent } from '@/lib/events';
import { pathFromPublicUrl, removeFile } from '@/lib/upload';
import { isVideoUrl } from '@/lib/video';

import { DateField } from './DateField';
import { GenrePicker } from './GenrePicker';
import { Input } from './Input';
import { SegmentedTabs } from './SegmentedTabs';
import { Text } from './Text';

type Props = {
  existing?: Listing;
  initialType?: ListingType;
  /** Afdelingen opslaget oprettes i. Ved redigering bruges opslagets egen afdeling. */
  department?: DepartmentKey;
};

// Opret og redigér opslag i én bestemt afdeling. Tekster og farver følger afdelingen.
export function ListingForm({ existing, initialType, department: departmentProp }: Props) {
  const router = useRouter();
  const { session, profile } = useSession();

  const [type, setType] = useState<ListingType>(existing?.type ?? initialType ?? 'offer');
  const department = existing?.department ?? departmentProp ?? null;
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
  const [priceNote, setPriceNote] = useState(existing?.price_note ?? '');
  const [lessonMinutes, setLessonMinutes] = useState<number | null>(existing?.lesson_minutes ?? 60);
  const [eventDate, setEventDate] = useState(existing?.event_date ?? '');
  const [online, setOnline] = useState(existing?.online ?? false);
  const [ownGear, setOwnGear] = useState(existing?.own_gear ?? false);
  const [gearNeeds, setGearNeeds] = useState(existing?.gear_needs ?? '');
  const [travelKm, setTravelKm] = useState(existing?.travel_km != null ? String(existing.travel_km) : '');
  const [videos, setVideos] = useState<string[]>(existing?.videos?.length ? existing.videos : ['']);
  // Sted: brug profilens postnummer som udgangspunkt
  const [postal, setPostal] = useState(existing?.postal_code ?? profile?.postal_code ?? '');
  const [place, setPlace] = useState<PostalCode | null>(() => {
    const src = existing ?? profile;
    return src?.postal_code && src.city && src.region ? { code: src.postal_code, city: src.city, region: src.region } : null;
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [extended, setExtended] = useState<string | null>(null);
  const lookup = useRef(0);

  const dept = department ? departmentByKey[department] : null;
  if (!session || !dept) return null;
  const text = dept.form[type];
  const color = dept.color;
  const units = dept?.priceUnits ?? [];
  const effectiveUnit: PriceUnit | null = priceUnit && units.includes(priceUnit) ? priceUnit : (units[0] ?? null);
  const unpaid = effectiveUnit === 'none';
  // En bestemt dato giver kun mening, når man søger musik til et arrangement
  const showDate = type === 'request' && department === 'livemusik';
  // Online giver kun mening for undervisning og produktion
  const showOnline = department === 'undervisning' || department === 'produktion';
  const isLive = department === 'livemusik';
  const isTeaching = department === 'undervisning';
  const noteSuggestions = priceNoteSuggestions[dept.key];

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

  async function save(status: ListingStatus = existing?.status ?? 'active') {
    if (!dept) return;
    if (!subcategory) return setError('Vælg en kategori.');
    if (title.trim().length < 3) return setError('Giv opslaget en titel (mindst 3 tegn).');
    let priceValue: number | null = null;
    if (!unpaid && !negotiable) {
      const n = Number(price.replace(/[.\s]/g, '').replace(',', '.'));
      if (!price.trim()) return setError(type === 'offer' ? 'Skriv en pris, eller vælg “Efter aftale”.' : 'Skriv et budget, eller vælg “Efter aftale”.');
      if (!Number.isFinite(n) || n < 0) return setError('Prisen skal være et tal.');
      priceValue = Math.round(n);
    }
    if (showDate && eventDate && !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) return setError('Datoen skal skrives som ÅÅÅÅ-MM-DD.');
    if (showDate && eventDate && eventDate < todayIso()) return setError('Datoen er allerede passeret.');
    if (postal.trim() && !place) return setError('Det postnummer findes ikke.');
    const cleanVideos = videos.map((v) => v.trim()).filter(Boolean);
    if (cleanVideos.some((v) => !isVideoUrl(v))) return setError('Videolinks skal være fra YouTube eller Vimeo.');
    const km = travelKm.trim() ? Number(travelKm) : null;
    if (km !== null && (!Number.isFinite(km) || km < 0 || km > 1000)) return setError('Skriv antal kilometer som et tal.');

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
      online: showOnline ? online : false,
      price_note: !unpaid && priceNote.trim() ? priceNote.trim() : null,
      lesson_minutes: isTeaching ? lessonMinutes : null,
      own_gear: isLive ? ownGear : false,
      gear_needs: isLive && gearNeeds.trim() ? gearNeeds.trim() : null,
      travel_km: isLive && type === 'offer' ? km : null,
      videos: type === 'offer' ? cleanVideos : [],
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
    if (res.error || !res.data) return setError(res.error?.message?.startsWith('Du ') ? res.error.message : 'Kunne ikke gemme opslaget. Prøv igen.');
    // Billeder, der er fjernet under redigering, slettes nu, hvor ændringen er gemt
    if (existing) removeListingImages((existing.images ?? []).filter((u) => !images.includes(u)));
    if (!existing) logEvent('listing_created', { department: dept.key, listingId: res.data.id });
    router.replace({ pathname: '/o/[id]', params: { id: res.data.id } });
  }

  // Forlæng opslaget med 60 dage (søger) eller 6 måneder (tilbyder) – migration 0021
  async function extend() {
    if (!existing) return;
    setBusy(true);
    setError('');
    const { data, error: err } = await supabase.rpc('extend_listing', { listing: existing.id });
    setBusy(false);
    if (err) return setError(err.message?.includes('lukket') ? err.message : 'Kunne ikke forlænge. Prøv igen.');
    setExtended(typeof data === 'string' ? data.slice(0, 10) : '');
  }

  async function remove() {
    if (!existing) return;
    if (!(await confirmAsync('Slet opslaget?', 'Opslaget og dets billeder slettes for altid.'))) return;
    setBusy(true);
    const { error } = await supabase.from('listings').delete().eq('id', existing.id);
    setBusy(false);
    if (error) return setError('Kunne ikke slette. Prøv igen.');
    removeListingImages(existing.images ?? []);
    router.replace('/profil/opslag');
  }

  // Den valgte kategori skal altid kunne ses, også hvis den ligger blandt "flere"
  const subs = showAllSubs || (subcategory && !dept.subs.includes(subcategory)) ? [...dept.subs, ...dept.moreSubs] : dept.subs;
  const priceLabel = type === 'offer' ? 'Pris (kr.)' : 'Budget (kr.)';

  return (
    <View style={styles.form}>
      <Step n={1} title="Hvad vil du?" color={color}>
        <SegmentedTabs
          segments={[
            { key: 'offer', label: dept.form.offer.label },
            { key: 'request', label: dept.form.request.label },
          ]}
          value={type}
          onChange={setType}
          wrap
        />
        <Text variant="small">{text.intro}</Text>
      </Step>

      <Step n={2} title={text.category} color={color}>
        <ChipRow>
          {subs.map((s) => (
            <Chip key={s} label={s} selected={subcategory === s} onPress={() => setSubcategory(s)} color={color} />
          ))}
          <Chip label={showAllSubs ? 'Færre' : `+ ${dept.moreSubs.length} flere`} onPress={() => setShowAllSubs((v) => !v)} color={colors.muted} />
        </ChipRow>
      </Step>

      <Step n={3} title="Fortæl om det" color={color}>
        <Input label="Titel" value={title} onChangeText={setTitle} maxLength={90} placeholder={text.title} />
        <Input label="Beskrivelse" value={description} onChangeText={setDescription} multiline maxLength={4000} placeholder={text.description} />
        <View style={styles.field}>
          <Text variant="label">Genrer (valgfrit)</Text>
          <GenrePicker value={genres} onChange={setGenres} />
        </View>
      </Step>

      <Step n={4} title="Billeder" color={color}>
        <ImagePickerField userId={session.user.id} value={images} onChange={setImages} />
      </Step>

      {type === 'offer' ? (
        <Step n={5} title="Lyd og video" color={color}>
          <Text variant="small">
            Folk vil høre og se, hvad de får. Opslag med video får flere henvendelser. Indsæt links fra YouTube eller Vimeo – de vises som en afspiller på opslaget.
          </Text>
          {videos.map((v, i) => (
            <Input
              key={i}
              label={`Video ${i + 1} (valgfri)`}
              value={v}
              onChangeText={(t) => setVideos((cur) => cur.map((x, j) => (j === i ? t : x)))}
              placeholder="https://youtube.com/watch?v=…"
              autoCapitalize="none"
              autoCorrect={false}
              error={v.trim() && !isVideoUrl(v) ? 'Det ligner ikke et YouTube- eller Vimeo-link.' : undefined}
            />
          ))}
          {videos.length < 3 ? (
            <Pressable onPress={() => setVideos((cur) => [...cur, ''])}>
              <Text variant="mono" style={styles.link}>
                + Tilføj en video mere
              </Text>
            </Pressable>
          ) : null}
          <Pressable onPress={() => router.push('/profil/portefolje')}>
            <Text variant="mono" style={styles.link}>
              Har du lydklip? Læg dem i din portefølje – den vises på din profil →
            </Text>
          </Pressable>
        </Step>
      ) : null}

      <Step n={type === 'offer' ? 6 : 5} title={type === 'offer' ? 'Pris' : 'Budget'} color={color}>
        {unpaid || units.includes('none') ? (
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
            {/* Et klart valg: fast pris eller efter aftale */}
            <SegmentedTabs
              segments={[
                { key: 'fixed', label: type === 'offer' ? 'Fast pris' : 'Fast budget' },
                { key: 'deal', label: 'Efter aftale' },
              ]}
              value={negotiable ? 'deal' : 'fixed'}
              onChange={(k) => setNegotiable(k === 'deal')}
              wrap
            />
            {!negotiable ? (
              <>
                {units.length > 1 && !units.includes('none') ? (
                  <ChipRow>
                    {units.map((u) => (
                      <Chip key={u} label={priceUnitLabel[u]} selected={effectiveUnit === u} onPress={() => setPriceUnit(u)} />
                    ))}
                  </ChipRow>
                ) : null}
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
                {isTeaching ? (
                  <View style={styles.field}>
                    <Text variant="label">Hvor lang er en lektion?</Text>
                    <ChipRow>
                      {[30, 45, 60, 90, 120].map((m) => (
                        <Chip key={m} label={`${m} min.`} selected={lessonMinutes === m} onPress={() => setLessonMinutes(m)} color={color} />
                      ))}
                    </ChipRow>
                  </View>
                ) : null}
                {type === 'offer' ? (
                  <Pressable onPress={() => setPriceFrom((v) => !v)} style={styles.check}>
                    <View style={[styles.box, priceFrom && styles.boxOn]}>{priceFrom ? <Text style={styles.boxMark}>✓</Text> : null}</View>
                    <Text variant="small">Prisen kan variere – vis den som “fra”-pris (valgfrit)</Text>
                  </Pressable>
                ) : null}
              </>
            ) : null}
            <Input
              label={negotiable ? 'Hvad afhænger prisen af?' : 'Beskriv prisen (valgfrit)'}
              value={priceNote}
              onChangeText={setPriceNote}
              maxLength={300}
              multiline={dept.key === 'produktion'}
              placeholder={noteSuggestions[0]}
            />
            {noteSuggestions.length > 1 ? (
              <View style={styles.field}>
                <Text variant="small">Forslag – tryk for at bruge:</Text>
                <ChipRow>
                  {noteSuggestions.map((sug) => (
                    <Chip key={sug} label={sug} onPress={() => setPriceNote(sug)} color={colors.muted} />
                  ))}
                </ChipRow>
              </View>
            ) : null}
            <Text variant="small">I aftaler selv det endelige antal og betaling med hinanden.</Text>
          </>
        )}
      </Step>

      {isLive ? (
        <Step n={type === 'offer' ? 7 : 6} title="Udstyr og kørsel" color={color}>
          <Pressable onPress={() => setOwnGear((v) => !v)} style={styles.check}>
            <View style={[styles.box, ownGear && styles.boxOn]}>{ownGear ? <Text style={styles.boxMark}>✓</Text> : null}</View>
            <Text>{type === 'offer' ? 'Jeg medbringer eget lydanlæg' : 'Musikerne skal selv medbringe lydanlæg'}</Text>
          </Pressable>
          <Input
            label={type === 'offer' ? 'Hvad har du brug for på stedet? (valgfrit)' : 'Hvad er der på stedet? (valgfrit)'}
            value={gearNeeds}
            onChangeText={setGearNeeds}
            maxLength={500}
            multiline
            placeholder={type === 'offer' ? 'Fx 2 stik med strøm, en scene på mindst 3×2 m, lydprøve 1 time før' : 'Fx scene og strøm, men intet lydanlæg. Plads til 4 musikere.'}
          />
          {type === 'offer' ? (
            <View style={styles.priceRow}>
              <View style={styles.flex}>
                <Input
                  label="Hvor langt vil du køre? (valgfrit)"
                  value={travelKm}
                  onChangeText={(t) => setTravelKm(t.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                  placeholder="Fx 50"
                  hint="Kilometer fra dit postnummer"
                />
              </View>
            </View>
          ) : null}
        </Step>
      ) : null}

      <Step n={(type === 'offer' ? 7 : 6) + (isLive ? 1 : 0)} title={showDate ? 'Hvor og hvornår' : 'Hvor'} color={color}>
        <Input
          label="Postnummer"
          value={postal}
          onChangeText={onPostalChange}
          keyboardType="number-pad"
          maxLength={4}
          placeholder="Fx 8000"
          hint={place ? `${place.city} · ${place.region}` : 'Tomt = hele landet.'}
          error={/^\d{4}$/.test(postal.trim()) && !place ? 'Det postnummer findes ikke.' : undefined}
        />
        {showOnline ? (
          <ChipRow>
            <Chip label="Kan foregå online" selected={online} onPress={() => setOnline((v) => !v)} />
          </ChipRow>
        ) : null}
        {showDate ? <DateField label="Dato for arrangementet (hvis der er en)" value={eventDate} onChange={setEventDate} /> : null}
        {type === 'request' ? (
          <Text variant="small">
            {showDate
              ? 'Opslaget lukker af sig selv dagen efter datoen – eller efter 60 dage, hvis der ikke er nogen dato.'
              : 'Opslaget lukker af sig selv efter 60 dage. Du får en mail, før det sker, og kan forlænge det.'}
          </Text>
        ) : null}
      </Step>

      {existing?.expires_at || extended ? (
        <Text variant="small">
          {extended
            ? `✓ Forlænget – opslaget ligger nu til ${formatDateDa(extended)}.`
            : `Opslaget udløber ${formatDateDa(existing!.expires_at!.slice(0, 10))}. Du får en mail 3 dage før.`}
        </Text>
      ) : (
        <Text variant="small">{type === 'offer' ? 'Opslaget ligger i 6 måneder ad gangen. Du får en mail, før det udløber, og kan forlænge det.' : ''}</Text>
      )}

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
              <>
                <Button title="Forlæng opslaget" variant="ghost" onPress={extend} disabled={busy} />
                <Button title="Sæt på pause" variant="ghost" onPress={() => save('paused')} disabled={busy} />
              </>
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

function removeListingImages(urls: string[]) {
  for (const u of urls) {
    const path = pathFromPublicUrl('listing-media', u);
    if (path) removeFile('listing-media', path).catch(() => {});
  }
}

function Step({ n, title, color, children }: { n: number; title: string; color: string; children: React.ReactNode }) {
  return (
    <View style={styles.step}>
      <View style={styles.stepHead}>
        <View style={[styles.stepNo, { backgroundColor: color }]}>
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

const styles = StyleSheet.create({
  flex: { flex: 1 },
  form: { gap: 28 },
  step: { gap: 12 },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepNo: { width: 26, height: 26, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  stepBody: { gap: 14, paddingLeft: 36 },
  field: { gap: 8 },
  priceRow: { flexDirection: 'row', gap: 16, maxWidth: 320 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  delete: { textDecorationLine: 'underline', marginLeft: 8 },
  link: { textDecorationLine: 'underline', color: colors.accent },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  box: { width: 22, height: 22, borderWidth: border, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.ink },
  boxMark: { color: colors.paper, fontFamily: fonts.bold, fontSize: 13, lineHeight: 15 },
});

// Forslag til prisbeskrivelse pr. afdeling – det første bruges som eksempel i feltet
const priceNoteSuggestions: Record<DepartmentKey, string[]> = {
  undervisning: ['Første lektion halv pris', 'Rabat ved 10 lektioner', 'Prisen er inkl. noder og materialer'],
  livemusik: ['Inkl. 2 × 45 min. musik', 'Kørsel over 50 km: 3 kr. pr. km', 'Pris for solo – duo og band efter aftale'],
  produktion: [
    'Fx 500 kr. pr. mix, 1.500 kr. for mix og master af en EP',
    'Beats fra 800 kr. – eksklusive rettigheder efter aftale',
    'Prisen afhænger af antal spor og hvor meget der skal rettes',
    'Inkl. 2 rettelser – derefter 300 kr. pr. time',
  ],
  band: ['Honorar pr. koncert', 'Ulønnet øv – betalte koncerter deles ligeligt'],
};
