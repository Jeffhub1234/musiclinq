-- 0020: Ret accept_offer (parameteren "price" havde samme navn som en kolonne)

create or replace function public.accept_offer(
  offer uuid, title text default null, description text default '', price integer default null,
  on_date date default null, from_time time default null, to_time time default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  m public.messages;
  c public.conversations;
  l public.listings;
  a public.agreements;
begin
  select * into m from public.messages where id = offer and kind = 'offer';
  if m.id is null then raise exception 'Tilbuddet findes ikke'; end if;
  select * into c from public.conversations where id = m.conversation_id;
  select * into l from public.listings where id = c.listing_id;
  if l.id is null or l.profile_id <> me then raise exception 'Kun ejeren af opslaget kan acceptere tilbuddet'; end if;
  if m.sender_id is null then raise exception 'Den anden part har slettet sin profil'; end if;
  if exists (select 1 from public.agreements x where x.conversation_id = c.id and x.status = 'accepted' and x.price = coalesce(accept_offer.price, m.offer_price)
             and x.created_at > m.created_at) then
    raise exception 'Tilbuddet er allerede accepteret';
  end if;

  perform public.check_agreement_date(on_date);
  if (from_time is not null or to_time is not null) and on_date is null then raise exception 'Vælg en dato, når du angiver et tidspunkt'; end if;
  if from_time is not null and to_time is not null and to_time <= from_time then raise exception 'Sluttidspunktet skal være efter starttidspunktet'; end if;

  insert into public.agreements (conversation_id, listing_id, buyer_id, seller_id, proposed_by, title, description, price, date, start_time, end_time, status)
  values (c.id, l.id, me, m.sender_id, m.sender_id, coalesce(nullif(btrim(accept_offer.title), ''), l.title), coalesce(btrim(accept_offer.description), ''),
          coalesce(accept_offer.price, m.offer_price), on_date, from_time, to_time, 'accepted')
  returning * into a;

  perform public.agreement_message(a, me, 'Tilbud accepteret: ' || a.title);
  return a.id;
end;
$$;

revoke execute on function public.accept_offer(uuid, text, text, integer, date, time, time) from public, anon;
grant execute on function public.accept_offer(uuid, text, text, integer, date, time, time) to authenticated;
