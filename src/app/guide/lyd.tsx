import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { PageHead } from '@/components/PageHead';
import { Screen } from '@/components/Screen';
import { SegmentedTabs } from '@/components/SegmentedTabs';
import { Text } from '@/components/Text';
import { border, colors, fonts, narrowWidth, pagePadding } from '@/constants/theme';

// Guide: læg musik på SoundCloud (eller find dit Spotify-link) og vis det på Musiclinq.
// "Skærmbillederne" er forenklede tegninger, så de passer, selvom tjenesterne ændrer deres design lidt.
export default function SoundGuide() {
  const router = useRouter();
  const [tab, setTab] = useState<'soundcloud' | 'spotify'>('soundcloud');

  return (
    <Screen contentStyle={styles.content}>
      <PageHead title="Vis din musik" back="/profil/portefolje" backLabel="Min portefølje" />
      <Text>
        Læg dine numre ud på nettet og indsæt linket på Musiclinq. Så kan folk lytte direkte på din profil og dine opslag – uden at forlade siden.
      </Text>

      <SegmentedTabs
        segments={[
          { key: 'soundcloud', label: 'SoundCloud (gratis – anbefalet)' },
          { key: 'spotify', label: 'Spotify' },
        ]}
        value={tab}
        onChange={setTab}
        wrap
      />

      {tab === 'soundcloud' ? (
        <>
          <Step n={1} title="Lav en gratis profil på SoundCloud" text="Gå til soundcloud.com, og tryk “Create account”. Du kan logge ind med Google, Apple eller din mail. Det er gratis, og du kan lægge op til 3 timers musik op.">
            <Browser url="soundcloud.com">
              <View style={styles.rowEnd}>
                <MockButton>Sign in</MockButton>
                <MockButton primary point>
                  Create account
                </MockButton>
              </View>
            </Browser>
          </Step>

          <Step n={2} title="Tryk “Upload”" text="Øverst på siden står der “Upload”. Tryk på den. (Det er nemmest på en computer.)">
            <Browser url="soundcloud.com">
              <View style={styles.rowEnd}>
                <MockText>Home</MockText>
                <MockText>Feed</MockText>
                <MockButton primary point>
                  Upload
                </MockButton>
              </View>
            </Browser>
          </Step>

          <Step n={3} title="Vælg dit nummer" text="Træk lydfilen ind, eller tryk “Choose files” og find den på din computer. MP3 og WAV virker fint.">
            <Browser url="soundcloud.com/upload">
              <View style={styles.drop}>
                <Text style={styles.dropIcon}>♪</Text>
                <MockText>Drag and drop your tracks here</MockText>
                <MockButton primary point>
                  Choose files
                </MockButton>
              </View>
            </Browser>
          </Step>

          <Step
            n={4}
            title="Giv det en titel, og vælg “Public”"
            text="Skriv titlen på nummeret. Vælg “Public” (offentlig) – ellers kan afspilleren ikke vises på Musiclinq. Tryk “Upload” eller “Save” nederst.">
            <Browser url="soundcloud.com/upload">
              <MockField label="Title" value="Min single – Sommer" />
              <View style={styles.row}>
                <MockRadio on point>
                  Public
                </MockRadio>
                <MockRadio>Private</MockRadio>
              </View>
              <View style={styles.rowEnd}>
                <MockButton primary>Upload</MockButton>
              </View>
            </Browser>
          </Step>

          <Step n={5} title="Kopiér linket" text="Åbn dit nummer. Tryk “Share” (del) under nummeret, og tryk “Copy” for at kopiere linket.">
            <Browser url="soundcloud.com/dit-navn/min-single">
              <View style={styles.track}>
                <View style={styles.cover} />
                <View style={styles.flex}>
                  <MockText bold>Min single – Sommer</MockText>
                  <View style={styles.wave} />
                </View>
              </View>
              <View style={styles.row}>
                <MockButton point>Share</MockButton>
                <MockButton>Like</MockButton>
              </View>
              <View style={styles.popup}>
                <MockText small>https://soundcloud.com/dit-navn/min-single</MockText>
                <MockButton primary point>
                  Copy
                </MockButton>
              </View>
            </Browser>
          </Step>

          <MusiclinqSteps from={6} example="https://soundcloud.com/dit-navn/min-single" />
        </>
      ) : (
        <>
          <View style={styles.note}>
            <Text style={styles.noteTitle}>Bemærk: man kan ikke selv lægge musik op på Spotify</Text>
            <Text variant="small" color={colors.ink}>
              Musik kommer på Spotify gennem en “distributør” (fx DistroKid eller TuneCore). Det koster penge og tager typisk et par dage. Vil du bare vise et lydklip,
              så brug SoundCloud – det er gratis og tager fem minutter.
            </Text>
            <Text variant="small" color={colors.ink}>
              Har du allerede musik på Spotify? Så gør sådan her:
            </Text>
          </View>

          <Step n={1} title="Find dit nummer i Spotify" text="Åbn Spotify (app eller spotify.com), og find dit nummer, album eller din kunstnerside.">
            <Phone>
              <View style={styles.track}>
                <View style={styles.cover} />
                <View style={styles.flex}>
                  <MockText bold>Min single – Sommer</MockText>
                  <MockText small>Dit kunstnernavn</MockText>
                </View>
                <Text style={styles.dots}>⋯</Text>
              </View>
            </Phone>
          </Step>

          <Step n={2} title="Tryk på de tre prikker ⋯" text="Ved siden af nummeret er der tre prikker. Tryk på dem.">
            <Phone>
              <View style={styles.track}>
                <View style={styles.cover} />
                <View style={styles.flex}>
                  <MockText bold>Min single – Sommer</MockText>
                  <MockText small>Dit kunstnernavn</MockText>
                </View>
                <View style={styles.pointWrap}>
                  <Text style={styles.dots}>⋯</Text>
                  <Arrow />
                </View>
              </View>
            </Phone>
          </Step>

          <Step n={3} title="Tryk “Del” og så “Kopiér link”" text="I menuen trykker du “Del” (Share) og derefter “Kopiér link til nummer” (Copy link).">
            <Phone>
              <View style={styles.menu}>
                <MockText>Føj til playliste</MockText>
                <MockText>Gå til kunstner</MockText>
                <MockText bold>Del ›</MockText>
              </View>
              <View style={styles.menu}>
                <MockButton primary point>
                  Kopiér link til nummer
                </MockButton>
              </View>
            </Phone>
          </Step>

          <MusiclinqSteps from={4} example="https://open.spotify.com/track/…" />
        </>
      )}

      <View style={styles.done}>
        <Text style={styles.noteTitle}>Det virker også med YouTube</Text>
        <Text variant="small" color={colors.ink}>
          Har du en video på YouTube, så kopiér linket fra adresselinjen (eller “Del” → “Kopiér”) og indsæt det på samme måde.
        </Text>
      </View>

      <Pressable onPress={() => router.push('/profil/portefolje')} style={styles.cta}>
        <Text style={styles.ctaText}>Gå til Min portefølje →</Text>
      </Pressable>
    </Screen>
  );
}

// De sidste trin er de samme for SoundCloud og Spotify
function MusiclinqSteps({ from, example }: { from: number; example: string }) {
  return (
    <>
      <Step n={from} title="Gå til Min portefølje på Musiclinq" text="Tryk “Profil” → “Min portefølje” → “+ SoundCloud, Spotify eller YouTube”.">
        <Browser url="app.musiclinq.me/profil/portefolje" brand>
          <MockText bold>MIN PORTEFØLJE</MockText>
          <View style={styles.row}>
            <MockButton>Upload billede</MockButton>
            <MockButton primary point brand>
              + SoundCloud, Spotify eller YouTube
            </MockButton>
          </View>
        </Browser>
      </Step>
      <Step n={from + 1} title="Indsæt linket, og tryk “Gem link”" text="Sæt linket ind i feltet “Adresse” (hold fingeren nede og vælg “Sæt ind”). Skriv en titel, hvis du vil. Tryk “Gem link”.">
        <Browser url="app.musiclinq.me/profil/portefolje" brand>
          <MockField label="Adresse" value={example} />
          <MockField label="Titel (valgfri)" value="Min single – Sommer" />
          <View style={styles.row}>
            <MockButton primary point brand>
              Gem link
            </MockButton>
          </View>
        </Browser>
      </Step>
      <Step n={from + 2} title="Færdig! Nu kan folk lytte" text="Afspilleren vises på din profil. Du kan også indsætte linket i feltet “Lyd og video”, når du laver et opslag.">
        <Browser url="app.musiclinq.me/p/dit-navn" brand>
          <View style={styles.player}>
            <View style={styles.playBtn}>
              <Text style={styles.playIcon}>▶</Text>
            </View>
            <View style={styles.flex}>
              <MockText bold>Min single – Sommer</MockText>
              <View style={styles.wave} />
            </View>
          </View>
        </Browser>
      </Step>
    </>
  );
}

function Step({ n, title, text, children }: { n: number; title: string; text: string; children: React.ReactNode }) {
  return (
    <View style={styles.step}>
      <View style={styles.stepHead}>
        <View style={styles.num}>
          <Text style={styles.numText}>{n}</Text>
        </View>
        <Text style={styles.stepTitle}>{title}</Text>
      </View>
      <Text variant="small" color={colors.ink}>
        {text}
      </Text>
      <View style={styles.shot}>{children}</View>
    </View>
  );
}

// Forenklet browservindue
function Browser({ url, children, brand }: { url: string; children: React.ReactNode; brand?: boolean }) {
  return (
    <View style={styles.browser}>
      <View style={[styles.bar, brand && styles.barBrand]}>
        <View style={styles.dotsRow}>
          <View style={styles.winDot} />
          <View style={styles.winDot} />
          <View style={styles.winDot} />
        </View>
        <View style={styles.url}>
          <Text style={styles.urlText} numberOfLines={1}>
            {url}
          </Text>
        </View>
      </View>
      <View style={styles.page}>{children}</View>
    </View>
  );
}

// Forenklet telefon
function Phone({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.phone}>
      <View style={styles.notch} />
      <View style={styles.page}>{children}</View>
    </View>
  );
}

function MockButton({ children, primary, point, brand }: { children: React.ReactNode; primary?: boolean; point?: boolean; brand?: boolean }) {
  return (
    <View style={styles.pointWrap}>
      <View style={[styles.mBtn, primary && (brand ? styles.mBtnBrand : styles.mBtnPrimary), point && styles.mBtnPoint]}>
        <Text style={[styles.mBtnText, primary && !brand && styles.mBtnTextPrimary]}>{children}</Text>
      </View>
      {point ? <Arrow /> : null}
    </View>
  );
}

function MockText({ children, bold, small }: { children: React.ReactNode; bold?: boolean; small?: boolean }) {
  return <Text style={[styles.mText, bold && styles.mTextBold, small && styles.mTextSmall]}>{children}</Text>;
}

function MockField({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.mField}>
      <Text style={styles.mFieldLabel}>{label}</Text>
      <Text style={styles.mFieldValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function MockRadio({ children, on, point }: { children: React.ReactNode; on?: boolean; point?: boolean }) {
  return (
    <View style={styles.pointWrap}>
      <View style={styles.radioRow}>
        <View style={[styles.radio, on && styles.radioOn]} />
        <Text style={styles.mText}>{children}</Text>
      </View>
      {point ? <Arrow /> : null}
    </View>
  );
}

// Gul pil: "tryk her"
function Arrow() {
  return (
    <View style={styles.arrow}>
      <Text style={styles.arrowText} numberOfLines={1}>
        ↑ tryk her
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { maxWidth: narrowWidth + pagePadding * 2, gap: 18, paddingBottom: 40 },
  step: { gap: 8, borderTopWidth: 1, borderTopColor: colors.soft, paddingTop: 16 },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  num: { width: 30, height: 30, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  numText: { color: colors.yellow, fontFamily: fonts.bold, fontSize: 16 },
  stepTitle: { fontFamily: fonts.condensed, fontSize: 22, lineHeight: 26, flex: 1 },
  shot: { marginTop: 4, maxWidth: 520 },

  browser: { borderWidth: border, borderColor: colors.ink, backgroundColor: '#ffffff', overflow: 'hidden' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#e7e3da', paddingHorizontal: 10, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: colors.soft },
  barBrand: { backgroundColor: colors.ink },
  dotsRow: { flexDirection: 'row', gap: 4 },
  winDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.soft },
  url: { flex: 1, backgroundColor: '#ffffff', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  urlText: { fontFamily: fonts.mono, fontSize: 11, color: colors.muted },
  page: { padding: 14, gap: 12 },
  phone: { borderWidth: border, borderColor: colors.ink, backgroundColor: '#ffffff', borderRadius: 22, maxWidth: 300, overflow: 'hidden', paddingTop: 10 },
  notch: { alignSelf: 'center', width: 70, height: 8, borderRadius: 4, backgroundColor: colors.ink },

  row: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', alignItems: 'flex-start' },
  rowEnd: { flexDirection: 'row', gap: 10, justifyContent: 'flex-end', alignItems: 'flex-start', flexWrap: 'wrap' },
  flex: { flex: 1, gap: 4 },

  mBtn: { borderWidth: 1, borderColor: '#bdb8ae', borderRadius: 4, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#ffffff' },
  mBtnPrimary: { backgroundColor: '#3a3833', borderColor: '#3a3833' },
  mBtnBrand: { backgroundColor: colors.yellow, borderColor: colors.ink, borderRadius: 0 },
  mBtnPoint: { borderWidth: 2, borderColor: colors.accent },
  mBtnText: { fontFamily: fonts.medium, fontSize: 13, color: colors.ink },
  mBtnTextPrimary: { color: '#ffffff' },
  mText: { fontFamily: fonts.regular, fontSize: 13, color: colors.ink },
  mTextBold: { fontFamily: fonts.bold },
  mTextSmall: { fontSize: 11, color: colors.muted },
  mField: { borderBottomWidth: 1, borderBottomColor: '#bdb8ae', paddingBottom: 4, gap: 2 },
  mFieldLabel: { fontFamily: fonts.mono, fontSize: 10, color: colors.muted, textTransform: 'uppercase' },
  mFieldValue: { fontFamily: fonts.regular, fontSize: 13, color: colors.ink },
  radioRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 },
  radio: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#8a857b' },
  radioOn: { borderColor: colors.accent, backgroundColor: colors.accent },

  pointWrap: { alignItems: 'center', gap: 3 },
  arrow: { backgroundColor: colors.yellow, borderWidth: 1, borderColor: colors.ink, paddingHorizontal: 6, paddingVertical: 1 },
  arrowText: { fontFamily: fonts.bold, fontSize: 11, color: colors.ink, lineHeight: 14 },

  drop: { borderWidth: 2, borderStyle: 'dashed', borderColor: '#bdb8ae', alignItems: 'center', padding: 16, gap: 8 },
  dropIcon: { fontSize: 26, color: colors.muted },
  track: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cover: { width: 44, height: 44, backgroundColor: '#d9b45a' },
  wave: { height: 14, backgroundColor: '#d6d2c9' },
  popup: { borderWidth: 1, borderColor: '#bdb8ae', padding: 10, gap: 8, alignItems: 'flex-start' },
  dots: { fontSize: 22, color: colors.ink, paddingHorizontal: 6 },
  menu: { borderWidth: 1, borderColor: '#d6d2c9', padding: 10, gap: 8, alignItems: 'flex-start' },
  player: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: '#d6d2c9', padding: 10 },
  playBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  playIcon: { color: '#ffffff', fontSize: 14 },

  note: { borderLeftWidth: 4, borderLeftColor: colors.yellow, backgroundColor: colors.card, padding: 12, gap: 6 },
  noteTitle: { fontFamily: fonts.bold, fontSize: 15 },
  done: { borderLeftWidth: 4, borderLeftColor: colors.accent, backgroundColor: colors.card, padding: 12, gap: 4 },
  cta: { alignSelf: 'flex-start', backgroundColor: colors.ink, paddingHorizontal: 16, paddingVertical: 12 },
  ctaText: { fontFamily: fonts.condensedBold, fontSize: 18, color: colors.paper, textTransform: 'uppercase' },
});
