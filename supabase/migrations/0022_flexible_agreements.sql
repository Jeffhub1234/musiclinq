-- 0022: Mere fleksible aftaler
-- 1) Aftaler kan gå over midnat (fx DJ 22:00–02:00): sluttid før starttid betyder "næste dag"
-- 2) Undervisning: betal løbende pr. lektion eller hele forløbet på én gang (payment_plan)
-- 3) Et accepteret tilbud kan også gælde flere lektioner

-- ---------- 1) Over midnat ----------
alter table public.agreements drop constraint if exists agreements_time_order;
alter table public.agreements add constraint agreements_time_order
  check (start_time is null or end_time is null or end_time <> start_time);

-- ---------- 2) Betalingsform ----------
-- 'total' = hele beløbet for aftalen, 'per_lesson' = betales efter hver lektion (price er stadig det samlede beløb)
alter table public.agreements add column if not exists payment_plan text not null default 'total'
  check (payment_plan in ('total', 'per_lesson'));

-- Fælles tjek af dato og tid
create or replace function public.check_agreement_times(on_date date, from_time time, to_time time, lessons integer)
returns void
language plpgsql
stable
as $$
begin
  perform public.check_agreement_date(on_date);
  if (from_time is not null or to_time is not null) and on_date is null then raise exception 'Vælg en dato, når du angiver et tidspunkt'; end if;
  if to_time is not null and from_time is null then raise exception 'Angiv også et starttidspunkt'; end if;
  if from_time is not null and to_time is not null and to_time = from_time then raise exception 'Start og slut kan ikke være samme tidspunkt'; end if;
  if coalesce(lessons, 1) not between 1 and 52 then raise exception 'Antal lektioner skal være mellem 1 og 52'; end if;
  if coalesce(lessons, 1) > 1 and on_date is null then raise exception 'Vælg en dato for første lektion'; end if;
end;
$$;

-- ---------- Foreslå en aftale ----------
drop function if exists public.propose_agreement(uuid, text, text, text, integer, date, time, time, integer);

create function public.propose_agreement(
  conv uuid, my_role text, title text, description text default '', price integer default null,
  on_date date default null, from_time time default null, to_time time default null, lessons integer default 1,
  plan text default 'total'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  c public.conversations;
  l public.listings;
  other uuid;
  role text := my_role;
  a public.agreements;
begin
  select * into c from public.conversations where id = conv;
  if c.id is null or me not in (c.participant_a, c.participant_b) then raise exception 'Samtalen findes ikke'; end if;
  if nullif(btrim(propose_agreement.title), '') is null then raise exception 'Skriv, hvad aftalen går ud på'; end if;
  other := case when c.participant_a = me then c.participant_b else c.participant_a end;
  if other is null then raise exception 'Den anden part har slettet sin profil'; end if;

  if c.listing_id is not null then
    select * into l from public.listings where id = c.listing_id;
    if l.id is not null then
      role := case when (l.profile_id = me) = (l.type = 'offer') then 'seller' else 'buyer' end;
    end if;
  end if;
  if role not in ('seller', 'buyer') then raise exception 'Ugyldig rolle'; end if;
  if propose_agreement.plan not in ('total', 'per_lesson') then raise exception 'Ugyldig betalingsform'; end if;

  perform public.check_agreement_times(on_date, from_time, to_time, lessons);

  insert into public.agreements (conversation_id, listing_id, buyer_id, seller_id, proposed_by, title, description, price, date, start_time, end_time, lesson_count, payment_plan)
  values (
    conv, c.listing_id,
    case when role = 'buyer' then me else other end,
    case when role = 'seller' then me else other end,
    me, btrim(propose_agreement.title), coalesce(btrim(propose_agreement.description), ''), propose_agreement.price,
    on_date, from_time, to_time, coalesce(lessons, 1),
    case when coalesce(lessons, 1) > 1 then propose_agreement.plan else 'total' end
  )
  returning * into a;

  perform public.agreement_message(a, me, 'Aftale foreslået: ' || a.title);
  return a.id;
end;
$$;

revoke execute on function public.propose_agreement(uuid, text, text, text, integer, date, time, time, integer, text) from public, anon;
grant execute on function public.propose_agreement(uuid, text, text, text, integer, date, time, time, integer, text) to authenticated;

-- ---------- Acceptér et tilbud direkte (nu også med flere lektioner) ----------
drop function if exists public.accept_offer(uuid, text, text, integer, date, time, time);

create function public.accept_offer(
  offer uuid, title text default null, description text default '', price integer default null,
  on_date date default null, from_time time default null, to_time time default null,
  lessons integer default 1, plan text default 'total'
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
  if accept_offer.plan not in ('total', 'per_lesson') then raise exception 'Ugyldig betalingsform'; end if;

  perform public.check_agreement_times(on_date, from_time, to_time, lessons);

  insert into public.agreements (conversation_id, listing_id, buyer_id, seller_id, proposed_by, title, description, price, date, start_time, end_time, status, lesson_count, payment_plan)
  values (c.id, l.id, me, m.sender_id, m.sender_id, coalesce(nullif(btrim(accept_offer.title), ''), l.title), coalesce(btrim(accept_offer.description), ''),
          coalesce(accept_offer.price, m.offer_price), on_date, from_time, to_time, 'accepted', coalesce(lessons, 1),
          case when coalesce(lessons, 1) > 1 then accept_offer.plan else 'total' end)
  returning * into a;

  perform public.agreement_message(a, me, 'Tilbud accepteret: ' || a.title);
  return a.id;
end;
$$;

revoke execute on function public.accept_offer(uuid, text, text, integer, date, time, time, integer, text) from public, anon;
grant execute on function public.accept_offer(uuid, text, text, integer, date, time, time, integer, text) to authenticated;

-- ---------- Foreslå en ændring ----------
drop function if exists public.counter_agreement(uuid, text, text, integer, date, time, time, integer);

create function public.counter_agreement(
  agreement uuid, title text, description text default '', price integer default null,
  on_date date default null, from_time time default null, to_time time default null, lessons integer default 1,
  plan text default 'total'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  old public.agreements;
  a public.agreements;
begin
  select * into old from public.agreements where id = agreement for update;
  if old.id is null or me not in (old.buyer_id, old.seller_id) then raise exception 'Aftalen findes ikke'; end if;
  if old.status <> 'proposed' then raise exception 'Man kan kun foreslå ændringer til et forslag, der venter på svar'; end if;
  if old.proposed_by = me then raise exception 'Træk dit eget forslag tilbage og lav et nyt i stedet'; end if;
  if counter_agreement.plan not in ('total', 'per_lesson') then raise exception 'Ugyldig betalingsform'; end if;

  perform public.check_agreement_times(on_date, from_time, to_time, lessons);

  update public.agreements set status = 'declined', cancel_reason = 'Erstattet af et nyt forslag' where id = old.id;

  insert into public.agreements (conversation_id, listing_id, buyer_id, seller_id, proposed_by, title, description, price, date, start_time, end_time, lesson_count, payment_plan)
  values (old.conversation_id, old.listing_id, old.buyer_id, old.seller_id, me, btrim(counter_agreement.title), coalesce(btrim(counter_agreement.description), ''),
          counter_agreement.price, on_date, from_time, to_time, coalesce(lessons, 1),
          case when coalesce(lessons, 1) > 1 then counter_agreement.plan else 'total' end)
  returning * into a;

  perform public.agreement_message(a, me, 'Ændring foreslået: ' || a.title);
  return a.id;
end;
$$;

revoke execute on function public.counter_agreement(uuid, text, text, integer, date, time, time, integer, text) from public, anon;
grant execute on function public.counter_agreement(uuid, text, text, integer, date, time, time, integer, text) to authenticated;
