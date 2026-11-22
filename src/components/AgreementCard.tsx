import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import type { DepartmentKey } from '@/constants/departments';
import { border, colors, fonts } from '@/constants/theme';
import {
  formatTimeRange,
  agreementError,
  agreementHeadline,
  describeChanges,
  lessonsText,
  possessive,
  REPLACED_REASON,
  cancelAgreement,
  cancelLesson,
  lastDate,
  lessonDates,
  lessonSlots,
  markAgreementDone,
  myRole,
  roleLine,
  respondAgreement,
  submitReview,
} from '@/lib/agreements';
import { findConflicts } from '@/lib/conflicts';
import { formatDateDa, todayIso } from '@/lib/dates';
import { supabase } from '@/lib/supabase';
import type { Agreement } from '@/lib/types';

import { Button } from './Button';
import { Input } from './Input';
import { Stars } from './Stars';
import { Text } from './Text';
import { WhoDot } from './WhoDot';
import {
  addChecklistItem,
  extraFacts,
  markDelivered,
  requestRevision,
  seriesWords,
  toggleChecklist,
} from '@/lib/agreementExtras';

const kr = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 0 });

type Props = {
  agreement: Agreement;
  me: string;
  otherName: string;
  /** true hvis jeg allerede har anmeldt denne aftale */
  reviewed: boolean;
  onChanged: () => void;
  /** Åbn formularen til at foreslå en ændring (kun for modtageren af et forslag) */
  onCounter?: (a: Agreement) => void;
  /** Undervisning: lav et nyt forslag, der fortsætter forløbet */
  onBookMore?: (a: Agreement) => void;
  /** Køberen har anmeldt sælgeren før – en ny anmeldelse erstatter den gamle (migration 0025) */
  reviewedBefore?: boolean;
  /** Mit søger-opslag, der kan markeres som fundet, når aftalen er gennemført */
  listingToClose?: { id: string } | null;
  otherId?: string | null;
  /** Opslagets afdeling – til "Jonathan underviser dig" */
  department?: DepartmentKey | null;
  /** Aftale på plads: åbn formularen til at foreslå en ændring */
  onProposeChange?: (a: Agreement) => void;
  /** Ubesvaret ændringsforslag til denne aftale */
  pendingChangeId?: string | null;
  /** Den aftale, der har erstattet denne */
  replacedById?: string | null;
  /** Ændringsforslag: den aftale, det skal erstatte – så vi kan vise, hvad der er ændret */
  replacing?: Agreement | null;
  /** Fyld hele bredden (på aftalens egen skærm) */
  full?: boolean;
};

// Aftalen som kort i samtalen – med de knapper, der giver mening for status og min rolle
export function AgreementCard({ agreement: a, me, otherName, reviewed, onChanged, onCounter, onBookMore, reviewedBefore, listingToClose, otherId, department, onProposeChange, pendingChangeId, replacedById, replacing, full }: Props) {
  const router = useRouter();
  const go = (id: string) => router.push({ pathname: '/aftale/[id]', params: { id } });
  const [warnAccept, setWarnAccept] = useState<string[] | null>(null);
  const [cancelDate, setCancelDate] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const [rating, setRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [notice, setNotice] = useState('');

  const role = myRole(a, me);
  // "lektion" i undervisning, "øvegang" i band
  const W = seriesWords(department);
  const [linkFor, setLinkFor] = useState<string | null>(null);
  const [link, setLink] = useState('');
  const [revising, setRevising] = useState(false);
  const [revNote, setRevNote] = useState('');
  const [item, setItem] = useState('');
  const proposedByMe = a.proposed_by === me;
  const myDone = role === 'buyer' ? a.buyer_done_at : a.seller_done_at;
  const theirDone = role === 'buyer' ? a.seller_done_at : a.buyer_done_at;
  const first = otherName.split(' ')[0] ?? otherName;
  const today = todayIso();
  const last = lastDate(a);
  // "Udført" kan først markeres på dagen – ved serier efter sidste lektion
  const canMarkDone = !last || today >= last;
  const upcomingSlots =
    a.lesson_count > 1 ? lessonSlots(a).filter((x) => x.date >= today && !(a.cancelled_dates ?? []).includes(x.date)) : [];
  const upcomingLessons = upcomingSlots.map((x) => x.date);
  const payPerLesson = a.payment_plan === 'per_lesson' && a.lesson_count > 1;
  // Længere forløb (4+ lektioner) kan anmeldes efter 3. lektion – stadig kun én anmeldelse (migration 0023)
  const passedLessons = a.lesson_count > 1 ? lessonDates(a).filter((d) => d <= today).length : 0;
  const midReview = a.status === 'accepted' && a.lesson_count > 3 && passedLessons >= 3;
  const reviewOpen = a.status === 'completed' || midReview;
  // Fortsæt forløbet, når kun den sidste lektion er tilbage (og mindst én har været) – ikke med det samme ved korte forløb
  // Book mere: ved én lektion først når den er overstået – ved et forløb når kun sidste lektion er tilbage
  const single = a.lesson_count <= 1;
  const showBookMore =
    !!onBookMore &&
    (a.status === 'completed' ||
      (a.status === 'accepted' && (single ? !!a.date && a.date < today : passedLessons >= 1 && upcomingLessons.length <= 1)));

  // Advar om dobbeltbooking, før man accepterer
  async function accept() {
    if (a.date && warnAccept === null) {
      setBusy(true);
      // Hver lektion tjekkes med sin egen tid (forløb med egne datoer)
      const slots = lessonSlots(a).filter((x) => !(a.cancelled_dates ?? []).includes(x.date));
      const found = (
        await Promise.all(
          slots.map((x) =>
            findConflicts({ me, otherId, dates: [x.date], start: x.start?.slice(0, 5) ?? null, end: x.end?.slice(0, 5) ?? null, ignoreAgreementId: a.id, ignoreAlso: a.replaces }),
          ),
        )
      ).flat();
      setBusy(false);
      if (found.length) return setWarnAccept(found);
    }
    setWarnAccept(null);
    run(() => respondAgreement(a.id, true), 'Aftalen er accepteret. Den står nu i din kalender.');
  }

  async function closeListing() {
    if (!listingToClose) return;
    const { error: err } = await supabase.from('listings').update({ status: 'filled' }).eq('id', listingToClose.id);
    if (err) return setError('Kunne ikke lukke opslaget. Prøv igen.');
    setClosed(true);
  }

  async function run(fn: () => Promise<unknown>, done?: string): Promise<void> {
    setBusy(true);
    setError('');
    try {
      await fn();
      setCancelling(false);
      if (done) setNotice(done);
      onChanged();
    } catch (e) {
      setError(agreementError(e));
    } finally {
      setBusy(false);
    }
  }

  const tone =
    a.status === 'completed' ? colors.green : a.status === 'accepted' ? colors.ink : colors.soft;
  const toneText = a.status === 'proposed' || a.status === 'declined' || a.status === 'cancelled' ? colors.ink : colors.paper;
  const darkTop = toneText === colors.paper;

  return (
    <View style={[styles.card, full && styles.cardFull]}>
      <View style={[styles.top, { backgroundColor: tone }]}>
        <View style={styles.topLeft}>
          {/* Hvem foreslog aftalen: blå = dig, gul = den anden */}
          {/* Forslag: hvem foreslog (blå/gul). På plads: grøn */}
          {a.status === 'accepted' ? <View style={styles.doneDot} /> : a.status === 'proposed' ? <WhoDot mine={proposedByMe} light={darkTop} /> : null}
          <Text variant="label" color={toneText}>
            {agreementHeadline(a)}
          </Text>
        </View>
        <Text variant="label" color={toneText}>
          {roleLine(role, first, department)}
        </Text>
      </View>

      <View style={styles.body}>
        {/* Ændringsforslag: hvad er ændret, og at den gamle aftale gælder indtil videre */}
        {a.replaces && a.status === 'proposed' ? (
          <View style={styles.change}>
            <Text style={styles.subTitle}>Ændring af jeres aftale</Text>
            {replacing
              ? describeChanges(replacing, a).map((c) => (
                  <Text key={c.label} variant="small" color={colors.ink}>
                    {c.label}: {c.before ? <Text variant="small" style={styles.before}>{c.before}</Text> : null}
                    {c.before ? ' → ' : ''}
                    <Text variant="small" style={styles.after}>{c.after}</Text>
                  </Text>
                ))
              : null}
            {replacing && !describeChanges(replacing, a).length ? <Text variant="small">Kun detaljerne er ændret.</Text> : null}
            <Text variant="small">
              Den nuværende aftale gælder, indtil {proposedByMe ? first : 'du'} siger ja.
            </Text>
            <Pressable onPress={() => go(a.replaces!)}>
              <Text variant="mono" style={styles.link}>
                Se den nuværende aftale →
              </Text>
            </Pressable>
          </View>
        ) : null}
        <Text style={styles.title}>{a.title}</Text>
        <View style={styles.facts}>
          {/* Betal løbende: vis prisen pr. lektion – det er det, eleven betaler ad gangen */}
          {payPerLesson && a.price != null ? (
            <Fact label="Pris" value={`${kr.format(Math.round(a.price / a.lesson_count))} kr. pr. lektion`} />
          ) : (
            <Fact label="Pris" value={a.price != null ? `${kr.format(a.price)} kr.${a.lesson_count > 1 ? ' for hele forløbet' : ''}` : 'Aftales'} />
          )}
          <Fact
            label={a.lesson_count > 1 ? `Første ${W.one}` : 'Dato'}
            value={a.date ? formatDateDa(a.date) + (a.start_time ? ' · ' + formatTimeRange(a.start_time, a.end_time) : '') : 'Ikke sat'}
          />
          {a.lesson_count > 1 ? <Fact label={W.Many} value={lessonsText(a).replace(/lektioner/, W.many)} /> : null}
        </View>
        {notice ? (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>✓ {notice}</Text>
          </View>
        ) : null}
        {a.description ? <Text style={styles.desc}>{a.description}</Text> : null}

        {/* Afdelingens felter: sted, spilletid, rettelser … */}
        {extraFacts(department, a.extra).length ? (
          <View style={styles.extras}>
            {extraFacts(department, a.extra).map((f) => (
              <View key={f.label} style={styles.extraRow}>
                <Text variant="label" style={styles.extraLabel}>
                  {f.label}
                </Text>
                <Text variant="small" color={colors.ink} style={styles.flex}>
                  {f.value}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* Produktion: leveringer */}
        {a.deliveries?.length ? (
          <View style={styles.sub}>
            <Text style={styles.subTitle}>Leveringer</Text>
            {a.deliveries.map((d) => (
              <View key={d.id} style={styles.deliveryBox}>
                <View style={styles.lessonRow}>
                  <Text style={[styles.flex, styles.deliveryLabel]}>
                    {d.delivered_at ? '✓ ' : ''}
                    {d.label}
                  </Text>
                  <Text variant="label" color={d.delivered_at ? colors.green : colors.muted}>
                    {d.delivered_at ? `Leveret ${formatDateDa(d.delivered_at.slice(0, 10))}` : d.due ? `Deadline ${formatDateDa(d.due)}` : 'Ikke leveret'}
                  </Text>
                </View>
                {d.link ? (
                  <Pressable onPress={() => Linking.openURL(/^https?:\/\//.test(d.link!) ? d.link! : `https://${d.link}`)}>
                    <Text variant="mono" style={styles.link} numberOfLines={1}>
                      Åbn filerne ↗
                    </Text>
                  </Pressable>
                ) : null}
                {!d.delivered_at && role === 'seller' && a.status === 'accepted' ? (
                  linkFor === d.id ? (
                    <View style={styles.sub}>
                      <Input label="Link til filerne (valgfri)" value={link} onChangeText={setLink} placeholder="Fx Dropbox, Drive eller WeTransfer" />
                      <View style={styles.actions}>
                        <Button
                          title="Markér leveret"
                          size="sm"
                          loading={busy}
                          onPress={() => run(() => markDelivered(d.id, link), `“${d.label}” er markeret som leveret.`).then(() => setLinkFor(null))}
                        />
                        <Pressable onPress={() => setLinkFor(null)}>
                          <Text variant="mono" style={styles.link}>
                            Fortryd
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    <Button title="Markér leveret" size="sm" variant="ghost" onPress={() => { setLink(''); setLinkFor(d.id); }} />
                  )
                ) : null}
              </View>
            ))}
            {/* Rettelser */}
            {a.extra?.revisions != null ? (
              <View style={styles.revBox}>
                <Text variant="small" color={colors.ink}>
                  Rettelser: {a.revisions_used ?? 0} brugt
                  {a.extra.revisions >= 0 ? ` af ${a.extra.revisions}` : ' (ubegrænset)'}
                </Text>
                {role === 'buyer' && a.status === 'accepted' && (a.extra.revisions < 0 || (a.revisions_used ?? 0) < a.extra.revisions) ? (
                  revising ? (
                    <View style={styles.sub}>
                      <Input label="Hvad skal rettes?" value={revNote} onChangeText={setRevNote} multiline placeholder="Fx “Vokalen lidt højere i omkvædet”" />
                      <View style={styles.actions}>
                        <Button title="Send ønske om rettelse" size="sm" loading={busy} onPress={() => run(() => requestRevision(a.id, revNote), 'Ønsket om rettelse er sendt.').then(() => setRevising(false))} />
                        <Pressable onPress={() => setRevising(false)}>
                          <Text variant="mono" style={styles.link}>
                            Fortryd
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    <Button title="Bed om en rettelse" size="sm" variant="ghost" onPress={() => { setRevNote(''); setRevising(true); }} />
                  )
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Tjekliste – begge kan krydse af */}
        {a.checklist && (a.checklist.length || a.status === 'accepted') && a.status !== 'declined' && a.status !== 'cancelled' ? (
          <View style={styles.sub}>
            <Text style={styles.subTitle}>Tjekliste</Text>
            {a.checklist.map((c) => (
              <Pressable key={c.id} onPress={() => run(() => toggleChecklist(c.id))} style={styles.checkItem} accessibilityRole="checkbox" accessibilityState={{ checked: !!c.done_at }}>
                <View style={[styles.checkBox, c.done_at && styles.checkBoxOn]}>{c.done_at ? <Text style={styles.tick}>✓</Text> : null}</View>
                <Text style={[styles.flex, c.done_at && styles.checkDone]}>{c.label}</Text>
                {c.done_at && c.done_by ? <WhoDot mine={c.done_by === me} /> : null}
              </Pressable>
            ))}
            <View style={styles.addRow}>
              <View style={styles.flex}>
                <Input label="Tilføj punkt" value={item} onChangeText={setItem} maxLength={80} placeholder="Fx “Kontrakt underskrevet”" />
              </View>
              <Pressable
                onPress={() => {
                  if (!item.trim()) return;
                  run(() => addChecklistItem(a.id, item)).then(() => setItem(''));
                }}>
                <Text variant="mono" style={styles.link}>
                  + Tilføj
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}
        <Text variant="small">
          {payPerLesson
            ? 'Betales efter hver lektion. Aflyste lektioner betales ikke. Musiclinq holder ikke på pengene.'
            : 'Betaling aftaler I selv – Musiclinq holder ikke på pengene.'}
        </Text>

        {a.status === 'cancelled' && a.cancel_reason && a.cancel_reason !== REPLACED_REASON ? <Text variant="small">Begrundelse: {a.cancel_reason}</Text> : null}
        {a.status === 'cancelled' && a.cancel_reason === REPLACED_REASON ? (
          <Pressable onPress={() => replacedById && go(replacedById)} disabled={!replacedById}>
            <Text variant="small" color={colors.ink} style={replacedById ? styles.link : undefined}>
              Aftalen er ændret. {replacedById ? 'Se den nye aftale →' : ''}
            </Text>
          </Pressable>
        ) : null}

        {/* Afventer svar */}
        {a.status === 'proposed' && !proposedByMe ? (
          <>
            <Turn mine text={`Din tur – ${first} venter på dit svar`} />
            {warnAccept?.length ? (
              <View style={styles.warn}>
                <Text style={styles.subTitle}>Er du sikker?</Text>
                {warnAccept.map((w) => (
                  <Text key={w} variant="small" color={colors.ink}>
                    • {w}
                  </Text>
                ))}
              </View>
            ) : null}
            <View style={styles.actions}>
              <Button title={warnAccept?.length ? 'Acceptér alligevel' : a.replaces ? 'Acceptér ændringen' : 'Acceptér aftalen'} size="sm" onPress={accept} loading={busy} />
              {onCounter ? <Button title="Foreslå ændring" size="sm" variant="ghost" onPress={() => onCounter(a)} disabled={busy} /> : null}
              <Button title={a.replaces ? 'Afvis – behold den gamle' : 'Afvis'} size="sm" variant="ghost" onPress={() => run(() => respondAgreement(a.id, false))} disabled={busy} />
            </View>
          </>
        ) : null}
        {a.status === 'proposed' && proposedByMe ? <Turn mine={false} text={`${possessive(first)} tur – venter på svar`} /> : null}

        {/* Aftalt: markér udført */}
        {a.status === 'accepted' ? (
          <>
            {canMarkDone || myDone || theirDone ? (
              <View style={styles.doneBox}>
                <DoneRow mine label="Dig" done={!!myDone} />
                <DoneRow mine={false} label={first} done={!!theirDone} />
              </View>
            ) : null}
            {!myDone ? (
              <View style={styles.doneInfo}>
                <Text style={styles.subTitle}>Når {a.lesson_count > 1 ? 'forløbet' : 'arbejdet'} er færdigt</Text>
                <Text variant="small">
                  {a.lesson_count > 1
                    ? `I trykker begge “Markér som udført” én gang, når sidste ${W.one} er overstået – ikke efter hver ${W.one}.`
                    : 'I trykker begge “Markér som udført”, når arbejdet er lavet.'}{' '}
                  {role === 'seller'
                    ? `Så kan ${first} anmelde dig, og anmeldelsen kommer på din profil.`
                    : `Så kan du anmelde ${first} og hjælpe andre med at vælge.`}
                </Text>
                {canMarkDone ? (
                  <View style={styles.actions}>
                    <Button title="Markér som udført" size="sm" onPress={() => run(() => markAgreementDone(a.id))} loading={busy} />
                  </View>
                ) : last ? (
                  <Text variant="small" color={colors.ink}>
                    Knappen kommer frem {formatDateDa(last)}
                    {a.lesson_count > 1 ? `, efter sidste ${W.one}` : ''}.
                  </Text>
                ) : null}
              </View>
            ) : null}
            {theirDone && !myDone ? (
              <Text variant="small">Gør du ikke indsigelse, bliver aftalen automatisk gennemført 7 dage efter.</Text>
            ) : null}

            {/* Serie: aflys en enkelt lektion */}
            {upcomingLessons.length ? (
              <View style={styles.sub}>
                <Text style={styles.subTitle}>Kommende {W.many}</Text>
                {upcomingSlots.map(({ date: d, start, end }) => (
                  <View key={d} style={styles.lessonRow}>
                    <Text style={styles.flex}>
                      {formatDateDa(d)}
                      {start ? ` · ${formatTimeRange(start, end)}` : ''}
                    </Text>
                    {cancelDate === d ? (
                      <Button title="Bekræft aflysning" size="sm" variant="ghost" loading={busy} onPress={() => run(() => cancelLesson(a.id, d, ''), `${W.One}en ${formatDateDa(d)} er aflyst.`).then(() => setCancelDate(null))} />
                    ) : (
                      <Pressable onPress={() => setCancelDate(d)}>
                        <Text variant="mono" style={styles.link}>
                          Aflys
                        </Text>
                      </Pressable>
                    )}
                  </View>
                ))}
                {(a.cancelled_dates ?? []).length ? (
                  <Text variant="small">Aflyst: {(a.cancelled_dates ?? []).map(formatDateDa).join(', ')}</Text>
                ) : null}
              </View>
            ) : null}
          </>
        ) : null}

        {/* Ændringsforslag venter */}
        {a.status === 'accepted' && pendingChangeId ? (
          <Pressable onPress={() => go(pendingChangeId)} style={styles.pending}>
            <Text variant="small" color={colors.ink}>
              Der er foreslået en ændring til aftalen.
            </Text>
            <Text variant="mono" style={styles.link}>
              Se ændringsforslaget →
            </Text>
          </Pressable>
        ) : null}

        {/* Ændre eller annullere: rigtige knapper, så man kan finde dem */}
        {(a.status === 'accepted' || (a.status === 'proposed' && proposedByMe)) && !cancelling ? (
          <View style={styles.manage}>
            <Text variant="label">Skal noget ændres?</Text>
            <View style={styles.actions}>
              {a.status === 'accepted' && onProposeChange && !pendingChangeId ? (
                <Button title="Foreslå ændring" size="sm" variant="ghost" onPress={() => onProposeChange(a)} />
              ) : null}
              <Button
                title={a.status === 'proposed' ? 'Træk forslaget tilbage' : 'Annullér aftalen'}
                size="sm"
                variant="danger"
                onPress={() => setCancelling(true)}
              />
            </View>
            {a.status === 'accepted' && onProposeChange && !pendingChangeId ? (
              <Text variant="small">Flyt dato eller tid, ret prisen eller antal {W.many}. Aftalen gælder, indtil {first} siger ja til ændringen.</Text>
            ) : null}
          </View>
        ) : null}
        {cancelling ? (
          <View style={styles.sub}>
            <Input label="Begrundelse (valgfri)" value={reason} onChangeText={setReason} placeholder="Fx “datoen passer ikke alligevel”" />
            <View style={styles.actions}>
              <Button
                title={a.status === 'proposed' ? 'Ja, træk forslaget tilbage' : 'Ja, annullér aftalen'}
                size="sm"
                variant="danger"
                onPress={() => run(() => cancelAgreement(a.id, reason), `Aftalen er annulleret. ${first} har fået besked her i samtalen og på mail.`)}
                loading={busy}
              />
              <Pressable onPress={() => setCancelling(false)}>
                <Text variant="mono" style={styles.link}>
                  Fortryd
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Gennemført: anmeld */}
        {/* Søger-opslaget kan lukkes, når man har fundet det, man søgte */}
        {a.status === 'completed' && listingToClose ? (
          <View style={styles.sub}>
            {closed ? (
              <Text variant="small">✓ Opslaget er markeret som fundet og vises ikke længere.</Text>
            ) : (
              <>
                <Text style={styles.subTitle}>Har du fundet det, du søgte?</Text>
                <Button title="Markér mit opslag som fundet" size="sm" variant="ghost" onPress={closeListing} />
              </>
            )}
          </View>
        ) : null}

        {/* Kun køberen anmelder den, der har udført arbejdet */}
        {a.status === 'completed' && role === 'seller' ? <Text variant="small">Aftalen er gennemført. {first} kan nu skrive en anmeldelse af dig.</Text> : null}
        {reviewOpen && role === 'buyer' && !reviewed ? (
          <View style={styles.sub}>
            <Text style={styles.subTitle}>{midReview ? `Hvordan går det med ${first}?` : `Anmeld ${first}`}</Text>
            {midReview ? (
              <Text variant="small">Du har haft {passedLessons} lektioner og kan anmelde forløbet nu. Du kan anmelde det én gang.</Text>
            ) : null}
            {reviewedBefore ? (
              <Text variant="small">Du har anmeldt {first} før. Du kan have én anmeldelse af hver person, så din nye anmeldelse erstatter den gamle.</Text>
            ) : null}
            <Stars value={rating} onChange={setRating} size={30} />
            <Input label="Hvordan gik det?" value={reviewText} onChangeText={setReviewText} multiline placeholder="Skriv et par linjer, andre kan bruge." />
            <Text variant="small">Din anmeldelse vises på {first}s profil med det samme.</Text>
            <Button
              title="Send anmeldelse"
              size="sm"
              onPress={() => (rating ? run(() => submitReview(a.id, rating, reviewText)) : setError('Vælg 1–5 stjerner.'))}
              loading={busy}
            />
          </View>
        ) : null}
        {reviewOpen && role === 'buyer' && reviewed ? <Text variant="small">Tak for din anmeldelse ✓</Text> : null}

        {showBookMore ? (
          <View style={styles.sub}>
            <Text style={styles.subTitle}>{single ? 'Book en ny lektion?' : a.status === 'completed' ? 'Fortsæt undervisningen?' : 'Forløbet er ved at slutte'}</Text>
            <Text variant="small">
              {single ? 'Lav et nyt forslag med samme tid og pris en uge senere.' : 'Lav et nyt forslag med samme tid og pris, der starter ugen efter sidste lektion.'}
            </Text>
            <View style={styles.actions}>
              <Button title={single ? 'Book en ny lektion' : 'Book flere lektioner'} size="sm" variant="ghost" onPress={() => onBookMore?.(a)} />
            </View>
          </View>
        ) : null}

        {error ? (
          <Text variant="mono" color={colors.danger}>
            → {error}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text variant="label">{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

// "Din tur" / "Jonathans tur" med farven på den, der skal handle
function Turn({ mine, text }: { mine: boolean; text: string }) {
  return (
    <View style={styles.turn}>
      <WhoDot mine={mine} />
      <Text style={styles.turnText}>{text}</Text>
    </View>
  );
}

// Én linje pr. person: har de markeret aftalen som udført?
function DoneRow({ mine, label, done }: { mine: boolean; label: string; done: boolean }) {
  return (
    <View style={styles.turn}>
      <WhoDot mine={mine} />
      <Text variant="small" color={colors.ink}>
        {label}: {done ? '✓ markeret som udført' : 'ikke markeret endnu'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, width: '100%', maxWidth: 460, alignSelf: 'center' },
  topLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardFull: { maxWidth: '100%', alignSelf: 'stretch' },
  doneInfo: { gap: 6, borderTopWidth: 1, borderTopColor: colors.soft, paddingTop: 12 },
  extras: { borderWidth: 1, borderColor: colors.soft, backgroundColor: colors.paper, padding: 10, gap: 6 },
  extraRow: { flexDirection: 'row', gap: 10 },
  extraLabel: { width: 120 },
  flex: { flex: 1 },
  deliveryBox: { borderWidth: 1, borderColor: colors.soft, padding: 10, gap: 6 },
  deliveryLabel: { fontFamily: fonts.bold },
  revBox: { gap: 8, backgroundColor: colors.paper, padding: 10 },
  checkItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  checkBox: { width: 20, height: 20, borderWidth: border, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  checkBoxOn: { backgroundColor: colors.green, borderColor: colors.green },
  tick: { color: colors.paper, fontFamily: fonts.bold, fontSize: 13, lineHeight: 15 },
  checkDone: { textDecorationLine: 'line-through', color: colors.muted },
  addRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  manage: { gap: 8, borderTopWidth: 1, borderTopColor: colors.soft, paddingTop: 12 },
  pending: { gap: 4, borderLeftWidth: 4, borderLeftColor: colors.ink, backgroundColor: colors.paper, padding: 10 },
  change: { borderLeftWidth: 4, borderLeftColor: colors.ink, backgroundColor: colors.paper, padding: 10, gap: 4 },
  before: { textDecorationLine: 'line-through', color: colors.muted },
  after: { fontFamily: fonts.bold, color: colors.ink },
  doneDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#3fbf6a', borderWidth: 1, borderColor: colors.paper },
  turn: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  turnText: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20 },
  doneBox: { gap: 4, borderWidth: 1, borderColor: colors.soft, backgroundColor: colors.paper, padding: 10 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: border, borderBottomColor: colors.ink },
  body: { padding: 14, gap: 10 },
  title: { fontFamily: fonts.condensed, fontSize: 22, lineHeight: 24 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, rowGap: 10 },
  fact: { gap: 2, flexShrink: 1 },
  factValue: { fontFamily: fonts.bold },
  desc: {},
  actions: { flexDirection: 'row', gap: 10, alignItems: 'center', flexWrap: 'wrap' },
  link: { textDecorationLine: 'underline', color: colors.muted },
  sub: { gap: 10, borderTopWidth: 1, borderTopColor: colors.soft, paddingTop: 12 },
  subTitle: { fontFamily: fonts.bold },
  warn: { backgroundColor: colors.yellow, borderWidth: border, borderColor: colors.ink, padding: 10, gap: 4 },
  lessonRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  notice: { backgroundColor: colors.green, padding: 10 },
  noticeText: { color: colors.paper, fontFamily: fonts.bold },
});
