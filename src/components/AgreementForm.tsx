import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import type { DepartmentKey, PriceUnit } from '@/constants/departments';
import { border, colors, fonts } from '@/constants/theme';
import {
  acceptOffer,
  agreementError,
  counterAgreement,
  describeChanges,
  durationText,
  isWeekly,
  lessonSlots,
  lessonsText,
  priceText,
  proposeAgreement,
  proposeChange,
  roleLine,
  whenText,
  type AgreementLike, type CustomLesson, type PaymentPlan } from '@/lib/agreements';
import { fetchMyBusy, fetchOtherBusyDates, myClashes, myDay, timesOverlap, type Busy } from '@/lib/busy';
import { addDaysIso, formatDateDa, todayIso } from '@/lib/dates';

import {
  cancelOptions,
  defaultChecklist,
  defaultDeliveries,
  includedOptions,
  playtimeOptions,
  seriesWords,
  setAgreementExtras,
  type AgreementExtra,
  type DeliveryDraft,
} from '@/lib/agreementExtras';
import type { Agreement } from '@/lib/types';

import { Button } from './Button';
import { Chip, ChipRow } from './Chip';
import { DateField } from './DateField';
import { Input } from './Input';
import { SegmentedTabs } from './SegmentedTabs';
import { Text } from './Text';
import { ME_COLOR, OTHER_COLOR } from './WhoDot';

const kr = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 1 });

export type AgreementDefaults = {
  role?: 'seller' | 'buyer';
  title?: string;
  /** Samlet pris for aftalen (ved et tilbud: tilbuddets pris) */
  price?: number | null;
  date?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  lessons?: number;
  plan?: PaymentPlan;
  /** Egen dato og tid til hver lektion (i stedet for samme tid hver uge) */
  customLessons?: CustomLesson[] | null;
  description?: string;
  /** Afdelingens felter, leveringer og tjekliste (migration 0031) */
  extra?: AgreementExtra;
  deliveries?: DeliveryDraft[];
  checklist?: string[];
  /** Hvad formularen gør: nyt forslag, acceptér et tilbud eller foreslå en ændring */
  mode?:
    | { kind: 'new' }
    | { kind: 'offer'; offerId: string }
    | { kind: 'counter'; agreementId: string }
    /** Ændring af en aftale, der er på plads */
    | { kind: 'change'; agreementId: string };
};

/** Det, aftalen kan udfyldes ud fra, når samtalen handler om et opslag */
export type ListingContext = {
  /** Fx "450 kr. pr. lektion (60 min.)" */
  priceText: string;
  /** Pris pr. enhed (lektion, time, show …) eller samlet pris; null = aftales */
  unitPrice: number | null;
  /** Enheden prisen gælder for */
  unit: PriceUnit | null;
  department: DepartmentKey;
  /** Min rolle udledt af opslaget */
  myRole: 'seller' | 'buyer';
  /** Det fra opslaget, der hører med i aftalen (prisbeskrivelse, udstyr, lektionslængde) */
  details: string;
};

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** Varighed i timer – sluttid før starttid betyder næste dag */
function durationHours(start: string, end: string): number {
  let d = toMin(end) - toMin(start);
  if (d <= 0) d += 24 * 60;
  return d / 60;
}

const hourChips = [1, 2, 3, 4, 5, 6];
/** Blå = mig, gul = den anden – samme som i resten af samtalen */
const ME = ME_COLOR;
const OTHER = OTHER_COLOR;
const isoRe = /^\d{4}-\d{2}-\d{2}$/;

const hm = (t: string | null) => (t ? t.slice(0, 5) : '');

/** Lektion 1 + én om ugen med samme tid – lektioner i `keep` (selv rettet) beholdes */
function weeklyFrom(all: CustomLesson[], n: number, keep: Set<number>, anchor = 0): CustomLesson[] {
  const first = all[anchor] ?? { date: '', startTime: null, endTime: null };
  return Array.from({ length: n }, (_, i) => {
    // Lektioner før ankeret (afholdte) og ankeret selv bliver stående
    if (i <= anchor) return all[i] ?? first;
    if (keep.has(i) && all[i]) return all[i]!;
    return { date: isoRe.test(first.date) ? addDaysIso(first.date, (i - anchor) * 7) : '', startTime: first.startTime, endTime: first.endTime };
  });
}

/** Gør listen n lang: behold det, der står, og fyld op med "en uge efter den forrige" og samme tid */
function fillSlots(existing: CustomLesson[], n: number, firstDate: string, start: string, end: string): CustomLesson[] {
  const out: CustomLesson[] = existing.slice(0, n);
  while (out.length < n) {
    const prev = out[out.length - 1];
    const base = prev?.date ?? firstDate;
    out.push({
      date: isoRe.test(base) ? (prev ? addDaysIso(base, 7) : base) : '',
      startTime: prev ? prev.startTime : start || null,
      endTime: prev ? prev.endTime : end || null,
    });
  }
  return out;
}

// Formular til at foreslå en aftale fra en samtale
export function AgreementForm({
  conversationId,
  defaults,
  listing,
  otherId,
  otherName,
  onDone,
  onCancel,
  current,
}: {
  conversationId: string;
  defaults?: AgreementDefaults;
  listing?: ListingContext | null;
  /** Til advarsler om dobbeltbooking */
  me: string;
  otherId?: string | null;
  /** Den andens navn – til "Maja er optaget …" */
  otherName?: string;
  /** Kaldes med id på den nye aftale */
  onDone: (newId?: string) => void;
  /** Ændring/modforslag: aftalen, som den er nu – vises øverst og sammenlignes med */
  current?: Agreement | null;
  onCancel: () => void;
}) {
  const mode = defaults?.mode ?? { kind: 'new' };
  const dept = listing?.department ?? null;
  const isTeaching = dept === 'undervisning';
  // Forløb med flere gange: lektioner i undervisning, faste øvegange i band
  const series = isTeaching || dept === 'band';
  const W = seriesWords(dept);
  // Ved et accepteret tilbud er tilbuddets pris udgangspunktet for én enhed
  const unitPrice = mode.kind === 'offer' ? (defaults?.price ?? null) : (listing?.unitPrice ?? null);
  // Timepris er et valg – som standard gælder prisen hele arrangementet
  const canHourly = !isTeaching && (listing?.unit === 'hour' || dept === 'livemusik' || dept === 'produktion');
  const [byHours, setByHours] = useState(false);
  const hourly = canHourly && byHours;

  const [role, setRole] = useState<'seller' | 'buyer'>(listing?.myRole ?? defaults?.role ?? 'seller');
  const [title, setTitle] = useState(defaults?.title ?? '');
  const [lessons, setLessons] = useState(defaults?.lessons ?? 1);
  // Undervisning: betal løbende er standard – det skal føles let at komme i gang
  const [plan, setPlan] = useState<PaymentPlan>(defaults?.plan ?? (isTeaching ? 'per_lesson' : 'total'));
  const perLesson = isTeaching && lessons > 1 && plan === 'per_lesson';
  const [hours, setHours] = useState<number | null>(null);
  // Feltet viser pris pr. lektion, når der betales løbende – ellers den samlede pris
  const [price, setPrice] = useState(() => {
    // Ved ændringsforslag og "Book flere lektioner" er prisen allerede aftalt
    const given = mode.kind !== 'offer' ? (defaults?.price ?? null) : null;
    if (given != null) {
      const n = defaults?.lessons ?? 1;
      return String(defaults?.plan === 'per_lesson' && n > 1 ? Math.round(given / n) : given);
    }
    return unitPrice != null ? String(unitPrice) : '';
  });
  const [priceTouched, setPriceTouched] = useState(mode.kind !== 'offer' && defaults?.price != null);
  const [date, setDate] = useState(defaults?.date ?? '');
  const [startTime, setStartTime] = useState(defaults?.startTime?.slice(0, 5) ?? '');
  const [endTime, setEndTime] = useState(defaults?.endTime?.slice(0, 5) ?? '');
  // Det, opslaget siger om prisen og udstyret, kommer med i aftalen – så I er enige om, hvad der er med
  // Flere lektioner: samme dag og tid hver uge – eller egen dato og tid til hver lektion
  const [slots, setSlots] = useState<CustomLesson[]>(() =>
    defaults?.customLessons?.length
      ? defaults.customLessons
      : fillSlots([], defaults?.lessons ?? 1, defaults?.date ?? '', defaults?.startTime?.slice(0, 5) ?? '', defaults?.endTime?.slice(0, 5) ?? ''),
  );
  // Lektioner, man selv har rettet – de følger ikke med, når lektion 1 ændres
  // Ved ændring midt i et forløb: lektioner, der allerede er afholdt, kan ikke flyttes – de følger med uændret
  const [locked] = useState<Set<number>>(() => {
    const today = todayIso();
    return new Set((defaults?.customLessons ?? []).map((l, i) => (isoRe.test(l.date) && l.date < today ? i : -1)).filter((i) => i >= 0));
  });
  // "Samme tid hver uge" regnes fra den første lektion, der ikke er afholdt
  const anchor = locked.size;
  const [touched, setTouched] = useState<Set<number>>(() => {
    // Fra en eksisterende aftale: kun lektioner, der afviger fra "samme tid hver uge", tæller som rettet
    const given = defaults?.customLessons ?? [];
    const today = todayIso();
    const a = given.filter((l) => l.date < today).length;
    const weekly = weeklyFrom(given, given.length, new Set(), a);
    return new Set(
      given
        .map((l, i) => (i > a && (l.date !== weekly[i]?.date || hm(l.startTime) !== hm(weekly[i]?.startTime ?? null) || hm(l.endTime) !== hm(weekly[i]?.endTime ?? null)) ? i : -1))
        .filter((i) => i > a),
    );
  });
  const custom = series && lessons > 1;
  // 'weekly' = vælg første lektion, resten lægges automatisk uge for uge (kan rettes enkeltvis). 'manual' = vælg selv for hver lektion
  const [schedule, setSchedule] = useState<'weekly' | 'manual'>('weekly');
  const [extra, setExtra] = useState<AgreementExtra>(
    () => defaults?.extra ?? (dept === 'produktion' ? { revisions: 2, paySplit: 'half' } : dept === 'band' && mode.kind === 'new' ? { trial: false } : {}),
  );
  const setX = (patch: Partial<AgreementExtra>) => setExtra((e) => ({ ...e, ...patch }));
  const [deliveries, setDeliveries] = useState<DeliveryDraft[]>(() => defaults?.deliveries ?? (dept === 'produktion' ? defaultDeliveries() : []));
  const [checklist, setChecklist] = useState<string[]>(() => defaults?.checklist ?? defaultChecklist(dept));
  const [newItem, setNewItem] = useState('');
  const [description, setDescription] = useState(defaults?.description ?? (mode.kind === 'counter' ? '' : (listing?.details ?? '')));
  const [warnings, setWarnings] = useState<string[]>([]);
  // Hvornår er jeg og den anden optaget? Vises, mens man vælger – før forslaget sendes
  const [myBusy, setMyBusy] = useState<Busy[]>([]);
  const [otherDates, setOtherDates] = useState<Set<string>>(new Set());
  const otherFirst = (otherName ?? '').split(' ')[0] || 'Den anden';
  const ignoreId = mode.kind === 'counter' || mode.kind === 'change' ? mode.agreementId : undefined;
  const currentReplaces = current?.replaces ?? null;
  useEffect(() => {
    let active = true;
    // Aftalen, man ændrer (og den, et ændringsforslag erstatter), står ikke i vejen
    fetchMyBusy([ignoreId, currentReplaces]).then((b) => active && setMyBusy(b));
    if (otherId) fetchOtherBusyDates(otherId, ignoreId).then((d) => active && setOtherDates(new Set(d)));
    return () => {
      active = false;
    };
  }, [otherId, ignoreId, currentReplaces]);
  const marks = useMemo(
    () => [
      { dates: new Set(myBusy.map((b) => b.date)), color: ME, label: 'Du har noget den dag' },
      { dates: otherDates, color: OTHER, label: `${otherFirst} har noget den dag` },
    ],
    [otherDates, myBusy, otherFirst],
  );
  // Mine egne aftaler kan jeg se tidspunkt på – den andens kun som "andre aftaler den dag"
  const notesFor = (d: string, s: string | null, e: string | null) => (isoRe.test(d) ? myClashes(d, s, e, myBusy) : []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const total = price ? (perLesson ? Number(price) * lessons : Number(price)) : null;
  const overnight = !!startTime && !!endTime && toMin(endTime) < toMin(startTime);

  // Foreslå prisen ud fra opslaget, så længe man ikke selv har rettet den
  function suggest(nLessons: number, nPlan: PaymentPlan, nHours: number | null) {
    if (priceTouched || unitPrice == null) return;
    if (isTeaching) setPrice(String(nLessons > 1 && nPlan === 'total' ? unitPrice * nLessons : unitPrice));
    else if (hourly && nHours) setPrice(String(Math.round(unitPrice * nHours)));
  }

  function pickLessons(n: number) {
    if (n <= locked.size) return setError(`Der er allerede afholdt ${locked.size} ${W.many} – vælg flere end det.`);
    setError('');
    setLessons(n);
    if (n > 1) {
      // Fra én lektion til flere: lektion 1 er den dato og tid, der allerede står
      const base = lessons === 1 ? [{ date, startTime: startTime || null, endTime: endTime || null }] : slots;
      if (schedule === 'weekly') setSlots(weeklyFrom(base, n, touched, anchor));
      else setSlots(Array.from({ length: n }, (_, i) => base[i] ?? { date: '', startTime: base[0]?.startTime ?? null, endTime: base[0]?.endTime ?? null }));
    } else if (slots[0]) {
      setDate(slots[0].date);
      setStartTime(slots[0].startTime ?? '');
      setEndTime(slots[0].endTime ?? '');
    }
    suggest(n, plan, hours);
  }

  function pickPlan(p: PaymentPlan) {
    // Skift mellem pris pr. lektion og samlet pris uden at miste det, der står
    if (priceTouched && price && p !== plan) setPrice(String(p === 'per_lesson' ? Math.round(Number(price) / lessons) : Number(price) * lessons));
    setPlan(p);
    suggest(lessons, p, hours);
  }

  function pickHours(h: number) {
    setHours(h);
    suggest(lessons, plan, h);
  }

  function setTimes(s: string, e: string) {
    setStartTime(s);
    setEndTime(e);
    setWarnings([]);
    // Ved timepris regnes antal timer ud fra tidspunkterne
    if (hourly && s && e && s !== e) pickHours(durationHours(s, e));
  }

  function editSlot(i: number, patch: Partial<CustomLesson>) {
    setWarnings([]);
    if (locked.has(i)) return;
    if (schedule === 'manual') {
      setSlots((all) => all.map((x, j) => (j === i ? { ...x, ...patch } : x)));
      return;
    }
    if (i === anchor) {
      // Første (kommende) lektion styrer resten: samme tid hver uge – undtagen dem, man selv har rettet
      setSlots((all) => weeklyFrom(all.map((x, j) => (j === anchor ? { ...x, ...patch } : x)), lessons, touched, anchor));
      return;
    }
    setTouched((t) => new Set(t).add(i));
    setSlots((all) => all.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  }

  function pickSchedule(v: 'weekly' | 'manual') {
    setSchedule(v);
    setWarnings([]);
    setTouched(new Set());
    // Tilbage til samme tid hver uge: læg datoerne ud fra lektion 1 igen
    if (v === 'weekly') setSlots((all) => weeklyFrom(all, lessons, new Set(), anchor));
  }

  // "Samme tid hver uge igen": nulstil alle rettelser ud fra lektion 1
  function resetWeekly() {
    setTouched(new Set());
    setSlots((all) => weeklyFrom(all, lessons, new Set(), anchor));
    setWarnings([]);
  }

  async function submit() {
    if (title.trim().length < 3) return setError('Skriv, hvad aftalen går ud på.');
    if (mode.kind === 'change' && current && !diff.length) return setError('Du har ikke ændret noget endnu.');
    if (custom) return submitCustom();
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError('Datoen skal skrives som ÅÅÅÅ-MM-DD.');
    const timeOk = (t: string) => !t || /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
    if (!timeOk(startTime) || !timeOk(endTime)) return setError('Tidspunkt skal skrives som TT:MM, fx 14:00.');
    if ((startTime || endTime) && !date) return setError('Vælg en dato, når du angiver et tidspunkt.');
    if (endTime && !startTime) return setError('Angiv også et starttidspunkt.');
    if (startTime && endTime && endTime === startTime) return setError('Start og slut kan ikke være samme tidspunkt.');
    if (lessons > 1 && !date) return setError('Vælg datoen for første lektion.');
    if (date && date < todayIso()) return setError('Datoen er allerede passeret.');
    setBusy(true);
    setError('');

    // Advar om dobbeltbooking – første tryk viser advarslen, andet tryk sender alligevel
    if (weeklyNotes.length && !warnings.length) {
      setWarnings(weeklyNotes);
      setBusy(false);
      return;
    }

    const fields = {
      title: title.trim(),
      description: description.trim(),
      price: total,
      date: date || null,
      startTime: startTime || null,
      endTime: endTime || null,
      lessons,
      plan: isTeaching && lessons > 1 ? plan : ('total' as PaymentPlan),
    };
    try {
      const newId =
        mode.kind === 'offer'
          ? await acceptOffer(mode.offerId, fields)
          : mode.kind === 'counter'
            ? await counterAgreement(mode.agreementId, fields)
            : mode.kind === 'change'
              ? await proposeChange(mode.agreementId, fields)
              : await proposeAgreement({ conversationId, role, ...fields });
      if (typeof newId === 'string' && dept) {
        // Afdelingens felter, leveringer og tjekliste (virker først, når migration 0031 er kørt)
        await setAgreementExtras(newId, extra, deliveries, checklist).catch(() => {});
      }
      onDone(typeof newId === 'string' ? newId : undefined);
    } catch (e) {
      setError(agreementError(e));
      setBusy(false);
    }
  }

  async function submitCustom() {
    const timeOk = (t: string | null) => !t || /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
    // Tider fra databasen kan have sekunder (16:00:00) – brug TT:MM
    const list = slots.slice(0, lessons).map((l) => ({ ...l, startTime: l.startTime?.slice(0, 5) || null, endTime: l.endTime?.slice(0, 5) || null }));
    for (const [i, l] of list.entries()) {
      const n = `${W.One} ${i + 1}`;
      if (!isoRe.test(l.date)) return setError(`${n}: vælg en dato.`);
      if (l.date < todayIso() && !locked.has(i)) return setError(`${n}: datoen er allerede passeret.`);
      if (!timeOk(l.startTime) || !timeOk(l.endTime)) return setError(`${n}: tidspunkt skal skrives som TT:MM.`);
      if (l.endTime && !l.startTime) return setError(`${n}: angiv også et starttidspunkt.`);
      if (l.startTime && l.endTime && l.startTime === l.endTime) return setError(`${n}: start og slut kan ikke være samme tidspunkt.`);
    }
    if (new Set(list.map((l) => l.date)).size !== list.length) return setError(`To ${W.many} kan ikke ligge på samme dag.`);
    const sorted = [...list].sort((x, y) => (x.date < y.date ? -1 : 1));
    setBusy(true);
    setError('');

    const found = sorted.flatMap((l) => notesFor(l.date, l.startTime, l.endTime));
    if (found.length && !warnings.length) {
      setWarnings(found);
      setBusy(false);
      return;
    }

    const fields = {
      title: title.trim(),
      description: description.trim(),
      price: total,
      date: sorted[0]!.date,
      startTime: sorted[0]!.startTime,
      endTime: sorted[0]!.endTime,
      lessons,
      plan,
      customLessons: sorted,
    };
    try {
      const newId =
        mode.kind === 'offer'
          ? await acceptOffer(mode.offerId, fields)
          : mode.kind === 'counter'
            ? await counterAgreement(mode.agreementId, fields)
            : mode.kind === 'change'
              ? await proposeChange(mode.agreementId, fields)
              : await proposeAgreement({ conversationId, role, ...fields });
      if (typeof newId === 'string' && dept) {
        // Afdelingens felter, leveringer og tjekliste (virker først, når migration 0031 er kørt)
        await setAgreementExtras(newId, extra, deliveries, checklist).catch(() => {});
      }
      onDone(typeof newId === 'string' ? newId : undefined);
    } catch (e) {
      setError(agreementError(e));
      setBusy(false);
    }
  }

  // Sammenstød for de valgte tider (samme dag og tid hver uge)
  const weeklyDates = isoRe.test(date) ? Array.from({ length: lessons }, (_, i) => addDaysIso(date, i * 7)) : [];
  const weeklyNotes = weeklyDates.flatMap((d) => notesFor(d, startTime || null, endTime || null));

  const draft: AgreementLike = {
    title: title.trim(),
    description: description.trim(),
    price: total,
    payment_plan: isTeaching && lessons > 1 ? plan : 'total',
    lesson_count: lessons,
    schedule: custom ? 'custom' : 'weekly',
    lessons: custom
      ? [...slots.slice(0, lessons)]
          .sort((x, y) => (x.date < y.date ? -1 : 1))
          .map((l, i) => ({ agreement_id: '', lesson_no: i + 1, date: l.date, start_time: l.startTime, end_time: l.endTime }))
      : undefined,
    date: custom ? ([...slots.slice(0, lessons)].map((l) => l.date).sort()[0] ?? null) : date || null,
    start_time: custom ? null : startTime || null,
    end_time: custom ? null : endTime || null,
    cancelled_dates: [],
    extra,
  };
  if (custom && draft.lessons?.[0]) {
    draft.start_time = draft.lessons[0].start_time;
    draft.end_time = draft.lessons[0].end_time;
  }
  const diff = current ? describeChanges(current, draft) : [];

  const lastLesson = lessons > 1 && /^\d{4}-\d{2}-\d{2}$/.test(date) ? addDaysIso(date, (lessons - 1) * 7) : null;
  // "Dato" betyder noget forskelligt i afdelingerne
  const dateLabel =
    lessons > 1
      ? `Første ${W.one}`
      : dept === 'livemusik'
        ? 'Dato for arrangementet'
        : dept === 'produktion'
          ? 'Deadline (valgfri)'
          : dept === 'band'
            ? 'Dato for koncert eller øvegang (valgfri)'
            : dept === 'undervisning'
              ? 'Dato for lektionen'
              : 'Dato (valgfri)';
  const priceLabel = perLesson ? 'Pris pr. lektion (kr.)' : lessons > 1 ? `Pris i alt for ${lessons} ${W.many} (kr.)` : dept === 'livemusik' && !hourly
        ? 'Pris for hele arrangementet (kr.)'
        : hourly && hours
          ? `Pris i alt for ${kr.format(hours)} timer (kr.)`
          : 'Pris i alt (kr.)';
  const priceHint = listing
    ? `Opslagets pris: ${listing.priceText}.${hourly && hours && unitPrice != null ? ` ${kr.format(unitPrice)} kr. × ${kr.format(hours)} timer.` : ''} Du kan foreslå en anden pris.`
    : 'Skriv den pris, I er enige om – eller dit bud.';

  return (
    <View style={styles.box}>
      <Text variant="h3">
        {mode.kind === 'offer' ? 'Acceptér tilbuddet' : mode.kind === 'counter' || mode.kind === 'change' ? 'Foreslå en ændring' : 'Foreslå en aftale'}
      </Text>
      <Text variant="small">
        {mode.kind === 'offer'
          ? 'Aftalen er godkendt, så snart du trykker – den anden har allerede sagt ja til sin pris. Tilføj gerne dato og tidspunkt.'
          : mode.kind === 'change'
            ? `Ret det, der skal ændres. Den nuværende aftale gælder, indtil ${otherFirst} siger ja til ændringen.`
            : mode.kind === 'counter'
            ? 'Ret det, der ikke passer. Det gamle forslag bliver erstattet, og den anden skal svare på det nye.'
            : 'Når den anden part accepterer, er I enige. Bagefter markerer I begge aftalen som udført.'}
      </Text>

      {/* Ændring: sådan ser aftalen ud nu */}
      {current && (mode.kind === 'change' || mode.kind === 'counter') ? (
        <View style={styles.now}>
          <Text variant="label">{mode.kind === 'change' ? 'Nu' : 'Forslaget nu'}</Text>
          <Text style={styles.nowTitle}>{current.title}</Text>
          <Text variant="small" color={colors.ink}>
            {priceText(current)} · {current.lesson_count > 1 ? lessonsText(current) + ' · første ' : ''}
            {whenText(current)}
          </Text>
          {current.lesson_count > 1 && !isWeekly(current) ? (
            <Text variant="small">
              {lessonSlots(current)
                .map((s) => formatDateDa(s.date).replace(/ \d{4}$/, '') + (s.start ? ' ' + s.start.slice(0, 5) : ''))
                .join(' · ')}
            </Text>
          ) : null}
        </View>
      ) : null}
      {current && (mode.kind === 'change' || mode.kind === 'counter') ? <Text variant="label">Ny udgave – ret det, der skal ændres</Text> : null}

      {/* Rollen følger af opslaget – kun i samtaler uden opslag skal man vælge */}
      {listing ? (
        <Text variant="label">{roleLine(listing.myRole, otherFirst, listing.department)}</Text>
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

      {series ? (
        <View style={styles.field}>
          <Text variant="label">{dept === 'band' ? 'Faste øvegange' : 'Antal lektioner'}</Text>
          <ChipRow>
            {[1, 2, 4, 6, 8, 10].map((n) => (
              <Chip key={n} label={n === 1 ? `1 ${W.one}` : `${n} ${W.many}`} selected={lessons === n} onPress={() => pickLessons(n)} />
            ))}
          </ChipRow>
          {lessons > 1 ? (
            <>
              <SegmentedTabs
                segments={[
                  { key: 'weekly', label: 'Samme tid hver uge' },
                  { key: 'manual', label: `Vælg selv for hver ${W.one}` },
                ]}
                value={schedule}
                onChange={pickSchedule}
                wrap
              />
              <Text variant="small">
                {schedule === 'weekly'
                  ? `Vælg første ${W.one} – så sættes datoerne for resten automatisk. Du kan stadig rette hver ${W.one} for sig.`
                  : `Giv hver ${W.one} sin egen dato og tid.`}
              </Text>
            </>
          ) : null}
        </View>
      ) : null}

      {isTeaching && lessons > 1 ? (
        <View style={styles.field}>
          <Text variant="label">Betaling</Text>
          <SegmentedTabs
            segments={[
              { key: 'per_lesson', label: 'Betal efter hver lektion' },
              { key: 'total', label: 'Betal hele forløbet' },
            ]}
            value={plan}
            onChange={pickPlan}
            wrap
          />
          <Text variant="small">
            {plan === 'per_lesson'
              ? 'Eleven betaler for én lektion ad gangen. Aflyste lektioner betales ikke.'
              : 'Hele forløbet betales samlet – fx med en pakkepris.'}
          </Text>
        </View>
      ) : null}

      {canHourly && !byHours ? (
        <Pressable onPress={() => setByHours(true)}>
          <Text variant="mono" style={styles.link}>
            + Regn prisen ud fra antal timer
          </Text>
        </Pressable>
      ) : null}
      {hourly ? (
        <View style={styles.field}>
          <View style={styles.slotHead}>
            <Text variant="label">Antal timer</Text>
            <Pressable
              onPress={() => {
                setByHours(false);
                setHours(null);
              }}>
              <Text variant="mono" style={styles.link}>
                Fjern – pris for hele arrangementet
              </Text>
            </Pressable>
          </View>
          <ChipRow>
            {hourChips.map((n) => (
              <Chip key={n} label={n === 1 ? '1 time' : `${n} timer`} selected={hours === n} onPress={() => pickHours(n)} />
            ))}
            {hours && !hourChips.includes(hours) ? <Chip label={`${kr.format(hours)} timer`} selected onPress={() => {}} /> : null}
          </ChipRow>
          <Text variant="small">Vælger du tidspunkter nedenfor, regnes timerne ud af sig selv.</Text>
        </View>
      ) : null}

      <View style={styles.field}>
        <Input
          label={priceLabel}
          value={price}
          onChangeText={(t) => {
            setPriceTouched(true);
            setPrice(t.replace(/[^0-9]/g, ''));
          }}
          keyboardType="number-pad"
          placeholder="Tom = aftales"
          hint={priceHint}
        />
        {total != null ? (
          <Text variant="small">
            {perLesson ? `= ${kr.format(total)} kr. i alt for ${lessons} lektioner, betalt én ad gangen` : `= ${kr.format(total)} kr.`}
          </Text>
        ) : null}
      </View>

      {custom ? (
        <View style={styles.slots}>
          {schedule === 'weekly' ? (
            <View style={styles.first}>
              <Text style={styles.slotTitle}>{anchor > 0 ? `Næste ${W.one} (${W.one} ${anchor + 1})` : `Første ${W.one}`}</Text>
              <DateField label="Dato" value={slots[anchor]?.date ?? ''} onChange={(v) => editSlot(anchor, { date: v })} marks={marks} />
              <View style={styles.times}>
                <TimeField label="Fra kl." value={slots[anchor]?.startTime ?? ''} onChange={(v) => editSlot(anchor, { startTime: v || null })} />
                <TimeField label="Til kl." value={slots[anchor]?.endTime ?? ''} onChange={(v) => editSlot(anchor, { endTime: v || null })} />
              </View>
              <Duration start={slots[anchor]?.startTime ?? null} end={slots[anchor]?.endTime ?? null} />
              <DayPlan
                date={slots[anchor]?.date ?? ''}
                start={slots[anchor]?.startTime ?? null}
                end={slots[anchor]?.endTime ?? null}
                mine={myBusy}
                otherHas={otherDates.has(slots[anchor]?.date ?? '')}
                otherFirst={otherFirst}
              />
            </View>
          ) : null}
          {schedule === 'weekly' ? (
            <View style={styles.slotHead}>
              <View style={styles.flex}>
                <Text variant="label">Resten af {W.many}</Text>
                <Text variant="small">Datoerne er sat automatisk med en uge imellem. Skal en {W.one} flyttes, så ret den herunder.</Text>
              </View>
              {touched.size ? (
                <Pressable onPress={resetWeekly}>
                  <Text variant="mono" style={styles.link}>
                    ↺ Samme tid hver uge igen
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
          {slots.slice(0, lessons).map((l, i) =>
            locked.has(i) ? (
              <View key={i} style={styles.lockedRow}>
                <Text style={styles.slotTitle}>
                  {W.One} {i + 1}
                </Text>
                <Text variant="small" color={colors.ink} style={styles.flex}>
                  {formatDateDa(l.date)}
                  {l.startTime ? ` · ${l.startTime.slice(0, 5)}${l.endTime ? `–${l.endTime.slice(0, 5)}` : ''}` : ''}
                </Text>
                <Text variant="label">Afholdt – kan ikke ændres</Text>
              </View>
            ) : schedule === 'weekly' && i === anchor ? null : (
              <View key={i} style={styles.slot}>
                <View style={styles.slotHead}>
                  <Text style={styles.slotTitle}>
                    {W.One} {i + 1}
                  </Text>
                  {schedule === 'weekly' ? <Text variant="label">{touched.has(i) ? 'Rettet' : 'Samme tid, en uge senere'}</Text> : null}
                </View>
                <DateField label="Dato" value={l.date} onChange={(v) => editSlot(i, { date: v })} marks={marks} />
                <View style={styles.times}>
                  <TimeField label="Fra kl." value={l.startTime ?? ''} onChange={(v) => editSlot(i, { startTime: v || null })} />
                  <TimeField label="Til kl." value={l.endTime ?? ''} onChange={(v) => editSlot(i, { endTime: v || null })} />
                </View>
                <Duration start={l.startTime} end={l.endTime} />
                <DayPlan date={l.date} start={l.startTime} end={l.endTime} mine={myBusy} otherHas={otherDates.has(l.date)} otherFirst={otherFirst} />
              </View>
            ),
          )}
        </View>
      ) : (
        <>
          <DateField
            marks={marks}
            optional={lessons === 1}
            label={dateLabel}
        value={date}
        onChange={(v) => {
          setDate(v);
          setWarnings([]);
        }}
      />
      {lastLesson ? <Text variant="small">Sidste {W.one}: {formatDateDa(lastLesson)}</Text> : null}

      {/* Produktion har deadlines på leveringerne – ikke klokkeslæt */}
      {dept !== 'produktion' ? (
        <>
      <View style={styles.times}>
        <TimeField label="Fra kl." value={startTime} onChange={(v) => setTimes(v, endTime)} />
        <TimeField label="Til kl." value={endTime} onChange={(v) => setTimes(startTime, v)} />
      </View>
      <Duration start={startTime || null} end={endTime || null} />
        </>
      ) : null}
      {overnight ? <Text variant="small">Slutter næste dag kl. {endTime}.</Text> : null}
      <DayPlan
        date={date}
        start={startTime || null}
        end={endTime || null}
        mine={myBusy}
        otherHas={otherDates.has(date)}
        otherFirst={otherFirst}
        otherLater={weeklyDates.slice(1).filter((d) => otherDates.has(d))}
        later={weeklyDates.slice(1).flatMap((d) => notesFor(d, startTime || null, endTime || null))}
      />
        </>
      )}
      {/* ---------- Livemusik: det praktiske omkring jobbet ---------- */}
      {dept === 'livemusik' ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Om jobbet</Text>
          <Input label="Sted og adresse" value={extra.venue ?? ''} onChangeText={(t) => setX({ venue: t })} placeholder="Fx Restaurant Havnen, Nyhavn 12, København K" />
          <TimeField label="Ankomst og lydprøve kl." value={extra.arrival ?? ''} onChange={(v) => setX({ arrival: v || undefined })} />
          <View style={styles.field}>
            <Text variant="label">Spilletid</Text>
            <ChipRow>
              {playtimeOptions.map((o) => (
                <Chip key={o} label={o} selected={extra.playtime === o} onPress={() => setX({ playtime: extra.playtime === o ? undefined : o })} />
              ))}
            </ChipRow>
          </View>
          <View style={styles.field}>
            <Text variant="label">Med i prisen</Text>
            <ChipRow>
              {includedOptions.map((o) => {
                const on = extra.included?.includes(o) ?? false;
                return (
                  <Chip
                    key={o}
                    label={o}
                    selected={on}
                    onPress={() => setX({ included: on ? (extra.included ?? []).filter((x) => x !== o) : [...(extra.included ?? []), o] })}
                  />
                );
              })}
            </ChipRow>
          </View>
          <View style={styles.field}>
            <Text variant="label">Depositum</Text>
            <ChipRow>
              {[0, 25, 30, 50].map((p) => (
                <Chip key={p} label={p === 0 ? 'Intet' : `${p} %`} selected={(extra.deposit ?? 0) === p} onPress={() => setX({ deposit: p || undefined })} />
              ))}
            </ChipRow>
            {extra.deposit ? <Text variant="small">{extra.deposit} % betales, når aftalen er på plads – resten efter jobbet.</Text> : null}
          </View>
          <View style={styles.field}>
            <Text variant="label">Hvis jobbet aflyses</Text>
            <ChipRow>
              {cancelOptions.map((o) => (
                <Chip key={o} label={o} selected={extra.cancel === o} onPress={() => setX({ cancel: extra.cancel === o ? undefined : o })} />
              ))}
            </ChipRow>
          </View>
          <Input label="Ønsker til aftenen (valgfri)" value={extra.wishes ?? ''} onChangeText={(t) => setX({ wishes: t })} multiline placeholder="Fx første dans, sange der ikke skal spilles" />
          <Input label="Kontakt på dagen (valgfri)" value={extra.contact ?? ''} onChangeText={(t) => setX({ contact: t })} placeholder="Fx Maja, 12 34 56 78" />
          <Input label="Påklædning (valgfri)" value={extra.dress ?? ''} onChangeText={(t) => setX({ dress: t })} placeholder="Fx sort tøj" />
        </View>
      ) : null}

      {/* ---------- Produktion: leveringer i stedet for datoer ---------- */}
      {dept === 'produktion' ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Levering</Text>
          {listing?.unit === 'song' || listing?.unit === 'beat' ? (
            <View style={styles.field}>
              <Text variant="label">Antal {listing.unit === 'beat' ? 'beats' : 'numre'}</Text>
              <ChipRow>
                {[1, 2, 3, 4, 5, 10].map((n) => (
                  <Chip
                    key={n}
                    label={String(n)}
                    selected={(extra.tracks ?? 1) === n}
                    onPress={() => {
                      setX({ tracks: n });
                      if (!priceTouched && unitPrice != null) setPrice(String(unitPrice * n));
                    }}
                  />
                ))}
              </ChipRow>
            </View>
          ) : null}
          <View style={styles.field}>
            <Text variant="label">Leveringer</Text>
            <Text variant="small">Hver levering kan markeres som leveret – med et link til filerne.</Text>
            {deliveries.map((d, i) => (
              <View key={i} style={styles.delivery}>
                <View style={styles.flex}>
                  <Input
                    label={`Levering ${i + 1}`}
                    value={d.label}
                    onChangeText={(t) => setDeliveries((all) => all.map((x, j) => (j === i ? { ...x, label: t } : x)))}
                  />
                </View>
                <DateField label="Deadline (valgfri)" value={d.due} optional onChange={(v) => setDeliveries((all) => all.map((x, j) => (j === i ? { ...x, due: v } : x)))} />
                {deliveries.length > 1 ? (
                  <Pressable onPress={() => setDeliveries((all) => all.filter((_, j) => j !== i))}>
                    <Text variant="mono" style={styles.link}>
                      Fjern
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ))}
            {deliveries.length < 8 ? (
              <Pressable onPress={() => setDeliveries((all) => [...all, { label: all.length ? 'Rettelser' : 'Levering', due: '' }])}>
                <Text variant="mono" style={styles.link}>
                  + Tilføj levering
                </Text>
              </Pressable>
            ) : null}
          </View>
          <View style={styles.field}>
            <Text variant="label">Rettelser inkluderet</Text>
            <ChipRow>
              {[0, 1, 2, 3, -1].map((n) => (
                <Chip key={n} label={n < 0 ? 'Ubegrænset' : String(n)} selected={extra.revisions === n} onPress={() => setX({ revisions: n })} />
              ))}
            </ChipRow>
            <Text variant="small">Køberen beder om en rettelse på aftalen. I kan begge se, hvor mange der er brugt.</Text>
          </View>
          <View style={styles.field}>
            <Text variant="label">Betaling</Text>
            <SegmentedTabs
              segments={[
                { key: 'half', label: 'Halvdelen nu, resten ved levering' },
                { key: 'full', label: 'Alt ved levering' },
              ]}
              value={extra.paySplit ?? 'full'}
              onChange={(v) => setX({ paySplit: v })}
              wrap
            />
          </View>
          <Input label="Kreditering (valgfri)" value={extra.credit ?? ''} onChangeText={(t) => setX({ credit: t })} placeholder="Fx “Prod. by Jonathan Holm”" />
        </View>
      ) : null}

      {/* ---------- Band: prøveøvning og betaling ---------- */}
      {dept === 'band' ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Samarbejdet</Text>
          <Pressable onPress={() => setX({ trial: !extra.trial })} style={styles.check} accessibilityRole="checkbox" accessibilityState={{ checked: !!extra.trial }}>
            <View style={[styles.box2, extra.trial && styles.box2On]}>{extra.trial ? <Text style={styles.tick}>✓</Text> : null}</View>
            <View style={styles.flex}>
              <Text style={styles.checkText}>Start med en uforpligtende prøveøvning</Text>
              <Text variant="small">Så kan I mærke, om det passer, før I aftaler noget fast.</Text>
            </View>
          </Pressable>
          <View style={styles.field}>
            <Text variant="label">Betaling</Text>
            <SegmentedTabs
              segments={[
                { key: 'none', label: 'Ingen betaling' },
                { key: 'per_gig', label: 'Pr. job' },
                { key: 'fixed', label: 'Fast honorar' },
              ]}
              value={extra.bandPay ?? 'none'}
              onChange={(v) => setX({ bandPay: v })}
              wrap
            />
          </View>
        </View>
      ) : null}

      {/* ---------- Tjekliste – begge kan krydse af bagefter ---------- */}
      {dept ? (
        <View style={styles.field}>
          <Text variant="label">Tjekliste (I kan begge krydse af)</Text>
          {checklist.map((c, i) => (
            <View key={i} style={styles.checkRow}>
              <Text style={styles.flex}>☐ {c}</Text>
              <Pressable onPress={() => setChecklist((all) => all.filter((_, j) => j !== i))}>
                <Text variant="mono" style={styles.link}>
                  Fjern
                </Text>
              </Pressable>
            </View>
          ))}
          <View style={styles.checkRow}>
            <View style={styles.flex}>
              <Input label="Tilføj punkt" value={newItem} onChangeText={setNewItem} placeholder="Fx “Kontrakt underskrevet”" maxLength={80} />
            </View>
            <Pressable
              onPress={() => {
                if (!newItem.trim()) return;
                setChecklist((all) => [...all, newItem.trim()]);
                setNewItem('');
              }}>
              <Text variant="mono" style={styles.link}>
                + Tilføj
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <Input label="Detaljer (valgfri)" value={description} onChangeText={setDescription} multiline placeholder="Fx sted, hvad der er med i prisen, hvad I skal øve på." />
      {current && (mode.kind === 'change' || mode.kind === 'counter') ? (
        <View style={styles.diff}>
          <Text variant="label">Det ændrer du</Text>
          {diff.length ? (
            diff.map((c) => (
              <View key={c.label} style={styles.diffRow}>
                <Text variant="small" style={styles.diffLabel}>
                  {c.label}
                </Text>
                <View style={styles.flex}>
                  {c.before ? (
                    <Text variant="small" style={styles.diffBefore}>
                      {c.before}
                    </Text>
                  ) : null}
                  <Text variant="small" style={styles.diffAfter}>
                    {c.before ? '→ ' : ''}
                    {c.after}
                  </Text>
                </View>
              </View>
            ))
          ) : (
            <Text variant="small">Du har ikke ændret noget endnu.</Text>
          )}
        </View>
      ) : null}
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
                  : mode.kind === 'change'
                  ? 'Send ændringsforslag'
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

// Vises med det samme, når en valgt tid rammer en anden aftale
// Én boks under dato og tid: hvad har hver af jer den dag? Min egen dag med tider – den anden kun "har noget".
function DayPlan({
  date,
  start,
  end,
  mine,
  otherHas,
  otherFirst,
  later = [],
  otherLater = [],
}: {
  date: string;
  start: string | null;
  end: string | null;
  mine: Busy[];
  otherHas: boolean;
  otherFirst: string;
  /** Sammenstød i senere lektioner (samme tid hver uge) */
  later?: string[];
  /** Senere lektionsdage, hvor den anden har noget */
  otherLater?: string[];
}) {
  if (!isoRe.test(date)) return null;
  const day = myDay(date, mine);
  if (!day.length && !otherHas && !later.length && !otherLater.length) {
    return (
      <Text variant="small" color={colors.green}>
        ✓ I har begge fri den dag
      </Text>
    );
  }
  return (
    <View style={styles.day}>
      <Text variant="label">Den dag · {formatDateDa(date)}</Text>
      <View style={styles.dayRow}>
        <View style={styles.dayWho}>
          <View style={[styles.whoDot, { backgroundColor: ME }]} />
          <Text style={styles.dayWhoText}>Dig</Text>
        </View>
        <View style={styles.flex}>
          {day.length ? (
            day.map((b, i) => {
              const clash = !!start && timesOverlap(start, end, b.start, b.end);
              return (
                <Text key={i} variant="small" color={clash ? colors.danger : colors.ink}>
                  {b.start ? `${b.start.slice(0, 5)}${b.end ? `–${b.end.slice(0, 5)}` : ''}` : 'Hele dagen'} · {b.title}
                  {clash ? ' – overlapper' : ''}
                </Text>
              );
            })
          ) : (
            <Text variant="small">Intet i kalenderen</Text>
          )}
        </View>
      </View>
      <View style={styles.dayRow}>
        <View style={styles.dayWho}>
          <View style={[styles.whoDot, { backgroundColor: OTHER }]} />
          <Text style={styles.dayWhoText} numberOfLines={1}>
            {otherFirst}
          </Text>
        </View>
        <Text variant="small" color={colors.ink} style={styles.flex}>
          {otherHas ? 'Har noget i kalenderen – spørg, om tiden passer' : 'Intet i kalenderen'}
        </Text>
      </View>
      {later.map((n) => (
        <Text key={n} variant="small" color={colors.danger}>
          {n}
        </Text>
      ))}
      {otherLater.length ? (
        <Text variant="small">
          {otherFirst} har også noget {otherLater.map(formatDateDa).join(', ')}.
        </Text>
      ) : null}
    </View>
  );
}

// "Varighed: 30 min." under tidspunkterne
function Duration({ start, end }: { start: string | null; end: string | null }) {
  if (!start || !end || start.slice(0, 5) === end.slice(0, 5)) return null;
  return (
    <Text variant="small" color={colors.ink}>
      Varighed: {durationText(start, end)}
    </Text>
  );
}

// Hele døgnet – spillejob kan slutte efter midnat
const hourOptions = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const minuteOptions = ['00', '15', '30', '45'];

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
            {hourOptions.map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
          <Text style={styles.colon}>:</Text>
          <select value={m || '00'} onChange={(e: { target: { value: string } }) => onChange(`${h || '12'}:${e.target.value}`)} style={sel} aria-label={`${label} minut`} disabled={!h}>
            {minuteOptions.map((x) => (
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
  section: { gap: 12, borderTopWidth: 1, borderTopColor: colors.soft, paddingTop: 14 },
  sectionTitle: { fontFamily: fonts.condensed, fontSize: 20, lineHeight: 24 },
  delivery: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' },
  check: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  checkText: { fontFamily: fonts.bold, fontSize: 15 },
  box2: { width: 22, height: 22, borderWidth: border, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  box2On: { backgroundColor: colors.ink },
  tick: { color: colors.paper, fontFamily: fonts.bold, fontSize: 14, lineHeight: 16 },
  checkRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  now: { borderWidth: 1, borderColor: colors.soft, backgroundColor: colors.paper, padding: 12, gap: 4 },
  nowTitle: { fontFamily: fonts.bold, fontSize: 16 },
  diff: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.paper, padding: 12, gap: 8 },
  diffRow: { flexDirection: 'row', gap: 10 },
  diffLabel: { width: 110, fontFamily: fonts.bold, color: colors.ink },
  diffBefore: { textDecorationLine: 'line-through' },
  diffAfter: { fontFamily: fonts.bold, color: colors.ink },
  slots: { gap: 12 },
  slot: { borderTopWidth: 1, borderTopColor: colors.soft, paddingTop: 12, gap: 10 },
  slotTitle: { fontFamily: fonts.bold },
  slotHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  lockedRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap', borderTopWidth: 1, borderTopColor: colors.soft, paddingTop: 10, opacity: 0.7 },
  first: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.paper, padding: 12, gap: 10 },
  dateInput: { borderBottomWidth: border, borderColor: colors.ink, fontFamily: fonts.regular, fontSize: 17, paddingVertical: 8, color: colors.ink, maxWidth: 240 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  link: { textDecorationLine: 'underline' },
  warn: { backgroundColor: colors.yellow, borderWidth: border, borderColor: colors.ink, padding: 12, gap: 4 },
  warnTitle: { fontFamily: fonts.bold },
  day: { borderWidth: 1, borderColor: colors.soft, backgroundColor: colors.paper, padding: 10, gap: 8 },
  dayRow: { flexDirection: 'row', gap: 10 },
  dayWho: { width: 96, flexDirection: 'row', alignItems: 'center', gap: 6, height: 20 },
  dayWhoText: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, flexShrink: 1 },
  whoDot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1, borderColor: colors.ink },
  flex: { flex: 1 },
});
