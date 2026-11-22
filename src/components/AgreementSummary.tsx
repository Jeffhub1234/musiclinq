import Feather from '@expo/vector-icons/Feather';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { DepartmentKey } from '@/constants/departments';
import { border, colors, fonts } from '@/constants/theme';
import { agreementError, agreementHeadline, formatTimeRange, isWeekly, respondAgreement, lessonSlots, myRole, possessive, roleLine } from '@/lib/agreements';
import { formatDateDa, todayIso } from '@/lib/dates';
import type { Agreement } from '@/lib/types';

import { extraFacts, seriesWords } from '@/lib/agreementExtras';

import { Button } from './Button';
import { Text } from './Text';
import { WhoDot } from './WhoDot';

const kr = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 0 });

// Aftalen som et kort i samtalen: det vigtigste + hvad der skal ske nu. Tryk for at åbne aftalen.
export function AgreementSummary({
  agreement: a,
  me,
  otherName,
  department,
  reviewed,
  onOpen,
  onChanged,
}: {
  agreement: Agreement;
  me: string;
  otherName: string;
  department?: DepartmentKey | null;
  reviewed: boolean;
  onOpen: () => void;
  /** Efter man har svaret direkte på kortet */
  onChanged?: () => void;
}) {
  const role = myRole(a, me);
  const first = otherName.split(' ')[0] ?? otherName;
  const proposedByMe = a.proposed_by === me;
  const closed = a.status === 'declined' || a.status === 'cancelled';
  const today = todayIso();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function answer(accept: boolean) {
    setBusy(true);
    setError('');
    try {
      await respondAgreement(a.id, accept);
      onChanged?.();
    } catch (e) {
      setError(agreementError(e));
    } finally {
      setBusy(false);
    }
  }

  // Lukkede aftaler fylder kun én linje
  if (closed) {
    return (
      <Pressable
        onPress={onOpen}
        style={({ hovered }: { hovered?: boolean }) => [
          styles.closed,
          { borderLeftColor: a.status === 'cancelled' ? colors.danger : colors.muted },
          hovered && styles.closedHover,
        ]}>
        <Feather name={a.status === 'cancelled' ? 'slash' : 'x-circle'} size={14} color={a.status === 'cancelled' ? colors.danger : colors.muted} />
        <Text variant="label" style={styles.closedText} numberOfLines={1}>
          {agreementHeadline(a)} · {a.title}
        </Text>
        <Text variant="label">Se →</Text>
      </Pressable>
    );
  }

  const next = lessonSlots(a).find((s) => s.date >= today && !(a.cancelled_dates ?? []).includes(s.date));
  const W = seriesWords(department);
  // Produktion: næste levering i stedet for en dato
  const nextDelivery = a.deliveries?.find((d) => !d.delivered_at);
  const whenLabel = a.deliveries?.length
    ? nextDelivery
      ? 'Næste levering'
      : 'Leveringer'
    : a.lesson_count > 1
      ? next
        ? `Næste ${W.one}`
        : `Første ${W.one}`
      : department === 'produktion'
        ? 'Deadline'
        : 'Dato';
  const whenDate = a.deliveries?.length
    ? nextDelivery
      ? nextDelivery.label
      : 'Alt er leveret ✓'
    : next
      ? formatDateDa(next.date)
      : a.date
        ? formatDateDa(a.date)
        : department === 'produktion'
          ? 'Ingen'
          : 'Ikke sat';
  const whenTime = a.deliveries?.length
    ? nextDelivery?.due
      ? `Deadline ${formatDateDa(nextDelivery.due)}`
      : ''
    : next?.start
      ? formatTimeRange(next.start, next.end)
      : !next && a.start_time
        ? formatTimeRange(a.start_time, a.end_time)
        : '';
  const price =
    a.price == null
      ? 'Aftales'
      : a.payment_plan === 'per_lesson' && a.lesson_count > 1
        ? `${kr.format(Math.round(a.price / a.lesson_count))} kr. pr. lektion`
        : `${kr.format(a.price)} kr.`;

  // Hvad skal der ske nu – og hvem skal gøre det?
  let action: { mine: boolean; text: string } | null = null;
  if (a.status === 'proposed') action = proposedByMe ? { mine: false, text: `${possessive(first)} tur – venter på svar` } : { mine: true, text: `Din tur – ${first} venter på dit svar` };
  else if (a.status === 'completed' && role === 'buyer' && !reviewed) action = { mine: true, text: `Skriv en anmeldelse af ${first}` };

  const dark = a.status === 'accepted';
  const tone = a.status === 'completed' ? colors.green : dark ? colors.ink : colors.soft;
  const toneText = a.status === 'proposed' ? colors.ink : colors.paper;

  return (
    <Pressable
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`Åbn aftalen ${a.title}`}
      style={({ hovered }: { hovered?: boolean }) => [styles.card, hovered && styles.cardHover]}>
      <View style={[styles.top, { backgroundColor: tone }]}>
        <View style={styles.topLeft}>
          {a.status === 'accepted' ? <View style={styles.doneDot} /> : a.status === 'proposed' ? <WhoDot mine={proposedByMe} /> : null}
          <Text variant="label" color={toneText}>
            {agreementHeadline(a)}
          </Text>
        </View>
        <Text variant="label" color={toneText} numberOfLines={1} style={styles.role}>
          {roleLine(role, first, department)}
        </Text>
      </View>
      <View style={styles.body}>
        <Text style={styles.title}>{a.title}</Text>
        {/* Tydelige felter i stedet for én lang linje */}
        <View style={styles.facts}>
          <View style={styles.fact}>
            <Text variant="label">{whenLabel}</Text>
            <Text style={styles.value}>{whenDate}</Text>
            {whenTime ? <Text variant="small" color={colors.ink}>{whenTime}</Text> : null}
          </View>
          <View style={styles.fact}>
            <Text variant="label">Pris</Text>
            <Text style={styles.value}>{price}</Text>
          </View>
          {a.lesson_count > 1 ? (
            <View style={styles.fact}>
              <Text variant="label">{W.Many}</Text>
              <Text style={styles.value}>{a.lesson_count}</Text>
              <Text variant="small" color={colors.ink}>
                {isWeekly(a) ? 'én om ugen' : 'forskellige tider'}
              </Text>
            </View>
          ) : null}
        </View>
        {/* Detaljerne: hvad der leveres, sted, hvad der er med … */}
        {extraFacts(department, a.extra).length || a.description ? (
          <View style={styles.details}>
            {extraFacts(department, a.extra)
              .slice(0, 4)
              .map((f) => (
                <Text key={f.label} variant="small" color={colors.ink} numberOfLines={2}>
                  <Text variant="small" style={styles.detailLabel}>
                    {f.label}:{' '}
                  </Text>
                  {f.value}
                </Text>
              ))}
            {a.description ? (
              <Text variant="small" numberOfLines={2}>
                {a.description}
              </Text>
            ) : null}
          </View>
        ) : null}
        {action ? (
          <View style={styles.action}>
            <WhoDot mine={action.mine} />
            <Text style={styles.actionText}>{action.text}</Text>
          </View>
        ) : null}
        {/* Din tur: svar direkte her – eller åbn aftalen for alle detaljer */}
        {a.status === 'proposed' && !proposedByMe ? (
          <View style={styles.answer}>
            <Button title={a.replaces ? 'Acceptér ændringen' : 'Acceptér'} size="sm" loading={busy} onPress={() => answer(true)} />
            <Button title="Afvis" size="sm" variant="ghost" disabled={busy} onPress={() => answer(false)} />
          </View>
        ) : null}
        {error ? (
          <Text variant="small" color={colors.danger}>
            {error}
          </Text>
        ) : null}
        <Text variant="label" style={styles.open}>
          {a.status === 'proposed' && !proposedByMe ? 'Se detaljer, eller foreslå en ændring →' : 'Åbn aftalen →'}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, width: '100%', maxWidth: 460, alignSelf: 'center' },
  cardHover: { transform: [{ translateY: -2 }], shadowColor: colors.ink, shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: border, borderBottomColor: colors.ink },
  topLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  role: { flexShrink: 1, textAlign: 'right' },
  doneDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#3fbf6a', borderWidth: 1, borderColor: colors.paper },
  body: { padding: 14, gap: 6 },
  title: { fontFamily: fonts.condensed, fontSize: 20, lineHeight: 24 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, rowGap: 10, marginTop: 4 },
  fact: { gap: 1, minWidth: 90 },
  value: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, color: colors.ink },
  action: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  actionText: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20 },
  open: { alignSelf: 'flex-end', color: colors.ink, marginTop: 4 },
  details: { borderTopWidth: 1, borderTopColor: colors.soft, paddingTop: 8, marginTop: 4, gap: 3 },
  detailLabel: { fontFamily: fonts.bold, color: colors.ink },
  answer: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 6 },
  closed: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.soft,
    borderLeftWidth: 4,
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    paddingVertical: 8,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
  closedHover: { borderColor: colors.ink },
  closedText: { flexShrink: 1, flex: 1 },
});
