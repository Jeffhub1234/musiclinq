import { supabase } from './supabase';

/** Finder eller opretter samtalen med en anden person (evt. om et opslag) og giver id'et tilbage */
export async function startConversation(otherId: string, listingId?: string | null): Promise<string> {
  const { data, error } = await supabase.rpc('start_conversation', { other: otherId, listing: listingId ?? null });
  if (error || !data) throw error ?? new Error('Ingen samtale');
  return data as string;
}

export async function sendText(conversationId: string, senderId: string, body: string) {
  const { error } = await supabase.from('messages').insert({ conversation_id: conversationId, sender_id: senderId, kind: 'text', body });
  if (error) throw error;
}

export async function sendOffer(conversationId: string, senderId: string, price: number, body: string) {
  const { error } = await supabase
    .from('messages')
    .insert({ conversation_id: conversationId, sender_id: senderId, kind: 'offer', offer_price: price, body });
  if (error) throw error;
}

export function markRead(conversationId: string) {
  return supabase.rpc('mark_conversation_read', { conv: conversationId });
}

export function formatClock(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return d.toLocaleTimeString('da-DK', { hour: '2-digit', minute: '2-digit' });
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'I går';
  return d.toLocaleDateString('da-DK', { day: 'numeric', month: 'short' });
}
