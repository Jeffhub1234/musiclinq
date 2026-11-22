import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Input } from '@/components/Input';
import { PageHead } from '@/components/PageHead';
import { PortfolioList } from '@/components/PortfolioList';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { colors, fonts, narrowWidth, pagePadding } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { detectProvider, normalizeUrl, providerLabel } from '@/lib/links';
import { supabase } from '@/lib/supabase';
import type { PortfolioItem } from '@/lib/types';
import { confirmAsync } from '@/lib/confirm';
import { shrinkImage } from '@/lib/images';
import { removeFile, uploadErrorMessage, uploadFile, type PickedFile } from '@/lib/upload';


export default function PortfolioScreen() {
  const router = useRouter();
  const { session, profile } = useSession();
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'audio' | 'image' | 'link' | null>(null);

  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [showLink, setShowLink] = useState(false);

  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;
    let active = true;
    supabase
      .from('portfolio_items')
      .select('*')
      .eq('profile_id', userId)
      .order('sort')
      .order('created_at')
      .then(({ data }) => {
        if (!active) return;
        setItems((data as PortfolioItem[]) ?? []);
        setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  if (!userId) return null;


  async function insert(row: Omit<PortfolioItem, 'id' | 'profile_id' | 'sort' | 'created_at'>) {
    const sort = items.length ? Math.max(...items.map((i) => i.sort)) + 1 : 0;
    const { data, error } = await supabase
      .from('portfolio_items')
      .insert({ ...row, profile_id: userId, sort })
      .select('*')
      .single();
    if (error) throw error;
    setItems((cur) => [...cur, data as PortfolioItem]);
  }

  async function addUpload(kind: 'audio' | 'image', picked: PickedFile, title: string) {
    setBusy(kind);
    setError('');
    let uploaded: { path: string; url: string } | null = null;
    try {
      uploaded = await uploadFile('portfolio', userId!, picked);
      await insert({ kind, title, url: uploaded.url, provider: null, storage_path: uploaded.path });
    } catch (e) {
      // Ryd op, hvis rækken ikke kunne oprettes (fx over grænsen på 5)
      if (uploaded) removeFile('portfolio', uploaded.path).catch(() => {});
      setError(uploadErrorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function pickImage() {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (result.canceled || !result.assets[0]) return;
    await addUpload('image', await shrinkImage(result.assets[0]), '');
  }

  async function addLink() {
    const url = normalizeUrl(linkUrl);
    if (!url) return setError('Det ligner ikke en adresse.');
    setBusy('link');
    setError('');
    try {
      const provider = detectProvider(url);
      await insert({ kind: 'link', title: linkTitle.trim() || providerLabel[provider], url, provider, storage_path: null });
      setLinkUrl('');
      setLinkTitle('');
      setShowLink(false);
    } catch {
      setError('Kunne ikke gemme linket. Prøv igen.');
    } finally {
      setBusy(null);
    }
  }

  async function remove(item: PortfolioItem) {
    if (!(await confirmAsync('Slet fra porteføljen?', item.title || 'Det kan ikke fortrydes.'))) return;
    setError('');
    const { error } = await supabase.from('portfolio_items').delete().eq('id', item.id);
    if (error) return setError('Kunne ikke slette. Prøv igen.');
    if (item.storage_path) removeFile('portfolio', item.storage_path).catch(() => {});
    setItems((cur) => cur.filter((i) => i.id !== item.id));
  }

  async function move(item: PortfolioItem, dir: -1 | 1) {
    const idx = items.findIndex((i) => i.id === item.id);
    const other = items[idx + dir];
    if (!other) return;
    const next = [...items];
    next[idx] = { ...other, sort: item.sort };
    next[idx + dir] = { ...item, sort: other.sort };
    // Hvis to har samme sort (gamle rækker), giver vi dem nye tal
    if (item.sort === other.sort) {
      next[idx] = { ...other, sort: idx };
      next[idx + dir] = { ...item, sort: idx + dir };
    }
    setItems(next);
    await Promise.all([
      supabase.from('portfolio_items').update({ sort: next[idx]!.sort }).eq('id', next[idx]!.id),
      supabase.from('portfolio_items').update({ sort: next[idx + dir]!.sort }).eq('id', next[idx + dir]!.id),
    ]);
  }

  return (
    <Screen contentStyle={styles.content}>
      <PageHead
        title="Min portefølje"
        right={
          profile?.username ? (
            <Button
              title="Se min offentlige profil →"
              size="sm"
              variant="yellow"
              onPress={() => router.push({ pathname: '/p/[username]', params: { username: profile.username! } })}
            />
          ) : undefined
        }
      />
      <Text variant="small">
        Vis, hvad du kan: musik, videoer og billeder. Det vises på din profil.
      </Text>
      <View style={styles.tip}>
        <Text style={styles.tipTitle}>Har du lydklip?</Text>
        <Text variant="small" color={colors.ink}>
          Læg dem på SoundCloud (gratis) og indsæt linket her. Så kan folk lytte direkte på din profil – med SoundCloud’s egen afspiller. Spotify- og
          YouTube-links virker på samme måde.
        </Text>
        <Text variant="mono" style={styles.guideLink} onPress={() => router.push('/guide/lyd')}>
          Se guiden – sådan gør du, trin for trin →
        </Text>
      </View>

      <View style={styles.addRow}>
        <Button title="Upload billede" variant="ghost" size="sm" onPress={pickImage} loading={busy === 'image'} disabled={busy !== null} />
        <Button title="+ SoundCloud, Spotify eller YouTube" size="sm" onPress={() => setShowLink((s) => !s)} disabled={busy !== null} />
      </View>

      {showLink ? (
        <Card padding={16}>
          <View style={styles.linkForm}>
            <Input label="Adresse" value={linkUrl} onChangeText={setLinkUrl} placeholder="Fx https://soundcloud.com/dit-navn/dit-nummer" autoCapitalize="none" autoCorrect={false} keyboardType="url" />
            <Input label="Titel (valgfri)" value={linkTitle} onChangeText={setLinkTitle} placeholder="Fx “Min single – Sommer”" />
            <Button title="Gem link" size="sm" onPress={addLink} loading={busy === 'link'} />
          </View>
        </Card>
      ) : null}

      {error ? (
        <Text variant="mono" color={colors.danger}>
          → {error}
        </Text>
      ) : null}

      {loaded && items.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="small">Ingen ting endnu. Lydklip må fylde 10 MB hver.</Text>
        </View>
      ) : null}

      <PortfolioList
        items={items}
        actions={(item) => {
          const idx = items.findIndex((i) => i.id === item.id);
          return (
            <>
              <Button title="↑ Flyt op" variant="ghost" size="sm" onPress={() => move(item, -1)} disabled={idx === 0} />
              <Button title="↓ Flyt ned" variant="ghost" size="sm" onPress={() => move(item, 1)} disabled={idx === items.length - 1} />
              <Button title="Slet fra portefølje" variant="ghost" size="sm" onPress={() => remove(item)} />
            </>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  tip: { borderLeftWidth: 4, borderLeftColor: colors.accent, backgroundColor: colors.card, padding: 12, gap: 4 },
  tipTitle: { fontFamily: fonts.bold },
  guideLink: { textDecorationLine: 'underline', color: colors.accent, marginTop: 4 },
  content: { maxWidth: narrowWidth + pagePadding * 2, gap: 16 },
  addRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  linkForm: { gap: 14 },
  empty: { borderWidth: 2, borderStyle: 'dashed', borderColor: colors.muted, padding: 16 },
});
