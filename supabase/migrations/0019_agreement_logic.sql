-- 0019: Mere logiske aftaler
-- 1) Et tilbud på et søger-opslag kan accepteres direkte (ingen dobbelt godkendelse)
-- 2) "Udført" kan først markeres på dagen – ved serier efter sidste lektion
-- 3) Har den ene markeret udført, bliver aftalen automatisk gennemført 7 dage efter
-- 4) Modtageren kan foreslå en ændring i stedet for kun at afvise
-- 5) Datoer i fortiden afvises
-- 8) En enkelt lektion i en serie kan aflyses

-- Dansk dato i dag
create or replace function public.today_dk()
returns date
language sql
stable
as $$ select (now() at time zone 'Europe/Copenhagen')::date $$;

-- Aflyste lektioner i en serie
alter table public.agreements add column if not exists cancelled_dates date[] not null default '{}';

-- Sidste dato i aftalen (sidste lektion i en serie)
create or replace function public.agreement_last_date(a public.agreements)
returns date
language sql
immutable
as $$ select case when a.date is null then null else a.date + (a.lesson_count - 1) * 7 end $$;

-- ---------- 5) Ingen datoer i fortiden – også når man foreslår ----------
create or replace function public.check_agreement_date(on_date date)
returns void
language plpgsql
stable
as $$
begin
  if on_date is not null and on_date < public.today_dk() then
    raise exception 'Datoen er allerede passeret';
  end if;
end;
$$;

drop function if exists public.propose_agreement(uuid, text, text, text, integer, date, time, time, integer);

create function public.propose_agreement(
  conv uuid, my_role text, title text, description text default '', price integer default null,
  on_date date default null, from_time time default null, to_time time default null, lessons integer default 1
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
  other := case when c.participant_a = me then c.participant_b else c.participant_a end;
  if other is null then raise exception 'Den anden part har slettet sin profil'; end if;

  if c.listing_id is not null then
    select * into l from public.listings where id = c.listing_id;
    if l.id is not null then
      role := case when (l.profile_id = me) = (l.type = 'offer') then 'seller' else 'buyer' end;
    end if;
  end if;
  if role not in ('seller', 'buyer') then raise exception 'Ugyldig rolle'; end if;

  perform public.check_agreement_date(on_date);
  if (from_time is not null or to_time is not null) and on_date is null then raise exception 'Vælg en dato, når du angiver et tidspunkt'; end if;
  if from_time is not null and to_time is not null and to_time <= from_time then raise exception 'Sluttidspunktet skal være efter starttidspunktet'; end if;
  if coalesce(lessons, 1) not between 1 and 52 then raise exception 'Antal lektioner skal være mellem 1 og 52'; end if;
  if coalesce(lessons, 1) > 1 and on_date is null then raise exception 'Vælg en dato for første lektion'; end if;

  insert into public.agreements (conversation_id, listing_id, buyer_id, seller_id, proposed_by, title, description, price, date, start_time, end_time, lesson_count)
  values (
    conv, c.listing_id,
    case when role = 'buyer' then me else other end,
    case when role = 'seller' then me else other end,
    me, btrim(title), coalesce(btrim(description), ''), price, on_date, from_time, to_time, coalesce(lessons, 1)
  )
  returning * into a;

  perform public.agreement_message(a, me, 'Aftale foreslået: ' || a.title);
  return a.id;
end;
$$;

revoke execute on function public.propose_agreement(uuid, text, text, text, integer, date, time, time, integer) from public, anon;
grant execute on function public.propose_agreement(uuid, text, text, text, integer, date, time, time, integer) to authenticated;

-- ---------- 1) Acceptér et tilbud direkte ----------
-- Ejeren af et søger-opslag accepterer et tilbud: aftalen er godkendt med det samme,
-- fordi den, der sendte tilbuddet, allerede har sagt ja til sin egen pris.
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

-- ---------- 4) Foreslå en ændring ----------
create or replace function public.counter_agreement(
  agreement uuid, title text, description text default '', price integer default null,
  on_date date default null, from_time time default null, to_time time default null, lessons integer default 1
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

  perform public.check_agreement_date(on_date);
  if (from_time is not null or to_time is not null) and on_date is null then raise exception 'Vælg en dato, når du angiver et tidspunkt'; end if;
  if from_time is not null and to_time is not null and to_time <= from_time then raise exception 'Sluttidspunktet skal være efter starttidspunktet'; end if;
  if coalesce(lessons, 1) not between 1 and 52 then raise exception 'Antal lektioner skal være mellem 1 og 52'; end if;
  if coalesce(lessons, 1) > 1 and on_date is null then raise exception 'Vælg en dato for første lektion'; end if;

  update public.agreements set status = 'declined', cancel_reason = 'Erstattet af et nyt forslag' where id = old.id;

  insert into public.agreements (conversation_id, listing_id, buyer_id, seller_id, proposed_by, title, description, price, date, start_time, end_time, lesson_count)
  values (old.conversation_id, old.listing_id, old.buyer_id, old.seller_id, me, btrim(title), coalesce(btrim(description), ''),
          price, on_date, from_time, to_time, coalesce(lessons, 1))
  returning * into a;

  perform public.agreement_message(a, me, 'Ændring foreslået: ' || a.title);
  return a.id;
end;
$$;

revoke execute on function public.counter_agreement(uuid, text, text, integer, date, time, time, integer) from public, anon;
grant execute on function public.counter_agreement(uuid, text, text, integer, date, time, time, integer) to authenticated;

-- ---------- 2) Udført kan først markeres på dagen ----------
create or replace function public.mark_agreement_done(agreement uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  a public.agreements;
  last_day date;
begin
  select * into a from public.agreements where id = agreement for update;
  if a.id is null or me not in (a.buyer_id, a.seller_id) then raise exception 'Aftalen findes ikke'; end if;
  if a.status <> 'accepted' then raise exception 'Aftalen er ikke aktiv'; end if;
  last_day := public.agreement_last_date(a);
  if last_day is not null and public.today_dk() < last_day then
    raise exception 'Du kan først markere aftalen som udført %', case when a.lesson_count > 1 then 'efter sidste lektion' else 'på dagen' end;
  end if;

  update public.agreements set
    buyer_done_at = case when me = buyer_id then coalesce(buyer_done_at, now()) else buyer_done_at end,
    seller_done_at = case when me = seller_id then coalesce(seller_done_at, now()) else seller_done_at end
  where id = agreement returning * into a;

  if a.buyer_done_at is not null and a.seller_done_at is not null then
    update public.agreements set status = 'completed', completed_at = now() where id = agreement returning * into a;
    perform public.agreement_message(a, me, 'Aftalen er gennemført – køberen kan nu skrive en anmeldelse.');
  else
    perform public.agreement_message(a, me, 'Markeret som udført: ' || a.title);
  end if;
end;
$$;

-- ---------- 3) Automatisk gennemført efter 7 dage ----------
-- Har den ene part markeret udført, og den anden ikke har reageret i 7 dage efter sidste dato,
-- bliver aftalen gennemført, så køberen kan anmelde, og den ikke hænger i kalenderen.
create or replace function public.auto_complete_agreements()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  a public.agreements;
  n integer := 0;
begin
  for a in
    select * from public.agreements x
    where x.status = 'accepted'
      and (x.buyer_done_at is not null or x.seller_done_at is not null)
      and greatest(coalesce(public.agreement_last_date(x), (coalesce(x.buyer_done_at, x.seller_done_at) at time zone 'Europe/Copenhagen')::date),
                   (coalesce(x.buyer_done_at, x.seller_done_at) at time zone 'Europe/Copenhagen')::date) + 7 <= public.today_dk()
  loop
    update public.agreements set status = 'completed', completed_at = now() where id = a.id returning * into a;
    perform public.agreement_message(a, coalesce(case when a.seller_done_at is not null then a.seller_id end, a.buyer_id),
      'Aftalen er gennemført automatisk efter 7 dage – køberen kan nu skrive en anmeldelse.');
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke execute on function public.auto_complete_agreements() from public, anon, authenticated;

do $$
begin
  perform cron.unschedule('auto-complete-agreements') where exists (select 1 from cron.job where jobname = 'auto-complete-agreements');
  perform cron.schedule('auto-complete-agreements', '30 3 * * *', 'select public.auto_complete_agreements()');
end $$;

-- ---------- 8) Aflys en enkelt lektion ----------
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
  if (lesson_date - a.date) % 7 <> 0 or lesson_date < a.date or lesson_date > public.agreement_last_date(a) then
    raise exception 'Der er ingen lektion den dag';
  end if;
  if lesson_date = any(a.cancelled_dates) then raise exception 'Lektionen er allerede aflyst'; end if;

  update public.agreements set cancelled_dates = array_append(cancelled_dates, lesson_date) where id = a.id returning * into a;
  perform public.agreement_message(a, me,
    'Lektion aflyst: ' || to_char(lesson_date, 'DD.MM.YYYY') || coalesce(' – ' || nullif(btrim(reason), ''), ''));
end;
$$;

revoke execute on function public.cancel_lesson(uuid, date, text) from public, anon;
grant execute on function public.cancel_lesson(uuid, date, text) to authenticated;

-- Skemaet springer aflyste lektioner over
drop view if exists public.my_schedule;
create view public.my_schedule
with (security_invoker = true) as
select
  a.id,
  a.conversation_id,
  a.title,
  a.price,
  (a.date + (n.i * 7))::date as date,
  a.start_time,
  a.end_time,
  a.status,
  n.i + 1 as lesson_no,
  a.lesson_count,
  case when a.seller_id = auth.uid() then 'seller' else 'buyer' end as my_role,
  coalesce(p.name, 'Slettet bruger') as other_name,
  l.department
from public.agreements a
cross join lateral generate_series(0, a.lesson_count - 1) as n(i)
left join public.profiles p on p.id = case when a.seller_id = auth.uid() then a.buyer_id else a.seller_id end
left join public.listings l on l.id = a.listing_id
where auth.uid() in (a.buyer_id, a.seller_id)
  and a.date is not null
  and a.status in ('proposed', 'accepted', 'completed')
  and not ((a.date + n.i * 7)::date = any(a.cancelled_dates));

grant select on public.my_schedule to authenticated;

-- Påmindelser springer aflyste lektioner over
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
    select a.*, (a.date + n.i * 7)::date as occ
    from public.agreements a
    cross join lateral generate_series(0, a.lesson_count - 1) as n(i)
    where a.status = 'accepted' and a.date is not null and (a.date + n.i * 7)::date = tomorrow
      and not ((a.date + n.i * 7)::date = any(a.cancelled_dates))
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
          || coalesce(' kl. ' || to_char(r.start_time, 'HH24:MI'), '')
          || coalesce('–' || to_char(r.end_time, 'HH24:MI'), '') || '.'
          || case when r.lesson_count > 1 then E'\nDet er lektion ' || ((r.occ - r.date) / 7 + 1) || ' af ' || r.lesson_count || '.' else '' end,
        '/samtale/' || r.conversation_id);
      insert into public.reminder_log (agreement_id, on_date, profile_id) values (r.id, r.occ, who);
      sent := sent + 1;
    end loop;
  end loop;
  return sent;
end;
$$;

revoke execute on function public.send_reminders() from public, anon, authenticated;
