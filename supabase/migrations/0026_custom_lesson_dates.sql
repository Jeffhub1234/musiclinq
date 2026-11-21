-- 0026: Forskellige datoer og tidspunkter til hver lektion
-- Et forløb kan enten være "samme dag og tid hver uge" (schedule = 'weekly', som før)
-- eller have sin egen dato og tid til hver lektion (schedule = 'custom', gemt i agreement_lessons).
-- Alt, der bruger lektionsdatoer (kalender, påmindelser, aflysning, anmeldelser), går nu gennem lesson_slots().

alter table public.agreements add column if not exists schedule text not null default 'weekly'
  check (schedule in ('weekly', 'custom'));

create table if not exists public.agreement_lessons (
  agreement_id uuid not null references public.agreements (id) on delete cascade,
  lesson_no integer not null,
  date date not null,
  start_time time,
  end_time time,
  primary key (agreement_id, lesson_no),
  unique (agreement_id, date)
);
alter table public.agreement_lessons enable row level security;

drop policy if exists "Parterne kan se lektionerne" on public.agreement_lessons;
create policy "Parterne kan se lektionerne" on public.agreement_lessons
  for select to authenticated
  using (exists (select 1 from public.agreements a where a.id = agreement_id and auth.uid() in (a.buyer_id, a.seller_id)));

grant select on public.agreement_lessons to authenticated;
revoke insert, update, delete on public.agreement_lessons from authenticated, anon;

-- Alle lektioner i en aftale (også aflyste – filtrér med cancelled_dates)
create or replace function public.lesson_slots(a public.agreements)
returns table (lesson_no integer, date date, start_time time, end_time time)
language sql
stable
as $$
  select n.i + 1, (a.date + n.i * 7)::date, a.start_time, a.end_time
  from generate_series(0, a.lesson_count - 1) as n(i)
  where a.schedule = 'weekly' and a.date is not null
  union all
  select x.lesson_no, x.date, x.start_time, x.end_time
  from public.agreement_lessons x
  where a.schedule = 'custom' and x.agreement_id = a.id
$$;

create or replace function public.agreement_last_date(a public.agreements)
returns date
language sql
stable
as $$ select max(s.date) from public.lesson_slots(a) s $$;

create or replace function public.lessons_passed(a public.agreements)
returns integer
language sql
stable
as $$
  select count(*)::int from public.lesson_slots(a) s
  where s.date <= public.today_dk() and not (s.date = any(a.cancelled_dates))
$$;

-- Gem lektionerne for et forløb med egne datoer
create or replace function public.apply_custom_lessons(ag uuid, lessons integer, ds date[], ss time[], es time[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  i integer;
begin
  if ds is null or coalesce(lessons, 1) < 2 then return; end if;
  if cardinality(ds) <> lessons or array_position(ds, null) is not null then
    raise exception 'Vælg en dato til hver lektion';
  end if;
  if (select count(distinct d) from unnest(ds) as d) <> cardinality(ds) then
    raise exception 'To lektioner kan ikke ligge på samme dag';
  end if;
  for i in 1 .. cardinality(ds) loop
    perform public.check_agreement_times(ds[i], ss[i], es[i], 1);
  end loop;

  insert into public.agreement_lessons (agreement_id, lesson_no, date, start_time, end_time)
  select ag, row_number() over (order by t.d), t.d, t.s, t.e
  from unnest(ds, ss, es) as t(d, s, e);

  -- Aftalens dato og tid = første lektion (så lister og sortering virker som før)
  update public.agreements x set
    schedule = 'custom',
    date = f.date, start_time = f.start_time, end_time = f.end_time
  from (select l.date, l.start_time, l.end_time from public.agreement_lessons l
        where l.agreement_id = ag order by l.lesson_no limit 1) f
  where x.id = ag;
end;
$$;

revoke execute on function public.apply_custom_lessons(uuid, integer, date[], time[], time[]) from public, anon, authenticated;

-- ---------- Foreslå / acceptér / foreslå ændring – nu med egne datoer ----------
drop function if exists public.propose_agreement(uuid, text, text, text, integer, date, time, time, integer, text);

create function public.propose_agreement(
  conv uuid, my_role text, title text, description text default '', price integer default null,
  on_date date default null, from_time time default null, to_time time default null, lessons integer default 1,
  plan text default 'total', dates date[] default null, starts time[] default null, ends time[] default null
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

  if dates is not null and coalesce(lessons, 1) > 1 then
    on_date := (select min(d) from unnest(dates) as d);
  end if;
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

  perform public.apply_custom_lessons(a.id, a.lesson_count, dates, starts, ends);

  perform public.agreement_message(a, me, 'Aftale foreslået: ' || a.title);
  return a.id;
end;
$$;

revoke execute on function public.propose_agreement(uuid, text, text, text, integer, date, time, time, integer, text, date[], time[], time[]) from public, anon;
grant execute on function public.propose_agreement(uuid, text, text, text, integer, date, time, time, integer, text, date[], time[], time[]) to authenticated;

drop function if exists public.accept_offer(uuid, text, text, integer, date, time, time, integer, text);

create function public.accept_offer(
  offer uuid, title text default null, description text default '', price integer default null,
  on_date date default null, from_time time default null, to_time time default null,
  lessons integer default 1, plan text default 'total',
  dates date[] default null, starts time[] default null, ends time[] default null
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

  if dates is not null and coalesce(lessons, 1) > 1 then
    on_date := (select min(d) from unnest(dates) as d);
  end if;
  perform public.check_agreement_times(on_date, from_time, to_time, lessons);

  insert into public.agreements (conversation_id, listing_id, buyer_id, seller_id, proposed_by, title, description, price, date, start_time, end_time, status, lesson_count, payment_plan)
  values (c.id, l.id, me, m.sender_id, m.sender_id, coalesce(nullif(btrim(accept_offer.title), ''), l.title), coalesce(btrim(accept_offer.description), ''),
          coalesce(accept_offer.price, m.offer_price), on_date, from_time, to_time, 'accepted', coalesce(lessons, 1),
          case when coalesce(lessons, 1) > 1 then accept_offer.plan else 'total' end)
  returning * into a;

  perform public.apply_custom_lessons(a.id, a.lesson_count, dates, starts, ends);

  perform public.agreement_message(a, me, 'Tilbud accepteret: ' || a.title);
  return a.id;
end;
$$;

revoke execute on function public.accept_offer(uuid, text, text, integer, date, time, time, integer, text, date[], time[], time[]) from public, anon;
grant execute on function public.accept_offer(uuid, text, text, integer, date, time, time, integer, text, date[], time[], time[]) to authenticated;

drop function if exists public.counter_agreement(uuid, text, text, integer, date, time, time, integer, text);

create function public.counter_agreement(
  agreement uuid, title text, description text default '', price integer default null,
  on_date date default null, from_time time default null, to_time time default null, lessons integer default 1,
  plan text default 'total', dates date[] default null, starts time[] default null, ends time[] default null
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

  if dates is not null and coalesce(lessons, 1) > 1 then
    on_date := (select min(d) from unnest(dates) as d);
  end if;
  perform public.check_agreement_times(on_date, from_time, to_time, lessons);

  update public.agreements set status = 'declined', cancel_reason = 'Erstattet af et nyt forslag' where id = old.id;

  insert into public.agreements (conversation_id, listing_id, buyer_id, seller_id, proposed_by, title, description, price, date, start_time, end_time, lesson_count, payment_plan)
  values (old.conversation_id, old.listing_id, old.buyer_id, old.seller_id, me, btrim(counter_agreement.title), coalesce(btrim(counter_agreement.description), ''),
          counter_agreement.price, on_date, from_time, to_time, coalesce(lessons, 1),
          case when coalesce(lessons, 1) > 1 then counter_agreement.plan else 'total' end)
  returning * into a;

  perform public.apply_custom_lessons(a.id, a.lesson_count, dates, starts, ends);

  perform public.agreement_message(a, me, 'Ændring foreslået: ' || a.title);
  return a.id;
end;
$$;

revoke execute on function public.counter_agreement(uuid, text, text, integer, date, time, time, integer, text, date[], time[], time[]) from public, anon;
grant execute on function public.counter_agreement(uuid, text, text, integer, date, time, time, integer, text, date[], time[], time[]) to authenticated;

-- ---------- Aflys én lektion ----------
create or replace function public.cancel_lesson(agreement uuid, lesson_date date, reason text default '')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  a public.agreements;
begin
  select * into a from public.agreements where id = agreement for update;
  if a.id is null or me not in (a.buyer_id, a.seller_id) then raise exception 'Aftalen findes ikke'; end if;
  if a.status <> 'accepted' then raise exception 'Aftalen er ikke aktiv'; end if;
  if a.lesson_count < 2 or a.date is null then raise exception 'Det er ikke en serie – annullér aftalen i stedet'; end if;
  if lesson_date < public.today_dk() then raise exception 'Lektionen er allerede overstået'; end if;
  if not exists (select 1 from public.lesson_slots(a) s where s.date = lesson_date) then
    raise exception 'Der er ingen lektion den dag';
  end if;
  if lesson_date = any(a.cancelled_dates) then raise exception 'Lektionen er allerede aflyst'; end if;

  update public.agreements set cancelled_dates = array_append(cancelled_dates, lesson_date) where id = a.id returning * into a;
  perform public.agreement_message(a, me,
    'Lektion aflyst: ' || to_char(lesson_date, 'DD.MM.YYYY') || coalesce(' – ' || nullif(btrim(reason), ''), ''));
end;
$$;

-- ---------- Kalenderen: hver lektion med sin egen tid ----------
drop view if exists public.my_schedule;
create view public.my_schedule
with (security_invoker = true) as
select
  a.id,
  a.conversation_id,
  a.title,
  a.price,
  s.date,
  s.start_time,
  s.end_time,
  a.status,
  s.lesson_no,
  a.lesson_count,
  case when a.seller_id = auth.uid() then 'seller' else 'buyer' end as my_role,
  coalesce(p.name, 'Slettet bruger') as other_name,
  l.department
from public.agreements a
cross join lateral public.lesson_slots(a) s
left join public.profiles p on p.id = case when a.seller_id = auth.uid() then a.buyer_id else a.seller_id end
left join public.listings l on l.id = a.listing_id
where auth.uid() in (a.buyer_id, a.seller_id)
  and a.status in ('proposed', 'accepted', 'completed')
  and not (s.date = any(a.cancelled_dates));

grant select on public.my_schedule to authenticated;

-- ---------- Påmindelser dagen før – med lektionens egen tid ----------
create or replace function public.send_reminders()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  tomorrow date := public.today_dk() + 1;
  r record;
  sent integer := 0;
  who uuid;
  other_name text;
begin
  for r in
    select a.*, s.date as occ, s.start_time as occ_start, s.end_time as occ_end, s.lesson_no as occ_no
    from public.agreements a
    cross join lateral public.lesson_slots(a) s
    where a.status = 'accepted' and s.date = tomorrow
      and not (s.date = any(a.cancelled_dates))
  loop
    foreach who in array array[r.buyer_id, r.seller_id] loop
      if who is null then continue; end if;
      if exists (select 1 from public.reminder_log l where l.agreement_id = r.id and l.on_date = r.occ and l.profile_id = who) then
        continue;
      end if;
      select name into other_name from public.profiles where id = case when who = r.buyer_id then r.seller_id else r.buyer_id end;
      perform public.send_email(who, r.conversation_id, 'reminder',
        'I morgen: ' || r.title,
        'Påmindelse: ' || r.title || ' i morgen',
        'Du har en aftale' || coalesce(' med ' || other_name, '') || ' i morgen'
          || coalesce(' kl. ' || to_char(r.occ_start, 'HH24:MI'), '')
          || coalesce('–' || to_char(r.occ_end, 'HH24:MI'), '') || '.'
          || case when r.lesson_count > 1 then E'\nDet er lektion ' || r.occ_no || ' af ' || r.lesson_count || '.' else '' end,
        '/samtale/' || r.conversation_id);
      insert into public.reminder_log (agreement_id, on_date, profile_id) values (r.id, r.occ, who);
      sent := sent + 1;
    end loop;
  end loop;
  return sent;
end;
$$;

revoke execute on function public.send_reminders() from public, anon, authenticated;

-- ---------- Påmindelse om anmeldelse efter 3. lektion: brug de rigtige datoer ----------
create or replace function public.send_daily_nudges()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  n integer := 0;
begin
  for r in
    select a.*, coalesce(p.name, 'den anden') as seller_name
    from public.agreements a
    left join public.profiles p on p.id = a.seller_id
    where a.status = 'completed'
      and a.buyer_id is not null
      and a.completed_at between now() - interval '3 days' and now() - interval '20 hours'
      and not public.pair_already_nudged(a.buyer_id, a.seller_id)
    order by a.completed_at
  loop
    if public.pair_already_nudged(r.buyer_id, r.seller_id) then continue; end if;
    perform public.send_email(r.buyer_id, r.conversation_id, 'review',
      'Hvordan gik det med ' || r.seller_name || '?',
      'Skriv en anmeldelse',
      'Aftalen “' || r.title || '” er gennemført. Skriv et par ord om, hvordan det gik – det tager et minut og hjælper andre med at finde nogen, de kan stole på.',
      '/samtale/' || r.conversation_id);
    insert into public.review_nudge_log (agreement_id) values (r.id);
    n := n + 1;
  end loop;

  -- Længere forløb: dagen efter 3. (ikke aflyste) lektion
  for r in
    select a.*, coalesce(p.name, 'den anden') as seller_name
    from public.agreements a
    left join public.profiles p on p.id = a.seller_id
    where a.status = 'accepted'
      and a.buyer_id is not null
      and a.lesson_count > 3
      and public.lessons_passed(a) >= 3
      and (select s.date from public.lesson_slots(a) s
           where not (s.date = any(a.cancelled_dates))
           order by s.date offset 2 limit 1) = public.today_dk() - 1
      and not public.pair_already_nudged(a.buyer_id, a.seller_id)
  loop
    if public.pair_already_nudged(r.buyer_id, r.seller_id) then continue; end if;
    perform public.send_email(r.buyer_id, r.conversation_id, 'review',
      'Hvordan går det med ' || r.seller_name || '?',
      'Skriv en anmeldelse',
      'Du har haft 3 lektioner i “' || r.title || '”. Skriv et par ord om, hvordan det går – det hjælper andre med at finde en god underviser. Du får ikke flere påmindelser om dette forløb.',
      '/samtale/' || r.conversation_id);
    insert into public.review_nudge_log (agreement_id) values (r.id);
    n := n + 1;
  end loop;

  for r in
    select l.* from public.listings l
    where l.status = 'active' and not l.hidden
      and l.expires_at between now() + interval '2 days' and now() + interval '4 days'
      and not exists (select 1 from public.expiry_warning_log w where w.listing_id = l.id and w.expires_at = l.expires_at)
  loop
    perform public.send_email(r.profile_id, null, 'expiry',
      'Dit opslag udløber snart: ' || r.title,
      'Dit opslag udløber om få dage',
      '“' || r.title || '” forsvinder fra Musiclinq ' || to_char(r.expires_at at time zone 'Europe/Copenhagen', 'DD.MM.YYYY')
        || E'.\n\nSkal det blive liggende, så åbn opslaget og tryk “Forlæng opslaget”.',
      '/profil/opslag/' || r.id);
    insert into public.expiry_warning_log (listing_id, expires_at) values (r.id, r.expires_at);
    n := n + 1;
  end loop;

  return n;
end;
$$;

revoke execute on function public.send_daily_nudges() from public, anon, authenticated;
