import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { GenrePicker } from '@/components/GenrePicker';
import { Input } from '@/components/Input';
import { PageHead } from '@/components/PageHead';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { colors, narrowWidth, pagePadding } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { cleanEmail, cleanPhone, normalizeUrl, profileLinkFields } from '@/lib/links';
import { supabase } from '@/lib/supabase';
import type { PostalCode, ProfileLinks } from '@/lib/types';
import { shrinkImage } from '@/lib/images';
import { pathFromPublicUrl, removeFile, uploadErrorMessage, uploadFile } from '@/lib/upload';
import { usernameAvailable, usernameProblem } from '@/lib/username';

export default function EditProfileScreen() {
  const router = useRouter();
  const { session, profile, refreshProfile } = useSession();

  const [name, setName] = useState(profile?.name ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [usernameNote, setUsernameNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [headline, setHeadline] = useState(profile?.headline ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [postal, setPostal] = useState(profile?.postal_code ?? '');
  const [place, setPlace] = useState<PostalCode | null>(
    profile?.postal_code && profile.city && profile.region ? { code: profile.postal_code, city: profile.city, region: profile.region } : null,
  );
  const [genres, setGenres] = useState<string[]>(profile?.genres ?? []);
  const [links, setLinks] = useState<ProfileLinks>(profile?.links ?? {});
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const lookup = useRef(0);
  const usernameCheck = useRef(0);

  if (!session || !profile) return null;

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

  function onUsernameChange(text: string) {
    const u = text.toLowerCase().replace(/[^a-z0-9_]/g, '');
    setUsername(u);
    const id = ++usernameCheck.current;
    const problem = usernameProblem(u);
    if (problem) {
      setUsernameNote({ ok: false, text: problem });
      return;
    }
    setUsernameNote(null);
    usernameAvailable(u, session!.user.id).then((free) => {
      if (id === usernameCheck.current) setUsernameNote(free ? { ok: true, text: 'Ledigt ✓' } : { ok: false, text: 'Det brugernavn er optaget.' });
    });
  }

  async function pickAvatar() {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setAvatarBusy(true);
    setError('');
    try {
      const old = pathFromPublicUrl('avatars', avatarUrl);
      const { url } = await uploadFile('avatars', session!.user.id, await shrinkImage(asset, 600));
      // Gem med det samme, så billedet ikke går tabt, hvis man forlader siden
      const { error } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', session!.user.id);
      if (error) throw error;
      setAvatarUrl(url);
      if (old) removeFile('avatars', old).catch(() => {});
      await refreshProfile();
    } catch (e) {
      setError(uploadErrorMessage(e));
    } finally {
      setAvatarBusy(false);
    }
  }

  async function save() {
    if (!name.trim()) return setError('Skriv dit navn.');
    const problem = usernameProblem(username);
    if (problem) return setError(`Brugernavn: ${problem}`);
    if (usernameNote && !usernameNote.ok) return setError(`Brugernavn: ${usernameNote.text}`);
    if (postal.trim() && !place) return setError('Det postnummer findes ikke.');

    const cleanLinks: ProfileLinks = {};
    for (const f of profileLinkFields) {
      const raw = links[f.key]?.trim();
      if (!raw) continue;
      const url = normalizeUrl(raw);
      if (!url) return setError(`${f.label}: det ligner ikke en adresse.`);
      cleanLinks[f.key] = url;
    }
    if (links.email?.trim()) {
      const e = cleanEmail(links.email);
      if (!e) return setError('Kontakt-mail: det ligner ikke en e-mailadresse.');
      cleanLinks.email = e;
    }
    if (links.phone?.trim()) {
      const p = cleanPhone(links.phone);
      if (!p) return setError('Telefon: skriv et telefonnummer, fx 12 34 56 78.');
      cleanLinks.phone = p;
    }

    setBusy(true);
    setError('');
    const { error } = await supabase
      .from('profiles')
      .update({
        name: name.trim(),
        username,
        headline: headline.trim() || null,
        bio: bio.trim() || null,
        postal_code: place?.code ?? null,
        city: place?.city ?? null,
        region: place?.region ?? null,
        genres,
        links: cleanLinks,
      })
      .eq('id', session!.user.id);
    setBusy(false);
    if (error) {
      setError(error.code === '23505' ? 'Det brugernavn er optaget.' : 'Kunne ikke gemme. Prøv igen.');
      return;
    }
    await refreshProfile();
    router.replace({ pathname: '/p/[username]', params: { username } });
  }

  return (
    <Screen contentStyle={styles.content}>
      <PageHead title="Redigér profil" />

      <View style={styles.avatarRow}>
        <Avatar name={name || profile.name} url={avatarUrl} size={88} />
        <View style={styles.flex}>
          <Button
            title={avatarUrl ? 'Skift profilbillede' : 'Vælg profilbillede'}
            variant="ghost"
            size="sm"
            onPress={pickAvatar}
            loading={avatarBusy}
          />
          <Text variant="small" style={styles.hint}>
            Vises som en cirkel – vælg gerne et billede, hvor du er i midten.
          </Text>
        </View>
      </View>

      <Input label="Navn" value={name} onChangeText={setName} placeholder="Dit navn" />
      <Input
        label="Brugernavn"
        value={username}
        onChangeText={onUsernameChange}
        placeholder="fx majalindholm"
        autoCapitalize="none"
        autoCorrect={false}
        hint={
          username !== profile.username && profile.username
            ? `${usernameNote?.ok ? 'Ledigt ✓ · ' : ''}Din profil flytter til musiclinq.me/p/${username || '…'} – gamle links til musiclinq.me/p/${profile.username} holder op med at virke.`
            : `Din profil har adressen musiclinq.me/p/${username || '…'}`
        }
        error={usernameNote && !usernameNote.ok ? usernameNote.text : undefined}
      />
      <Input label="Hvad laver du? (valgfrit)" value={headline} onChangeText={setHeadline} placeholder="Fx guitarist, sangunderviser, producer" />
      <Input
        label="Om dig"
        value={bio}
        onChangeText={setBio}
        placeholder="Hvem er du, hvad har du lavet, og hvad kan folk forvente?"
        multiline
        maxLength={1000}
        hint={`${bio.length}/1000 tegn`}
      />
      <Input
        label="Postnummer"
        value={postal}
        onChangeText={onPostalChange}
        placeholder="Fx 8000"
        keyboardType="number-pad"
        maxLength={4}
        hint={place ? `${place.city} · ${place.region}` : 'Valgfrit.'}
        error={/^\d{4}$/.test(postal.trim()) && !place ? 'Det postnummer findes ikke.' : undefined}
      />

      <View>
        <Text variant="label" style={styles.label}>
          Genrer (valgfrit)
        </Text>
        <GenrePicker value={genres} onChange={setGenres} />
      </View>

      <View style={styles.linksBlock}>
        <Text variant="label" style={styles.label}>
          Links (valgfrit)
        </Text>
        {profileLinkFields.map((f) => (
          <Input
            key={f.key}
            label={f.label}
            value={links[f.key] ?? ''}
            onChangeText={(t) => setLinks((cur) => ({ ...cur, [f.key]: t }))}
            placeholder={f.placeholder}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
        ))}
      </View>

      <View style={styles.linksBlock}>
        <Text variant="label" style={styles.label}>
          Kontakt på profilen (valgfrit)
        </Text>
        <Text variant="small" color={colors.muted}>
          Det, du skriver her, kan alle se på din offentlige profil. Lad felterne stå tomme, hvis folk kun skal kunne skrive til dig gennem Musiclinq.
        </Text>
        <Input
          label="E-mail"
          value={links.email ?? ''}
          onChangeText={(t) => setLinks((cur) => ({ ...cur, email: t }))}
          placeholder="dig@mail.dk"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
        />
        <Input
          label="Telefon"
          value={links.phone ?? ''}
          onChangeText={(t) => setLinks((cur) => ({ ...cur, phone: t }))}
          placeholder="12 34 56 78"
          keyboardType="phone-pad"
        />
      </View>

      {error ? (
        <Text variant="mono" color={colors.danger}>
          → {error}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <Button title="Gem profil" onPress={save} loading={busy} />
        <Pressable onPress={() => router.back()}>
          <Text variant="mono" style={styles.cancel}>
            Annullér
          </Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { maxWidth: narrowWidth + pagePadding * 2, gap: 20 },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  hint: { marginTop: 6 },
  label: { marginBottom: 8 },
  linksBlock: { gap: 14 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 4 },
  cancel: { textDecorationLine: 'underline' },
});
