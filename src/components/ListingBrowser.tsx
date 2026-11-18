import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { departments, regions, type DepartmentKey } from '@/constants/departments';
import { border, colors, fonts } from '@/constants/theme';
import { useSession } from '@/lib/auth';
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

  const [type, setType] = useState<ListingType>('offer');
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [sub, setSub] = useState<string | null>(null);
  const [deptFilter, setDeptFilter] = useState<DepartmentKey | null>(null);
  const [region, setRegion] = useState<string | null>(null);
  const [online, setOnline] = useState(false);
  const [sort, setSort] = useState<Sort>('new');
  const [showFilters, setShowFilters] = useState(false);
  const [showAllSubs, setShowAllSubs] = useState(false);

  const [rows, setRows] = useState<FeedListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(0);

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
    let q = supabase.from('listings_feed').select('*').eq('type', type).eq('status', 'active');
    if (activeDept) q = q.eq('department', activeDept);
    if (sub) q = q.eq('subcategory', sub);
    if (region && online) q = q.or(`region.eq.${region},online.eq.true`);
    else if (region) q = q.eq('region', region);
    else if (online) q = q.eq('online', true);
    if (debounced) {
      // Fjern tegn, der har betydning i PostgREST-filtre
      const term = debounced.replace(/[,()%*\\]/g, ' ');
      q = q.or(`title.ilike.%${term}%,description.ilike.%${term}%,subcategory.ilike.%${term}%`);
    }
    if (sort === 'new') q = q.order('created_at', { ascending: false });
    if (sort === 'price_asc') q = q.order('price', { ascending: true, nullsFirst: false }).order('created_at', { ascending: false });
    if (sort === 'price_desc') q = q.order('price', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false });
    if (sort === 'rating')
      q = q.order('owner_rating_avg', { ascending: false, nullsFirst: false }).order('owner_rating_count', { ascending: false }).order('created_at', { ascending: false });

    const { data, error } = await q.range(offset, offset + PAGE - 1);
    if (id !== request.current) return;
    setLoading(false);
    if (error) {
      setError('Kunne ikke hente opslag. Prøv igen.');
      return;
    }
    const list = (data as FeedListing[]) ?? [];
    setRows((cur) => (offset === 0 ? list : [...cur, ...list]));
    setHasMore(list.length === PAGE);
  }

  useEffect(() => {
    // Hent forfra, når et filter ændres
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, debounced, sub, deptFilter, region, online, sort, department]);

  const subs = dept ? (showAllSubs ? [...dept.subs, ...dept.moreSubs] : dept.subs) : [];
  const filterCount = (region ? 1 : 0) + (online ? 1 : 0) + (sort !== 'new' ? 1 : 0) + (!department && deptFilter ? 1 : 0);

  function newListing() {
    if (!session) return router.push('/login');
    if (activeDept) router.push({ pathname: '/profil/opslag/ny/[dept]', params: { dept: activeDept, type } });
    else router.push({ pathname: '/profil/opslag/ny', params: { type } });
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
        <Pressable onPress={() => setShowFilters((s) => !s)} style={[styles.filterBtn, showFilters && styles.filterBtnOn]} accessibilityRole="button">
          <Text variant="label" color={showFilters ? colors.paper : colors.ink}>
            Filtre{filterCount ? ` · ${filterCount}` : ''}
          </Text>
        </Pressable>
      </View>

      <SegmentedTabs
        segments={[
          { key: 'offer', label: 'Tilbyder' },
          { key: 'request', label: 'Søger' },
        ]}
        value={type}
        onChange={(k) => setType(k)}
      />
      <Text variant="small">
        {type === 'offer' ? 'Folk, der tilbyder det, du leder efter.' : 'Folk, der leder efter nogen som dig. Send et tilbud.'}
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
          <FilterGroup label="Online">
            <Chip label="Kan foregå online" selected={online} onPress={() => setOnline((v) => !v)} />
          </FilterGroup>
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

      {rows.length > 0 ? <ListingGrid listings={rows} /> : null}

      {loading ? <ActivityIndicator color={colors.ink} style={styles.spinner} /> : null}

      {!loading && rows.length === 0 && !error ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{type === 'offer' ? 'Ingen tilbud her endnu' : 'Ingen søger her endnu'}</Text>
          <Text variant="small">
            {type === 'offer' ? 'Er du god til det her? Bliv den første, der tilbyder det.' : 'Mangler du nogen? Lav et opslag, så de kan finde dig.'}
          </Text>
          <Button title={type === 'offer' ? '+ Opret et tilbyder-opslag' : '+ Opret et søger-opslag'} size="sm" onPress={newListing} style={styles.emptyBtn} />
        </View>
      ) : null}

      {!loading && hasMore ? <Button title="Vis flere opslag" variant="ghost" onPress={() => load(rows.length)} /> : null}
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
  filterBtn: { borderWidth: border, borderColor: colors.ink, paddingHorizontal: 14, justifyContent: 'center' },
  filterBtnOn: { backgroundColor: colors.ink },
  filters: { borderWidth: border, borderColor: colors.ink, backgroundColor: colors.card, padding: 14, gap: 14 },
  group: { gap: 8 },
  spinner: { marginVertical: 24 },
  empty: { borderWidth: border, borderStyle: 'dashed', borderColor: colors.muted, padding: 20, gap: 6 },
  emptyTitle: { fontFamily: fonts.condensed, fontSize: 22, lineHeight: 24 },
  emptyBtn: { marginTop: 10 },
});
