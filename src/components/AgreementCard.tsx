import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { border, colors, fonts } from '@/constants/theme';
import {
  formatTimeRange,
  agreementError,
  agreementStatusLabel,
  cancelAgreement,
  markAgreementDone,
  myRole,
  respondAgreement,
  submitReview,
} from '@/lib/agreements';
import { formatDateDa } from '@/lib/dates';
import type { Agreement } from '@/lib/types';

import { Button } from './Button';
import { Input } from './Input';
import { Stars } from './Stars';
import { Text } from './Text';

const kr = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 0 });

type Props = {
  agreement: Agreement;
  me: string;
  otherName: string;
  /** true hvis jeg allerede har anmeldt denne aftale */
  reviewed: boolean;
  onChanged: () => void;
};

// Aftalen som kort i samtalen – med de knapper, der giver mening for status og min rolle
export function AgreementCard({ agreement: a, me, otherName, reviewed, onChanged }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const [rating, setRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [notice, setNotice] = useState('');

  const role = myRole(a, me);
  const proposedByMe = a.proposed_by === me;
  const myDone = role === 'buyer' ? a.buyer_done_at : a.seller_done_at;
  const theirDone = role === 'buyer' ? a.seller_done_at : a.buyer_done_at;
  const first = otherName.split(' ')[0] ?? otherName;

  async function run(fn: () => Promise<unknown>, done?: string) {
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
    a.status === 'completed' ? colors.green : a.status === 'accepted' ? colors.accent : a.status === 'proposed' ? colors.yellow : colors.soft;
  const toneText = a.status === 'proposed' || a.status === 'declined' || a.status === 'cancelled' ? colors.ink : colors.paper;

  return (
    <View style={styles.card}>
      <View style={[styles.top, { backgroundColor: tone }]}>
        <Text variant="label" color={toneText}>
          Aftale · {agreementStatusLabel[a.status]}
        </Text>
        <Text variant="label" color={toneText}>
          {role === 'seller' ? 'Du udfører' : 'Du køber'}
        </Text>
      </View>

      <View style={styles.body}>
        <Text style={styles.title}>{a.title}</Text>
        <View style={styles.facts}>
          <Fact label="Pris" value={a.price != null ? `${kr.format(a.price)} kr.` : 'Aftales'} />
          <Fact
            label={a.lesson_count > 1 ? 'Første lektion' : 'Dato'}
            value={a.date ? formatDateDa(a.date) + (a.start_time ? ' · ' + formatTimeRange(a.start_time, a.end_time) : '') : 'Ikke sat'}
          />
          {a.lesson_count > 1 ? <Fact label="Lektioner" value={`${a.lesson_count} · hver uge`} /> : null}
        </View>
        {notice ? (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>✓ {notice}</Text>
          </View>
        ) : null}
        {a.description ? <Text style={styles.desc}>{a.description}</Text> : null}
        <Text variant="small">Betaling aftaler I selv – Musiclinq holder ikke på pengene.</Text>

        {a.status === 'cancelled' && a.cancel_reason ? <Text variant="small">Begrundelse: {a.cancel_reason}</Text> : null}

        {/* Afventer svar */}
        {a.status === 'proposed' && !proposedByMe ? (
          <View style={styles.actions}>
            <Button title="Acceptér aftalen" size="sm" onPress={() => run(() => respondAgreement(a.id, true))} loading={busy} />
            <Button title="Afvis aftalen" size="sm" variant="ghost" onPress={() => run(() => respondAgreement(a.id, false))} disabled={busy} />
          </View>
        ) : null}
        {a.status === 'proposed' && proposedByMe ? <Text variant="small">Venter på, at {first} svarer.</Text> : null}

        {/* Aftalt: markér udført */}
        {a.status === 'accepted' ? (
          <>
            <Text variant="small">
              {myDone && !theirDone ? `Du har markeret den som udført. Venter på ${first}.` : null}
              {!myDone && theirDone ? `${first} har markeret den som udført.` : null}
              {!myDone && !theirDone ? 'Tryk “Markér som udført”, når arbejdet er lavet. Når I begge har gjort det, kan køberen skrive en anmeldelse.' : null}
            </Text>
            {!myDone ? (
              <View style={styles.actions}>
                <Button title="Markér som udført" size="sm" onPress={() => run(() => markAgreementDone(a.id))} loading={busy} />
              </View>
            ) : null}
          </>
        ) : null}

        {/* Annullér */}
        {(a.status === 'accepted' || (a.status === 'proposed' && proposedByMe)) && !cancelling ? (
          <Pressable onPress={() => setCancelling(true)}>
            <Text variant="mono" style={styles.link}>
              {a.status === 'proposed' ? 'Træk forslaget tilbage' : 'Annullér aftalen'}
            </Text>
          </Pressable>
        ) : null}
        {cancelling ? (
          <View style={styles.sub}>
            <Input label="Begrundelse (valgfri)" value={reason} onChangeText={setReason} placeholder="Fx “datoen passer ikke alligevel”" />
            <View style={styles.actions}>
              <Button
                title="Annullér aftalen"
                size="sm"
                variant="ghost"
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
        {/* Kun køberen anmelder den, der har udført arbejdet */}
        {a.status === 'completed' && role === 'seller' ? <Text variant="small">Aftalen er gennemført. {first} kan nu skrive en anmeldelse af dig.</Text> : null}
        {a.status === 'completed' && role === 'buyer' && !reviewed ? (
          <View style={styles.sub}>
            <Text style={styles.subTitle}>Anmeld {first}</Text>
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
        {a.status === 'completed' && role === 'buyer' && reviewed ? <Text variant="small">Tak for din anmeldelse ✓</Text> : null}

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

const styles = StyleSheet.create({
  card: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, width: '100%', maxWidth: 460, alignSelf: 'center' },
  top: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: border, borderBottomColor: colors.ink },
  body: { padding: 14, gap: 10 },
  title: { fontFamily: fonts.condensed, fontSize: 22, lineHeight: 24 },
  facts: { flexDirection: 'row', gap: 24 },
  fact: { gap: 2 },
  factValue: { fontFamily: fonts.bold },
  desc: {},
  actions: { flexDirection: 'row', gap: 10, alignItems: 'center', flexWrap: 'wrap' },
  link: { textDecorationLine: 'underline', color: colors.muted },
  sub: { gap: 10, borderTopWidth: 1, borderTopColor: colors.soft, paddingTop: 12 },
  subTitle: { fontFamily: fonts.bold },
  notice: { backgroundColor: colors.green, padding: 10 },
  noticeText: { color: colors.paper, fontFamily: fonts.bold },
});
