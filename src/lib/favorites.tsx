import { useRouter } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { useSession } from './auth';
import { supabase } from './supabase';

type Ctx = {
  ids: Set<string>;
  isFavorite: (listingId: string) => boolean;
  /** Logget ud → sendes til login */
  toggle: (listingId: string) => Promise<void>;
};

const FavoritesContext = createContext<Ctx | null>(null);

// Holder styr på, hvilke opslag den indloggede har gemt, så hjerterne er rigtige overalt
export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const { session } = useSession();
  const router = useRouter();
  const userId = session?.user.id;
  const [ids, setIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    if (!userId) {
      Promise.resolve().then(() => active && setIds(new Set()));
      return;
    }
    supabase
      .from('favorites')
      .select('listing_id')
      .eq('profile_id', userId)
      .then(({ data }) => {
        if (active) setIds(new Set(((data as { listing_id: string }[]) ?? []).map((f) => f.listing_id)));
      });
    return () => {
      active = false;
    };
  }, [userId]);

  const toggle = useCallback(
    async (listingId: string) => {
      if (!userId) {
        router.push('/login');
        return;
      }
      const had = ids.has(listingId);
      const flip = (cur: Set<string>) => {
        const next = new Set(cur);
        if (had) next.delete(listingId);
        else next.add(listingId);
        return next;
      };
      setIds(flip);
      const { error } = had
        ? await supabase.from('favorites').delete().eq('profile_id', userId).eq('listing_id', listingId)
        : await supabase.from('favorites').insert({ profile_id: userId, listing_id: listingId });
      // Rul tilbage, hvis det ikke lykkedes
      if (error) setIds((cur) => (cur.has(listingId) === had ? cur : flip(cur)));
    },
    [userId, ids, router],
  );

  const value = useMemo<Ctx>(() => ({ ids, isFavorite: (id) => ids.has(id), toggle }), [ids, toggle]);
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error('useFavorites skal bruges inden i FavoritesProvider');
  return ctx;
}
