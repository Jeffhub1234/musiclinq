import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';

import { departments, regions, type DepartmentKey } from '@/constants/departments';
import { border, colors, fonts } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { logEvent } from '@/lib/events';
import { supabase } from '@/lib/supabase';
import type { FeedListing, ListingType } from '@/lib/types';

import { Button } from './Button';
import { Chip, ChipRow } from './Chip';
import { ListingGrid } from './ListingGrid';
import { SegmentedTabs } from './SegmentedTabs';
import { Text } from './Text';

type Sort = 'new' | 'price_asc' | 'price_desc' | 'rating';

const sorts: { key: Sort; label: string }[] = [
  { key: 'new', label: 'Nyeste' },
  { key: 'price_asc', label: 'Billigste' },
  { key: 'price_desc', label: 'Dyreste' },
  { key: 'rating', label: 'Bedst bedømt' },
];

const PAGE = 24;

type Props = {
  /** Uden afdeling søges der på tværs af alle */
  department?: DepartmentKey;
  placeholder?: string;
};

// Faner (Tilbyder/Søger), søgning, filtre og sortering over opslag
export function ListingBrowser({ department, placeholder }: Props) {
  const router = useRouter();
  const { session } = useSession();
  const dept = department ? departments.find((d) => d.key === department) : undefined;

  const { width } = useWindowDimensions();
  // Begge slags opslag som udgangspunkt – man kan blive inspireret af noget, man ikke ledte efter
  const [type, setType] = useState<ListingType | 'all'>('all');
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [sub, setSub] = useState<string | null>(null);
  const [deptFilter, setDeptFilter] = useState<DepartmentKey | null>(null);
  const [region, setRegion] = useState<string | null>(null);
  const [online, setOnline] = useState(false);
  const [ownGear, setOwnGear] = useState(false);
  const [sort, setSort] = useState<Sort>('new');
  const [showFilters, setShowFilters] = useState(false);
  const [showAllSubs, setShowAllSubs] = useState(false);

  const [rows, setRows] = useState<FeedListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(0);
  const logTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Vent lidt med at søge, mens man skriver
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const activeDept = department ?? deptFilter;

  async function load(offset: number) {
    const id = ++request.current;
    setLoading(true);
    setError('');
    let q = supabase.from('listings_feed').select('*').eq('status', 'active');
    if (type !== 'all') q = q.eq('type', type);
    if (activeDept) q = q.eq('department', activeDept);
    if (sub) q = q.contains('subcategories', [sub]);
    // Vælger man en landsdel, vises kun opslag derfra – også når "online" er slået til
    if (region) q = q.eq('region', region);
    if (online) q = q.eq('online', true);
    if (ownGear) q = q.eq('own_gear', true);
    if (debounced) {
      // Søgning, der tåler stavefejl og ord i vilkårlig rækkefølge (migration 0014)
      const { data: ids, error: searchError } = await supabase.rpc('search_listing_ids', { q: debounced });
      if (id !== request.current) return;
      if (!searchError) {
        const list = (ids as string[] | null) ?? [];
        q = q.in('id', list.length ? list : ['00000000-0000-0000-0000-000000000000']);
      } else {
        // Reserve: hvert ord skal stå et sted i titel, beskrivelse eller kategori
        const words = debounced
          .replace(/[,()%*\\]/g, ' ')
          .split(/\s+/)
          .filter(Boolean);
        for (const w of words) q = q.or(`title.ilike.%${w}%,description.ilike.%${w}%,subcategory.ilike.%${w}%`);
      }
    }
    if (sort === 'new') q = q.order('created_at', { ascending: false });
    if (sort === 'price_asc') q = q.order('price', { ascending: true, nullsFirst: false }).order('created_at', { ascending: false });
    if (sort === 'price_desc') q = q.order('price', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false });
    if (sort === 'rating')
      q = q
        .order('owner_rating_avg', { ascending: false, nullsFirst: false })
        .order('owner_rating_count', { ascending: false })
        .order('created_at', { ascending: false });

    const { data, error } = await q.range(offset, offset + PAGE - 1);
    if (id !== request.current) return;
    setLoading(false);
    if (error) {
      setError('Kunne ikke hente opslag. Prøv igen.');
      return;
    }
    const list = (data as FeedListing[]) ?? [];
    setRows((cur) => (offset === 0 ? list : [...cur, ...list]));
    // Anonym statistik over søgninger – især dem uden resultat viser, hvad folk mangler
    // Logges først, når man har stoppet med at skrive i 1,5 sekund, så delord ikke tæller med
    if (logTimer.current) clearTimeout(logTimer.current);
    if (offset === 0 && debounced.length >= 2) {
      const q = debounced;
      const count = list.length;
      logTimer.current = setTimeout(() => logEvent('search', { department: activeDept, query: q, results: count }), 1500);
    }
    setHasMore(list.length === PAGE);
  }

  useEffect(() => {
    // Hent forfra, når et filter ændres
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, debounced, sub, deptFilter, region, online, ownGear, sort, department]);

  const subs = dept ? (showAllSubs ? [...dept.subs, ...dept.moreSubs] : dept.subs) : [];
  const filterCount = (region ? 1 : 0) + (online ? 1 : 0) + (ownGear ? 1 : 0) + (sort !== 'new' ? 1 : 0) + (!department && deptFilter ? 1 : 0);
  const isLive = activeDept === 'livemusik';
  const showOnline = !activeDept || activeDept === 'undervisning' || activeDept === 'produktion';
  // "Alle" på bred skærm: tilbud og søger i hver sin kolonne
  const split = type === 'all' && width >= 900;
  const offers = rows.filter((l) => l.type === 'offer');
  const requests = rows.filter((l) => l.type === 'request');
  const colCount = width >= 1100 ? 2 : 1;

  function newListing() {
    if (!session) return router.push('/login');
    const t = type === 'all' ? 'offer' : type;
    if (activeDept) router.push({ pathname: '/profil/opslag/ny/[dept]', params: { dept: activeDept, type: t } });
    else router.push({ pathname: '/profil/opslag/ny', params: { type: t } });
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.searchRow}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={placeholder ?? 'Søg i opslag'}
          placeholderTextColor={colors.placeholder}
          style={[styles.search, { outlineStyle: 'none' } as object]}
          returnKeyType="search"
        />
      </View>
      {/* Opslagssøgningen finder ikke personer – vis vejen til søgningen efter musikere */}
      <Pressable onPress={() => router.push('/musikere')} accessibilityRole="link" style={styles.peopleLink}>
        {({ hovered }: { hovered?: boolean }) => (
          <Text variant="small" color={colors.ink}>
            Leder du efter en bestemt person?{' '}
            <Text variant="small" color={hovered ? colors.accent : colors.ink} style={styles.peopleLinkText}>
              Søg efter musikere →
            </Text>
          </Text>
        )}
      </Pressable>

      <View style={styles.toolbar}>
        <SegmentedTabs
          segments={[
            { key: 'all', label: 'Alle' },
            { key: 'offer', label: 'Tilbyder' },
            { key: 'request', label: 'Søger' },
          ]}
          value={type}
          onChange={(k) => setType(k)}
        />
        <Pressable onPress={() => setShowFilters((s) => !s)} style={[styles.filterBtn, showFilters && styles.filterBtnOn]} accessibilityRole="button">
          <Text variant="label" color={showFilters ? colors.paper : colors.ink}>
            ☰ Filtre og sortering{filterCount ? ` · ${filterCount}` : ''}
          </Text>
        </Pressable>
      </View>
      <Text variant="small" color={colors.ink}>
        {type === 'all'
          ? '“Tilbyder” er folk, du kan hyre. “Søger” er folk, der leder efter en som dig.'
          : type === 'offer'
            ? 'Folk, du kan hyre – de tilbyder det, du leder efter.'
            : 'Folk, der leder efter nogen som dig. Skriv til dem, eller send et tilbud.'}
      </Text>

      {dept ? (
        <ChipRow>
          <Chip label="Alle" selected={!sub} onPress={() => setSub(null)} />
          {subs.map((s) => (
            <Chip key={s} label={s} selected={sub === s} onPress={() => setSub(sub === s ? null : s)} />
          ))}
          <Chip label={showAllSubs ? 'Færre' : `+ ${dept.moreSubs.length} flere`} onPress={() => setShowAllSubs((v) => !v)} color={colors.muted} />
        </ChipRow>
      ) : null}

      {/* Livemusik: vis kun dem, der selv har lydanlæg med – lige ved hånden */}
      {isLive ? (
        <ChipRow>
          <Chip
            label={ownGear ? '✓ Medbringer eget lydanlæg' : 'Medbringer eget lydanlæg'}
            selected={ownGear}
            onPress={() => setOwnGear((v) => !v)}
          />
        </ChipRow>
      ) : null}

      {showFilters ? (
        <View style={styles.filters}>
          {!department ? (
            <FilterGroup label="Afdeling">
              <Chip label="Alle" selected={!deptFilter} onPress={() => setDeptFilter(null)} />
              {departments.map((d) => (
                <Chip key={d.key} label={d.name} selected={deptFilter === d.key} onPress={() => setDeptFilter(deptFilter === d.key ? null : d.key)} />
              ))}
            </FilterGroup>
          ) : null}
          <FilterGroup label="Landsdel">
            <Chip label="Hele landet" selected={!region} onPress={() => setRegion(null)} />
            {regions.map((r) => (
              <Chip key={r} label={r} selected={region === r} onPress={() => setRegion(region === r ? null : r)} />
            ))}
          </FilterGroup>
          {showOnline ? (
            <FilterGroup label="Online">
              <Chip label="Kun opslag, der kan foregå online" selected={online} onPress={() => setOnline((v) => !v)} />
            </FilterGroup>
          ) : null}
          <FilterGroup label="Sortér">
            {sorts.map((s) => (
              <Chip key={s.key} label={s.label} selected={sort === s.key} onPress={() => setSort(s.key)} />
            ))}
          </FilterGroup>
        </View>
      ) : null}

      {error ? (
        <Text variant="mono" color={colors.danger}>
          → {error}
        </Text>
      ) : null}

      {rows.length > 0 && split ? (
        <View style={styles.split}>
          <View style={styles.col}>
            <ColumnHead title="Tilbyder" count={offers.length} />
            {offers.length ? <ListingGrid listings={offers} columns={colCount} /> : <Text variant="small">Ingen tilbud her.</Text>}
          </View>
          <View style={styles.col}>
            <ColumnHead title="Søger" count={requests.length} />
            {requests.length ? <ListingGrid listings={requests} columns={colCount} /> : <Text variant="small">Ingen søger her.</Text>}
          </View>
        </View>
      ) : rows.length > 0 ? (
        <ListingGrid listings={rows} />
      ) : null}

      {loading ? <ActivityIndicator color={colors.ink} style={styles.spinner} /> : null}

      {!loading && rows.length === 0 && !error ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>
            {type === 'request' ? 'Ingen søger her endnu' : type === 'offer' ? 'Ingen tilbud her endnu' : 'Ingen opslag her endnu'}
          </Text>
          <Text variant="small">
            {type === 'request'
              ? 'Mangler du nogen? Lav et opslag, så de kan finde dig.'
              : 'Er du god til det her? Bliv den første, der laver et opslag.'}
          </Text>
          <Button
            title={type === 'request' ? '+ Opret et søger-opslag' : '+ Opret et opslag'}
            size="sm"
            onPress={newListing}
            style={styles.emptyBtn}
          />
        </View>
      ) : null}

      {!loading && hasMore ? <Button title="Vis flere opslag" variant="ghost" onPress={() => load(rows.length)} /> : null}
    </View>
  );
}

function ColumnHead({ title, count }: { title: string; count: number }) {
  return (
    <View style={styles.colHead}>
      <Text variant="h3">{title}</Text>
      <Text variant="label">{count}</Text>
    </View>
  );
}

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.group}>
      <Text variant="label">{label}</Text>
      <ChipRow>{children}</ChipRow>
    </View>
  );
}

const styles = StyleSheet.create({
  peopleLink: { alignSelf: 'flex-start', marginTop: -4 },
  peopleLinkText: { fontFamily: fonts.bold, textDecorationLine: 'underline' },
  wrap: { gap: 16 },
  searchRow: { flexDirection: 'row', gap: 8 },
  search: {
    flex: 1,
    borderWidth: border,
    borderColor: colors.ink,
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    minHeight: 46,
    fontFamily: fonts.regular,
    fontSize: 17,
    color: colors.ink,
  },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  filterBtn: { borderWidth: border, borderColor: colors.ink, paddingHorizontal: 14, paddingVertical: 8, justifyContent: 'center' },
  split: { flexDirection: 'row', gap: 24, alignItems: 'flex-start' },
  col: { flex: 1, gap: 12 },
  colHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8, borderBottomWidth: border, borderBottomColor: colors.ink, paddingBottom: 6 },
  filterBtnOn: { backgroundColor: colors.ink },
  filters: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, padding: 14, gap: 14 },
  group: { gap: 8 },
  spinner: { marginVertical: 24 },
  empty: { borderWidth: border, borderStyle: 'dashed', borderColor: colors.muted, padding: 20, gap: 6 },
  emptyTitle: { fontFamily: fonts.condensed, fontSize: 22, lineHeight: 24 },
  emptyBtn: { marginTop: 10 },
});
