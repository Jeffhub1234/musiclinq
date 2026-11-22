-- 0030: Ændringer midt i et forløb
-- Lektioner, der allerede er afholdt, følger med uændret i den nye udgave af aftalen.
-- Deres dato er passeret, så de skal ikke afvises – men kun hvis de stod i den oprindelige aftale.

-- Gem lektionerne – datoer i "keep" er gamle lektioner og tjekkes ikke for, om de er passeret
create or replace function public.apply_custom_lessons(ag uuid, lessons integer, ds date[], ss time[], es time[], keep date[])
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
    if not (ds[i] = any(coalesce(keep, '{}'))) then
      perform public.check_agreement_times(ds[i], ss[i], es[i], 1);
    end if;
  end loop;

  insert into public.agreement_lessons (agreement_id, lesson_no, date, start_time, end_time)
  select ag, row_number() over (order by t.d), t.d, t.s, t.e
  from unnest(ds, ss, es) as t(d, s, e);

  update public.agreements x set
    schedule = 'custom',
    date = f.date, start_time = f.start_time, end_time = f.end_time
  from (select l.date, l.start_time, l.end_time from public.agreement_lessons l
        where l.agreement_id = ag order by l.lesson_no limit 1) f
  where x.id = ag;
end;
$$;

revoke execute on function public.apply_custom_lessons(uuid, integer, date[], time[], time[], date[]) from public, anon, authenticated;

-- Den gamle udgave (uden keep) bruges stadig af nye forslag
create or replace function public.apply_custom_lessons(ag uuid, lessons integer, ds date[], ss time[], es time[])
returns void
language sql
security definer
set search_path = public
as $$ select public.apply_custom_lessons(ag, lessons, ds, ss, es, '{}'::date[]) $$;

revoke execute on function public.apply_custom_lessons(uuid, integer, date[], time[], time[]) from public, anon, authenticated;

-- Afholdte lektioner i en aftale
create or replace function public.past_lesson_dates(a public.agreements)
returns date[]
language sql
stable
as $$ select coalesce(array_agg(s.date), '{}') from public.lesson_slots(a) s where s.date < public.today_dk() $$;

-- ---------- Foreslå en ændring ----------
create or replace function public.propose_change(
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
  keep date[];
  first_future date;
begin
  select * into old from public.agreements where id = agreement for update;
  if old.id is null or me not in (old.buyer_id, old.seller_id) then raise exception 'Aftalen findes ikke'; end if;
  if old.status <> 'accepted' then raise exception 'Man kan kun foreslå ændringer til en aftale, der er på plads'; end if;
  if (case when me = old.buyer_id then old.seller_id else old.buyer_id end) is null then raise exception 'Den anden part har slettet sin profil'; end if;
  if nullif(btrim(propose_change.title), '') is null then raise exception 'Skriv, hvad aftalen går ud på'; end if;
  if propose_change.plan not in ('total', 'per_lesson') then raise exception 'Ugyldig betalingsform'; end if;

  keep := public.past_lesson_dates(old);
  if dates is not null and coalesce(lessons, 1) > 1 then
    on_date := (select min(d) from unnest(dates) as d);
    first_future := (select min(d) from unnest(dates) as d where not (d = any(keep)));
    if first_future is null then raise exception 'Der er ingen kommende lektioner at ændre'; end if;
    perform public.check_agreement_times(first_future, null, null, lessons);
  else
    perform public.check_agreement_times(on_date, from_time, to_time, lessons);
  end if;

  update public.agreements set status = 'declined', cancel_reason = 'Erstattet af et nyt forslag'
  where replaces = old.id and status = 'proposed';

  insert into public.agreements (conversation_id, listing_id, buyer_id, seller_id, proposed_by, title, description, price,
                                 date, start_time, end_time, lesson_count, payment_plan, replaces)
  values (old.conversation_id, old.listing_id, old.buyer_id, old.seller_id, me, btrim(propose_change.title),
          coalesce(btrim(propose_change.description), ''), propose_change.price, on_date, from_time, to_time, coalesce(lessons, 1),
          case when coalesce(lessons, 1) > 1 then propose_change.plan else 'total' end, old.id)
  returning * into a;

  perform public.apply_custom_lessons(a.id, a.lesson_count, dates, starts, ends, keep);
  -- Afholdte lektioner, der var aflyst, er stadig aflyst
  update public.agreements set cancelled_dates = (select coalesce(array_agg(d), '{}') from unnest(old.cancelled_dates) d where d = any(keep)) where id = a.id;

  perform public.agreement_message(a, me, 'Ændring foreslået: ' || a.title);
  return a.id;
end;
$$;

-- ---------- Modforslag til en ændring: samme regel ----------
create or replace function public.counter_agreement(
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
  orig public.agreements;
  a public.agreements;
  keep date[] := '{}';
  first_future date;
begin
  select * into old from public.agreements where id = agreement for update;
  if old.id is null or me not in (old.buyer_id, old.seller_id) then raise exception 'Aftalen findes ikke'; end if;
  if old.status <> 'proposed' then raise exception 'Man kan kun foreslå ændringer til et forslag, der venter på svar'; end if;
  if old.proposed_by = me then raise exception 'Træk dit eget forslag tilbage og lav et nyt i stedet'; end if;
  if counter_agreement.plan not in ('total', 'per_lesson') then raise exception 'Ugyldig betalingsform'; end if;

  if old.replaces is not null then
    select * into orig from public.agreements where id = old.replaces;
    if orig.id is not null then keep := public.past_lesson_dates(orig); end if;
  end if;

  if dates is not null and coalesce(lessons, 1) > 1 then
    on_date := (select min(d) from unnest(dates) as d);
    first_future := (select min(d) from unnest(dates) as d where not (d = any(keep)));
    if first_future is null then raise exception 'Der er ingen kommende lektioner at ændre'; end if;
    perform public.check_agreement_times(first_future, null, null, lessons);
  else
    perform public.check_agreement_times(on_date, from_time, to_time, lessons);
  end if;

  update public.agreements set status = 'declined', cancel_reason = 'Erstattet af et nyt forslag' where id = old.id;

  insert into public.agreements (conversation_id, listing_id, buyer_id, seller_id, proposed_by, title, description, price,
                                 date, start_time, end_time, lesson_count, payment_plan, replaces)
  values (old.conversation_id, old.listing_id, old.buyer_id, old.seller_id, me, btrim(counter_agreement.title), coalesce(btrim(counter_agreement.description), ''),
          counter_agreement.price, on_date, from_time, to_time, coalesce(lessons, 1),
          case when coalesce(lessons, 1) > 1 then counter_agreement.plan else 'total' end, old.replaces)
  returning * into a;

  perform public.apply_custom_lessons(a.id, a.lesson_count, dates, starts, ends, keep);
  if orig.id is not null then
    update public.agreements set cancelled_dates = (select coalesce(array_agg(d), '{}') from unnest(orig.cancelled_dates) d where d = any(keep)) where id = a.id;
  end if;

  perform public.agreement_message(a, me, 'Ændring foreslået: ' || a.title);
  return a.id;
end;
$$;
