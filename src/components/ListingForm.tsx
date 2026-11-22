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
import { isMusicUrl } from '@/lib/music';
import { isVideoUrl } from '@/lib/video';

import { DateField } from './DateField';
import { GenrePicker } from './GenrePicker';
import { Input } from './Input';
import { SegmentedTabs } from './SegmentedTabs';
import { Text } from './Text';

type ErrorField = 'category' | 'date' | 'title' | 'videos' | 'price' | 'gear' | 'place';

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
  // En eller flere kategorier (op til 5) – den første er hovedkategorien
  const [subcategories, setSubcategories] = useState<string[]>(
    existing?.subcategories?.length ? existing.subcategories : existing?.subcategory ? [existing.subcategory] : [],
  );
  const subcategory = subcategories[0] ?? null;
  function toggleSub(s: string) {
    setSubcategories((all) => (all.includes(s) ? all.filter((x) => x !== s) : all.length >= 5 ? all : [...all, s]));
  }
  const [showAllSubs, setShowAllSubs] = useState(false);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [genres, setGenres] = useState<string[]>(existing?.genres ?? []);
  const [images, setImages] = useState<string[]>(existing?.images ?? []);
  const [priceUnit, setPriceUnit] = useState<PriceUnit | null>(existing?.price_unit ?? null);
  const [unitLabel, setUnitLabel] = useState(existing?.price_unit_label ?? '');
  // Band: fast medlem, enkelt job (vikar) eller begge dele
  const [commitment, setCommitment] = useState<'fast' | 'job' | 'begge'>(existing?.commitment ?? 'begge');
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
  const [error, setErrorText] = useState('');
  // Hvilket trin fejlen hører til – beskeden vises også dér, så man kan se, hvad der mangler
  const [errorAt, setErrorAt] = useState<ErrorField | null>(null);
  const setError = (msg: string, at: ErrorField | null = null) => {
    setErrorText(msg);
    setErrorAt(msg ? at : null);
  };
  const [busy, setBusy] = useState(false);
  const [extended, setExtended] = useState<string | null>(null);
  const lookup = useRef(0);

  const dept = department ? departmentByKey[department] : null;
  if (!session || !dept) return null;
  const text = dept.form[type];
  const color = dept.color;
  // Afdelingens enheder + egen enhed (fx "pr. EP") – undtagen hvor man kun vælger mellem betaling og ingen
  const units: PriceUnit[] = dept ? (dept.priceUnits.includes('none') ? dept.priceUnits : [...dept.priceUnits, 'custom']) : [];
  const effectiveUnit: PriceUnit | null = priceUnit && units.includes(priceUnit) ? priceUnit : (units[0] ?? null);
  const unpaid = effectiveUnit === 'none';
  // En bestemt dato giver kun mening, når man søger musik til et arrangement
  const showDate = type === 'request' && department === 'livemusik';
  // Online giver kun mening for undervisning og produktion
  const showOnline = department === 'undervisning' || department === 'produktion';
  const isLive = department === 'livemusik';
  const isTeaching = department === 'undervisning';
  const isBand = department === 'band';
  // Video: dem der tilbyder noget – og bands, der søger en musiker (de vil gerne høre bandet)
  const showVideos = type === 'offer' || isBand;
  // Forslag til prisbeskrivelsen afhænger af, om man tilbyder eller søger, og om prisen aftales
  const noteSuggestions = priceHints(dept.key, subcategories, effectiveUnit ?? null, type, negotiable);
  const fieldError = (at: ErrorField) => (errorAt === at && error ? <FieldError text={error} /> : null);
  // Trinene nummereres i den rækkefølge, de vises
  let stepNo = 0;
  const next = () => ++stepNo;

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
    if (!subcategory) return setError('Vælg en kategori.', 'category');
    if (title.trim().length < 3) return setError('Giv opslaget en titel (mindst 3 tegn).', 'title');
    let priceValue: number | null = null;
    if (effectiveUnit === 'custom' && !negotiable && !unitLabel.trim()) return setError('Skriv, hvad prisen gælder for – fx EP eller album.', 'price');
    if (!unpaid && !negotiable) {
      const n = Number(price.replace(/[.\s]/g, '').replace(',', '.'));
      if (!price.trim()) return setError(type === 'offer' ? 'Skriv en pris, eller vælg “Prisen aftales”.' : 'Skriv et budget, eller vælg “Budgettet aftales”.', 'price');
      if (!Number.isFinite(n) || n < 0) return setError('Prisen skal være et tal.', 'price');
      priceValue = Math.round(n);
    }
    if (showDate && eventDate && !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) return setError('Datoen skal skrives som ÅÅÅÅ-MM-DD.', 'date');
    if (showDate && eventDate && eventDate < todayIso()) return setError('Datoen er allerede passeret.', 'date');
    if (postal.trim() && !place) return setError('Det postnummer findes ikke.', 'place');
    const cleanVideos = videos.map((v) => v.trim()).filter(Boolean);
    if (cleanVideos.some((v) => !isVideoUrl(v) && !isMusicUrl(v))) return setError('Links skal være fra SoundCloud, Spotify, YouTube eller Vimeo.', 'videos');
    const km = travelKm.trim() ? Number(travelKm) : null;
    if (km !== null && (!Number.isFinite(km) || km < 0 || km > 1000)) return setError('Skriv antal kilometer som et tal.', 'gear');

    const row = {
      type,
      department: dept.key,
      subcategory,
      subcategories,
      commitment: department === 'band' ? commitment : null,
      title: title.trim(),
      description: description.trim(),
      genres,
      images,
      price: priceValue,
      price_unit: effectiveUnit ?? 'none',
      price_unit_label: effectiveUnit === 'custom' && unitLabel.trim() ? unitLabel.trim().replace(/^pr\.?\s*/i, '') : null,
      price_from: type === 'offer' && !unpaid && !negotiable ? priceFrom : false,
      event_date: showDate && eventDate ? eventDate : null,
      online: showOnline ? online : false,
      price_note: !unpaid && priceNote.trim() ? priceNote.trim() : null,
      lesson_minutes: isTeaching ? lessonMinutes : null,
      own_gear: isLive ? ownGear : false,
      gear_needs: isLive && gearNeeds.trim() ? gearNeeds.trim() : null,
      travel_km: isLive && type === 'offer' ? km : null,
      videos: showVideos ? cleanVideos : [],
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
  const subs = showAllSubs || subcategories.some((s) => !dept.subs.includes(s)) ? [...dept.subs, ...dept.moreSubs] : dept.subs;
  const priceLabel = type === 'offer' ? 'Pris (kr.)' : 'Budget (kr.)';

  return (
    <View style={styles.form}>
      <Step n={next()} title="Hvad vil du?" color={color}>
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

      <Step n={next()} title={text.category} color={color}>
        <ChipRow>
          {subs.map((s) => (
            <Chip key={s} label={s} selected={subcategories.includes(s)} onPress={() => toggleSub(s)} color={color} />
          ))}
          <Chip label={showAllSubs ? 'Færre' : `+ ${dept.moreSubs.length} flere`} onPress={() => setShowAllSubs((v) => !v)} color={colors.muted} />
        </ChipRow>
        <Text variant="small">
          {subcategories.length > 1
            ? `Hovedkategori: ${subcategories[0]}. Opslaget vises under alle ${subcategories.length}.`
            : 'Vælg en eller flere – op til 5.'}
        </Text>
        {fieldError('category')}
      </Step>

      {/* Band: er det fast, eller bare til et enkelt job? */}
      {isBand ? (
        <Step n={next()} title={type === 'offer' ? 'Hvad er du åben for?' : 'Fast eller til et enkelt job?'} color={color}>
          <SegmentedTabs
            segments={[
              { key: 'fast', label: 'Fast medlem' },
              { key: 'job', label: 'Til et enkelt job' },
              { key: 'begge', label: 'Begge dele' },
            ]}
            value={commitment}
            onChange={setCommitment}
            wrap
          />
          <Text variant="small">
            {commitment === 'job'
              ? type === 'offer'
                ? 'Du kan hyres til enkelte koncerter, bryllupper eller indspilninger.'
                : 'Fx en vikar til én koncert, et bryllup eller en indspilning.'
              : commitment === 'fast'
                ? type === 'offer'
                  ? 'Du leder efter et band at være fast med i.'
                  : 'I leder efter et nyt medlem, der skal være med fast.'
                : 'Både som fast medlem og til enkelte jobs.'}
          </Text>
        </Step>
      ) : null}

      {/* Når man søger musik til et arrangement, er datoen det vigtigste – derfor tidligt */}
      {showDate ? (
        <Step n={next()} title="Hvornår er arrangementet?" color={color}>
          <DateField label="Dato (hvis den ligger fast)" value={eventDate} onChange={setEventDate} optional />
          <Text variant="small">Opslaget lukker af sig selv dagen efter datoen – eller efter 60 dage, hvis der ikke er nogen dato.</Text>
          {fieldError('date')}
        </Step>
      ) : null}

      <Step n={next()} title="Fortæl om det" color={color}>
        <Input label="Titel" value={title} onChangeText={setTitle} maxLength={90} placeholder={text.title} />
        {fieldError('title')}
        <Input label="Beskrivelse" value={description} onChangeText={setDescription} multiline maxLength={4000} placeholder={text.description} />
        <View style={styles.field}>
          <Text variant="label">Genrer (valgfrit)</Text>
          <GenrePicker value={genres} onChange={setGenres} />
        </View>
      </Step>

      <Step n={next()} title="Billeder (valgfrit)" color={color}>
        <ImagePickerField userId={session.user.id} value={images} onChange={setImages} />
      </Step>

      {showVideos ? (
        <Step n={next()} title={type === 'offer' ? 'Lyd og video' : 'Vis jeres lyd (valgfrit)'} color={color}>
          <Text variant="small">
            {type === 'offer'
              ? 'Folk vil høre og se, hvad de får. Indsæt links fra SoundCloud, Spotify, YouTube eller Vimeo – de vises som en afspiller på opslaget.'
              : 'Musikere vil gerne høre, hvad I spiller, før de skriver. Indsæt links fra SoundCloud, Spotify, YouTube eller Vimeo – de vises som en afspiller på opslaget.'}
          </Text>
          {videos.map((v, i) => (
            <Input
              key={i}
              label={`Link ${i + 1} (valgfri)`}
              value={v}
              onChangeText={(t) => setVideos((cur) => cur.map((x, j) => (j === i ? t : x)))}
              placeholder="SoundCloud-, Spotify- eller YouTube-link"
              autoCapitalize="none"
              autoCorrect={false}
              error={v.trim() && !isVideoUrl(v) && !isMusicUrl(v) ? 'Det ligner ikke et link fra SoundCloud, Spotify, YouTube eller Vimeo.' : undefined}
            />
          ))}
          {videos.length < 3 ? (
            <Pressable onPress={() => setVideos((cur) => [...cur, ''])}>
              <Text variant="mono" style={styles.link}>
                + Tilføj et link mere
              </Text>
            </Pressable>
          ) : null}
          {type === 'offer' || isBand ? (
            <Pressable onPress={() => router.push('/guide/lyd')}>
              <Text variant="mono" style={styles.link}>
                Har du ikke et link endnu? Se, hvordan du lægger musik på SoundCloud →
              </Text>
            </Pressable>
          ) : null}
          {fieldError('videos')}
        </Step>
      ) : null}

      <Step n={next()} title={isBand ? 'Betaling' : type === 'offer' ? 'Pris' : 'Budget'} color={color}>
        {unpaid || units.includes('none') ? (
          <ChipRow>
            {units.map((u) => (
              <Chip key={u} label={u === 'none' ? 'Ingen betaling' : priceUnitLabel[u]} selected={effectiveUnit === u} onPress={() => setPriceUnit(u)} />
            ))}
          </ChipRow>
        ) : null}
        {unpaid ? (
          <Text variant="small">Ingen betaling – fx et bandmedlem eller et fællesprojekt.</Text>
        ) : (
          <>
            {/* Et klart valg: skriv en pris, eller lad den blive aftalt i beskeder */}
            <SegmentedTabs
              segments={[
                { key: 'fixed', label: type === 'offer' ? 'Skriv en pris' : 'Skriv et budget' },
                { key: 'deal', label: type === 'offer' ? 'Prisen aftales' : 'Budgettet aftales' },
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
                      <Chip key={u} label={u === 'custom' ? 'Andet …' : priceUnitLabel[u]} selected={effectiveUnit === u} onPress={() => setPriceUnit(u)} />
                    ))}
                  </ChipRow>
                ) : null}
                {effectiveUnit === 'custom' ? (
                  <Input
                    label="Prisen gælder pr. …"
                    value={unitLabel}
                    onChangeText={setUnitLabel}
                    maxLength={30}
                    placeholder={dept.key === 'produktion' ? 'Fx EP, album eller mix' : dept.key === 'undervisning' ? 'Fx måned eller forløb' : 'Fx sæt eller weekend'}
                  />
                ) : null}
                <View style={styles.priceRow}>
                  <View style={styles.flex}>
                    <Input
                      label={priceLabel}
                      value={price}
                      onChangeText={(t) => setPrice(t.replace(/[^0-9]/g, ''))}
                      keyboardType="number-pad"
                      placeholder="Fx 450"
                      hint={effectiveUnit === 'custom' ? (unitLabel.trim() ? `pr. ${unitLabel.trim()}` : 'Skriv, hvad prisen gælder for') : effectiveUnit && effectiveUnit !== 'fixed' ? priceUnitLabel[effectiveUnit] : 'Samlet pris'}
                    />
                  </View>
                </View>
                {type === 'offer' ? (
                  <Pressable onPress={() => setPriceFrom((v) => !v)} style={styles.check}>
                    <View style={[styles.box, priceFrom && styles.boxOn]}>{priceFrom ? <Text style={styles.boxMark}>✓</Text> : null}</View>
                    <Text variant="small">Prisen kan variere – vis den som “fra”-pris (valgfrit)</Text>
                  </Pressable>
                ) : null}
              </>
            ) : (
              <Text variant="small">{type === 'offer' ? 'Der står “Pris aftales” på opslaget.' : 'Der står “Budget aftales” på opslaget.'}</Text>
            )}
            {fieldError('price')}
            <Input
              label={
                type === 'offer'
                  ? negotiable
                    ? 'Hvad afhænger prisen af? (valgfrit)'
                    : 'Beskriv prisen (valgfrit)'
                  : negotiable
                    ? 'Hvad afhænger budgettet af? (valgfrit)'
                    : 'Beskriv budgettet (valgfrit)'
              }
              value={priceNote}
              onChangeText={setPriceNote}
              maxLength={300}
              multiline={dept.key === 'produktion'}
              placeholder={noteSuggestions.length ? `Fx “${noteSuggestions.slice(0, 2).join('. ')}”` : undefined}
            />
            {noteSuggestions.length ? (
              <View style={styles.field}>
                <Text variant="small">Tryk for at tilføje – tryk igen for at fjerne:</Text>
                <ChipRow>
                  {noteSuggestions.map((sug) => {
                    const on = priceNote.includes(sug);
                    return (
                      <Chip
                        key={sug}
                        label={on ? `✓ ${sug}` : `+ ${sug}`}
                        selected={on}
                        onPress={() => setPriceNote(on ? removePhrase(priceNote, sug) : addPhrase(priceNote, sug))}
                        color={colors.muted}
                      />
                    );
                  })}
                </ChipRow>
              </View>
            ) : null}
          </>
        )}
        {/* Lektionens længde er nyttig, uanset om prisen står der eller aftales */}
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
        {!unpaid ? (
          <Text variant="small">
            {isTeaching ? 'I aftaler selv antal lektioner og betaling med hinanden.' : 'I aftaler selv den endelige pris og betaling med hinanden.'}
          </Text>
        ) : null}
      </Step>

      {isLive ? (
        <Step n={next()} title={type === 'offer' ? 'Udstyr og kørsel' : 'Udstyr'} color={color}>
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
          {fieldError('gear')}
        </Step>
      ) : null}

      <Step n={next()} title="Hvor" color={color}>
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
        {type === 'request' && !showDate ? (
          <Text variant="small">Opslaget lukker af sig selv efter 60 dage. Du får en mail, før det sker, og kan forlænge det.</Text>
        ) : null}
        {fieldError('place')}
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

function FieldError({ text }: { text: string }) {
  return (
    <Text variant="mono" color={colors.danger}>
      → {text}
    </Text>
  );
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

// ---------- Forslag til prisbeskrivelsen ----------
// Korte byggeklodser, der passer til det, man har valgt – et tryk tilføjer dem til teksten.

const addPhrase = (text: string, p: string) => {
  const t = text.trim().replace(/[.,;]$/, '');
  return t ? `${t}. ${p}` : p;
};
const removePhrase = (text: string, p: string) =>
  text
    .split(/\.\s*/)
    .map((x) => x.trim())
    .filter((x) => x && x !== p)
    .join('. ');

function priceHints(dept: DepartmentKey, subs: string[], unit: string | null, type: 'offer' | 'request', negotiable: boolean): string[] {
  const has = (...names: string[]) => subs.some((s) => names.includes(s));
  const out: string[] = [];

  if (dept === 'undervisning') {
    if (type === 'offer') {
      out.push('Første lektion halv pris', 'Rabat ved 10 lektioner', 'Samme pris online');
      if (has('Sang', 'Klaver', 'Guitar')) out.push('Noder og materialer er med');
      if (has('Produktion')) out.push('Brug dit eget program');
    } else {
      out.push('Gerne et forløb', 'Gerne online', 'Begynder');
    }
  }

  if (dept === 'livemusik') {
    const dj = has('DJ');
    const tech = has('Lydtekniker');
    if (type === 'offer') {
      if (dj) out.push('Lyd og lys er med', 'Spiller op til 5 timer', 'Tillæg efter kl. 02');
      else if (tech) out.push('Eget udstyr er med', 'Opsætning og nedtagning er med');
      else out.push(unit === 'hour' ? 'Minimum 2 timer' : '3 × 45 min. musik', 'Lydanlæg er med', 'Tillæg efter midnat');
      out.push('Kørsel betales ekstra');
    } else {
      out.push(dj ? 'Ca. 5 timers musik' : 'Ca. 3 timers musik', 'Lydanlæg findes på stedet', 'Inkl. kørsel');
    }
  }

  if (dept === 'produktion') {
    if (has('Mix & master')) out.push('2 rettelser er med', 'Levering inden for 7 dage', 'Mix og master af én sang');
    if (has('Beats & produktion')) out.push('Ikke-eksklusive rettigheder', 'Eksklusive rettigheder efter aftale', 'Trackouts er med');
    if (has('Sangskrivning')) out.push('Rettigheder deles efter aftale', 'Tekst og melodi');
    if (has('Indspilning & studie')) out.push('Studietid inkl. tekniker');
    if (has('Vokalproduktion & tuning')) out.push('Tuning og redigering af vokal');
    if (!out.length) out.push('2 rettelser er med', 'Levering inden for 7 dage');
    if (unit === 'hour') out.push('Minimum 2 timer');
  }

  if (dept === 'band') {
    out.push('Øvning er uden betaling', 'Honorar deles ligeligt', 'Honorar pr. koncert');
  }

  // Når prisen aftales: hvad afhænger den af?
  if (negotiable) {
    const by: Record<DepartmentKey, string[]> = {
      undervisning: ['Afhænger af niveau', 'Afhænger af antal lektioner'],
      livemusik: ['Afhænger af antal timer', 'Afhænger af afstand', 'Afhænger af antal musikere'],
      produktion: ['Afhænger af antal spor', 'Afhænger af deadline'],
      band: ['Afhænger af antal koncerter'],
    };
    return [...by[dept], ...out].slice(0, 6);
  }
  return out.slice(0, 6);
}
