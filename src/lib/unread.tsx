import { createContext, useCallback, useContext, useEffect, useState } from 'react';

import { useSession } from './auth';
import { supabase } from './supabase';

type Ctx = { unread: number; refresh: () => void };

const UnreadContext = createContext<Ctx>({ unread: 0, refresh: () => {} });

// Antal samtaler med ulæste beskeder. Opdateres i realtid, når en samtale ændrer sig.
export function UnreadProvider({ children }: { children: React.ReactNode }) {
  const { session } = useSession();
  const userId = session?.user.id;
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(() => {
    if (!userId) return;
    supabase
      .from('my_conversations')
      .select('id', { count: 'exact', head: true })
      .eq('unread', true)
      .then(({ count }) => setUnread(count ?? 0));
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      Promise.resolve().then(() => setUnread(0));
      return;
    }
    refresh();
    const channel = supabase
      .channel(`unread-${userId}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, () => refresh())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, refresh]);

  return <UnreadContext.Provider value={{ unread, refresh }}>{children}</UnreadContext.Provider>;
}

export function useUnread() {
  return useContext(UnreadContext);
}
