-- 0025: Tæl personer og lektioner – ikke antal aftaler
-- 1) Én synlig anmeldelse pr. køber pr. sælger. Anmelder man igen (efter en ny aftale),
--    erstatter den nye anmeldelse den gamle. Så giver 10 enkeltlektioner ikke 10 anmeldelser.
-- 2) Påmindelser om at anmelde: kun første gang, et par har arbejdet sammen.
-- 3) Tryghed: tal pr. afdeling (elever og lektioner, arrangementer og kunder osv.)

-- ---------- 1) Anmeldelser: kun den nyeste fra hver person tæller ----------
create or replace function public.review_is_visible(r public.reviews)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not r.hidden
    and exists (select 1 from public.agreements a where a.id = r.agreement_id and a.seller_id = r.to_profile_id)
    and not exists (
      select 1 from public.reviews o
      where o.from_profile_id = r.from_profile_id
        and o.to_profile_id = r.to_profile_id
        and not o.hidden
        and (o.created_at > r.created_at or (o.created_at = r.created_at and o.id > r.id))
    );
$$;

-- Genberegn alle bedømmelser efter den nye regel
select public.refresh_rating(id) from public.profiles;

-- ---------- 2) Påmindelser: én gang pr. par ----------
create or replace function public.pair_already_nudged(buyer uuid, seller uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.reviews rv where rv.from_profile_id = buyer and rv.to_profile_id = seller)
      or exists (
        select 1 from public.review_nudge_log l
        join public.agreements a2 on a2.id = l.agreement_id
        where a2.buyer_id = buyer and a2.seller_id = seller
      );
$$;

revoke execute on function public.pair_already_nudged(uuid, uuid) from public, anon, authenticated;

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
  -- Skriv en anmeldelse: køberen, dagen efter første gennemførte aftale med denne sælger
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
    -- To aftaler med samme person samme dag giver kun én mail
    if public.pair_already_nudged(r.buyer_id, r.seller_id) then continue; end if;
    perform public.send_email(r.buyer_id, r.conversation_id, 'review',
      'Hvordan gik det med ' || r.seller_name || '?',
      'Skriv en anmeldelse',
      'Aftalen “' || r.title || '” er gennemført. Skriv et par ord om, hvordan det gik – det tager et minut og hjælper andre med at finde nogen, de kan stole på.',
      '/samtale/' || r.conversation_id);
    insert into public.review_nudge_log (agreement_id) values (r.id);
    n := n + 1;
  end loop;

  -- Længere forløb: dagen efter 3. lektion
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

-- ---------- 3) Tryghed: tal pr. afdeling ----------
-- Tæller gennemførte aftaler + lektioner, der har fundet sted i igangværende forløb.
-- completed_jobs = antal forskellige personer, man har arbejdet for.
create or replace function public.profile_trust(p uuid)
returns json
language sql
stable
security definer
set search_path = public
as $$
  with done as (
    select a.buyer_id,
           coalesce(l.department, 'andet') as department,
           case when a.status = 'completed'
                then greatest(a.lesson_count - coalesce(cardinality(a.cancelled_dates), 0), 1)
                else public.lessons_passed(a) end as lessons
    from public.agreements a
    left join public.listings l on l.id = a.listing_id
    where a.seller_id = p
      and a.buyer_id is not null
      and (a.status = 'completed'
           or (a.status = 'accepted' and a.lesson_count > 1 and public.lessons_passed(a) >= 1))
  ),
  per_buyer as (
    select department, buyer_id, count(*) as n from done group by department, buyer_id
  ),
  stats as (
    select d.department,
           count(distinct d.buyer_id)::int as people,
           count(*)::int as jobs,
           sum(d.lessons)::int as lessons,
           (select count(*)::int from per_buyer b where b.department = d.department and b.n > 1) as repeat
    from done d
    group by d.department
  )
  select json_build_object(
    'completed_jobs', (select count(distinct buyer_id) from done),
    'stats', coalesce((select json_agg(s order by s.jobs desc) from stats s), '[]'::json),
    'email_confirmed', (select u.email_confirmed_at is not null from auth.users u where u.id = pr.id),
    'member_since', pr.created_at,
    'portfolio_count', (select count(*) from public.portfolio_items i where i.profile_id = pr.id),
    'audio_count', (select count(*) from public.portfolio_items i where i.profile_id = pr.id and i.kind = 'audio'),
    'has_avatar', pr.avatar_url is not null,
    'has_bio', coalesce(char_length(pr.bio), 0) >= 20,
    'link_count', (select count(*) from jsonb_each_text(pr.links) l where coalesce(l.value, '') <> ''),
    'rating_avg', pr.rating_avg,
    'rating_count', pr.rating_count
  )
  from public.profiles pr
  where pr.id = p
    and (pr.hidden = false or pr.id = auth.uid() or public.is_admin());
$$;
