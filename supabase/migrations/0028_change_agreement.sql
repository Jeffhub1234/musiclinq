-- 0028: Foreslå en ændring til en aftale, der er på plads
-- Den gamle aftale gælder, indtil den anden siger ja. Siger de ja, erstattes den gamle af den nye.
-- Siger de nej (eller trækkes forslaget tilbage), er alt som før.

alter table public.agreements add column if not exists replaces uuid references public.agreements (id) on delete set null;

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
begin
  select * into old from public.agreements where id = agreement for update;
  if old.id is null or me not in (old.buyer_id, old.seller_id) then raise exception 'Aftalen findes ikke'; end if;
  if old.status <> 'accepted' then raise exception 'Man kan kun foreslå ændringer til en aftale, der er på plads'; end if;
  if (case when me = old.buyer_id then old.seller_id else old.buyer_id end) is null then raise exception 'Den anden part har slettet sin profil'; end if;
  if nullif(btrim(propose_change.title), '') is null then raise exception 'Skriv, hvad aftalen går ud på'; end if;
  if propose_change.plan not in ('total', 'per_lesson') then raise exception 'Ugyldig betalingsform'; end if;

  if dates is not null and coalesce(lessons, 1) > 1 then
    on_date := (select min(d) from unnest(dates) as d);
  end if;
  perform public.check_agreement_times(on_date, from_time, to_time, lessons);

  -- Kun ét ændringsforslag ad gangen: et ældre, ubesvaret forslag erstattes
  update public.agreements set status = 'declined', cancel_reason = 'Erstattet af et nyt forslag'
  where replaces = old.id and status = 'proposed';

  insert into public.agreements (conversation_id, listing_id, buyer_id, seller_id, proposed_by, title, description, price,
                                 date, start_time, end_time, lesson_count, payment_plan, replaces)
  values (old.conversation_id, old.listing_id, old.buyer_id, old.seller_id, me, btrim(propose_change.title),
          coalesce(btrim(propose_change.description), ''), propose_change.price, on_date, from_time, to_time, coalesce(lessons, 1),
          case when coalesce(lessons, 1) > 1 then propose_change.plan else 'total' end, old.id)
  returning * into a;

  perform public.apply_custom_lessons(a.id, a.lesson_count, dates, starts, ends);

  perform public.agreement_message(a, me, 'Ændring foreslået: ' || a.title);
  return a.id;
end;
$$;

revoke execute on function public.propose_change(uuid, text, text, integer, date, time, time, integer, text, date[], time[], time[]) from public, anon;
grant execute on function public.propose_change(uuid, text, text, integer, date, time, time, integer, text, date[], time[], time[]) to authenticated;

-- ---------- Svar: acceptér en ændring erstatter den gamle aftale ----------
create or replace function public.respond_agreement(agreement uuid, accept boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  a public.agreements;
  old public.agreements;
begin
  select * into a from public.agreements where id = agreement for update;
  if a.id is null or me not in (a.buyer_id, a.seller_id) then raise exception 'Aftalen findes ikke'; end if;
  if a.status <> 'proposed' then raise exception 'Aftalen er ikke længere åben'; end if;
  if a.proposed_by = me then raise exception 'Den anden part skal svare'; end if;

  if accept and a.replaces is not null then
    select * into old from public.agreements where id = a.replaces for update;
    if old.id is null or old.status <> 'accepted' then
      raise exception 'Den oprindelige aftale er ikke længere aktiv – lav en ny aftale i stedet';
    end if;
    update public.agreements set status = 'cancelled', cancelled_by = me, cancel_reason = 'Erstattet af en ændring'
    where id = old.id;
  end if;

  update public.agreements set status = case when accept then 'accepted' else 'declined' end
  where id = agreement returning * into a;

  perform public.agreement_message(a, me,
    case
      when a.replaces is not null and accept then 'Ændring accepteret: '
      when a.replaces is not null then 'Ændring afvist – den gamle aftale gælder stadig: '
      when accept then 'Aftale accepteret: '
      else 'Aftale afvist: '
    end || a.title);
end;
$$;

revoke execute on function public.respond_agreement(uuid, boolean) from public, anon;
grant execute on function public.respond_agreement(uuid, boolean) to authenticated;

-- ---------- Modforslag til en ændring er stadig en ændring ----------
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

  insert into public.agreements (conversation_id, listing_id, buyer_id, seller_id, proposed_by, title, description, price,
                                 date, start_time, end_time, lesson_count, payment_plan, replaces)
  values (old.conversation_id, old.listing_id, old.buyer_id, old.seller_id, me, btrim(counter_agreement.title), coalesce(btrim(counter_agreement.description), ''),
          counter_agreement.price, on_date, from_time, to_time, coalesce(lessons, 1),
          case when coalesce(lessons, 1) > 1 then counter_agreement.plan else 'total' end, old.replaces)
  returning * into a;

  perform public.apply_custom_lessons(a.id, a.lesson_count, dates, starts, ends);

  perform public.agreement_message(a, me, 'Ændring foreslået: ' || a.title);
  return a.id;
end;
$$;
