-- 0023: Anmeldelser af længere forløb
-- Et undervisningsforløb på 4+ lektioner kan anmeldes allerede efter 3. lektion,
-- så underviseren ikke skal vente til sidste lektion på sin første anmeldelse.
-- Det er stadig kun én anmeldelse og én påmindelse pr. forløb.

-- Antal lektioner, der har fundet sted (aflyste tæller ikke)
create or replace function public.lessons_passed(a public.agreements)
returns integer
language sql
stable
as $$
  select case when a.date is null then 0 else (
    select count(*)::int
    from generate_series(0, a.lesson_count - 1) as n(i)
    where (a.date + n.i * 7) <= public.today_dk()
      and not ((a.date + n.i * 7)::date = any(a.cancelled_dates))
  ) end
$$;

-- Kan køberen anmelde nu?
create or replace function public.can_review_now(a public.agreements)
returns boolean
language sql
stable
as $$
  select a.status = 'completed'
      or (a.status = 'accepted' and a.lesson_count > 3 and public.lessons_passed(a) >= 3)
$$;

create or replace function public.submit_review(agreement uuid, rating integer, body text default '')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  a public.agreements;
begin
  select * into a from public.agreements where id = agreement;
  if a.id is null or me not in (a.buyer_id, a.seller_id) then raise exception 'Aftalen findes ikke'; end if;
  if me <> a.buyer_id then raise exception 'Kun den, der har købt, kan anmelde'; end if;
  if not public.can_review_now(a) then
    raise exception 'I kan først anmelde, når begge har markeret aftalen som udført – eller efter 3. lektion i et længere forløb';
  end if;
  if a.status = 'completed' and a.completed_at < now() - interval '60 days' then raise exception 'Fristen for at anmelde er udløbet'; end if;

  insert into public.reviews (agreement_id, from_profile_id, to_profile_id, rating, body)
  values (agreement, me, a.seller_id, rating, coalesce(btrim(body), ''));

  perform public.refresh_rating(a.seller_id);
end;
$$;

revoke execute on function public.submit_review(uuid, integer, text) from public, anon;
grant execute on function public.submit_review(uuid, integer, text) to authenticated;

-- Påmindelser: én mail pr. forløb – efter 3. lektion eller når aftalen er gennemført, hvad der kommer først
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
  -- Skriv en anmeldelse: køberen, dagen efter aftalen blev gennemført
  for r in
    select a.*, coalesce(p.name, 'den anden') as seller_name
    from public.agreements a
    left join public.profiles p on p.id = a.seller_id
    where a.status = 'completed'
      and a.buyer_id is not null
      and a.completed_at between now() - interval '3 days' and now() - interval '20 hours'
      and not exists (select 1 from public.reviews rv where rv.agreement_id = a.id and rv.from_profile_id = a.buyer_id)
      and not exists (select 1 from public.review_nudge_log l where l.agreement_id = a.id)
  loop
    perform public.send_email(r.buyer_id, r.conversation_id, 'review',
      'Hvordan gik det med ' || r.seller_name || '?',
      'Skriv en anmeldelse',
      'Aftalen “' || r.title || '” er gennemført. Skriv et par ord om, hvordan det gik – det tager et minut og hjælper andre med at finde nogen, de kan stole på.',
      '/samtale/' || r.conversation_id);
    insert into public.review_nudge_log (agreement_id) values (r.id);
    n := n + 1;
  end loop;

  -- Længere forløb: dagen efter 3. lektion (kun hvis 3. lektion var i går, så gamle forløb ikke får mail)
  for r in
    select a.*, coalesce(p.name, 'den anden') as seller_name
    from public.agreements a
    left join public.profiles p on p.id = a.seller_id
    where a.status = 'accepted'
      and a.buyer_id is not null
      and a.lesson_count > 3
      and public.lessons_passed(a) >= 3
      and (select max(d) from (
             select (a.date + i * 7)::date as d
             from generate_series(0, a.lesson_count - 1) as g(i)
             where not ((a.date + i * 7)::date = any(a.cancelled_dates))
             order by 1 limit 3
           ) first3) = public.today_dk() - 1
      and not exists (select 1 from public.reviews rv where rv.agreement_id = a.id and rv.from_profile_id = a.buyer_id)
      and not exists (select 1 from public.review_nudge_log l where l.agreement_id = a.id)
  loop
    perform public.send_email(r.buyer_id, r.conversation_id, 'review',
      'Hvordan går det med ' || r.seller_name || '?',
      'Skriv en anmeldelse',
      'Du har haft 3 lektioner i “' || r.title || '”. Skriv et par ord om, hvordan det går – det hjælper andre med at finde en god underviser. Du får ikke flere påmindelser om dette forløb.',
      '/samtale/' || r.conversation_id);
    insert into public.review_nudge_log (agreement_id) values (r.id);
    n := n + 1;
  end loop;

  -- Dit opslag udløber snart: ejeren, ca. 3 dage før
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
