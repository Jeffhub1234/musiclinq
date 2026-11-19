-- 0021: Opslag der lever og dør ordentligt + tryghed og anmeldelser
-- 1) "Gør aktiv igen" giver et udløbet opslag nye dage
-- 3) Tryghed tæller kun opgaver, man har udført (ikke dem, man har købt)
-- 5) Mail til køberen dagen efter en gennemført aftale: skriv en anmeldelse
-- 6) Tilbyder-opslag udløber efter 6 måneder, søger-opslag efter 60 dage – med mail 3 dage før og mulighed for at forlænge

-- ---------- Udløb ----------
create or replace function public.listing_lifetime(l public.listings)
returns timestamptz
language sql
stable
as $$
  select case
    when l.type = 'request' and l.event_date is not null and l.event_date >= public.today_dk() then (l.event_date + 1)::timestamptz
    when l.type = 'request' then now() + interval '60 days'
    else now() + interval '180 days'
  end;
$$;

create or replace function public.set_listing_expiry()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' or new.type is distinct from old.type then
    new.expires_at := public.listing_lifetime(new);
    return new;
  end if;
  -- Ny dato på et søger-opslag
  if new.type = 'request' and new.event_date is distinct from old.event_date and new.event_date is not null then
    new.expires_at := (new.event_date + 1)::timestamptz;
  end if;
  -- Gjort aktivt igen efter pause eller udløb: nye dage
  if new.status = 'active' and (old.status <> 'active' or old.expires_at <= now()) then
    new.expires_at := public.listing_lifetime(new);
  end if;
  return new;
end;
$$;

drop trigger if exists listings_set_expiry on public.listings;
create trigger listings_set_expiry
  before insert or update on public.listings
  for each row execute function public.set_listing_expiry();

-- Eksisterende tilbyder-opslag får en udløbsdato – mindst 30 dage fra nu, så intet forsvinder pludselig
update public.listings
set expires_at = greatest(created_at + interval '180 days', now() + interval '30 days')
where type = 'offer' and expires_at is null;

-- Forlæng et opslag (kun ejeren)
create or replace function public.extend_listing(listing uuid)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  l public.listings;
begin
  select * into l from public.listings where id = listing;
  if l.id is null or l.profile_id <> me then raise exception 'Opslaget findes ikke'; end if;
  if l.status in ('filled', 'closed') then raise exception 'Opslaget er lukket – gør det aktivt igen i stedet'; end if;
  update public.listings set expires_at = public.listing_lifetime(l), status = 'active' where id = l.id returning * into l;
  return l.expires_at;
end;
$$;

revoke execute on function public.extend_listing(uuid) from public, anon;
grant execute on function public.extend_listing(uuid) to authenticated;

-- ---------- 3) Tryghed: kun udførte opgaver ----------
create or replace function public.profile_trust(p uuid)
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'completed_jobs', (
      select count(*) from public.agreements a
      where a.status = 'completed' and a.seller_id = pr.id
    ),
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

-- ---------- 5) og 6) Daglige mails ----------
create table if not exists public.review_nudge_log (
  agreement_id uuid primary key references public.agreements (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.review_nudge_log enable row level security;

create table if not exists public.expiry_warning_log (
  listing_id uuid not null references public.listings (id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (listing_id, expires_at)
);
alter table public.expiry_warning_log enable row level security;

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

do $$
begin
  perform cron.unschedule('daily-nudges') where exists (select 1 from cron.job where jobname = 'daily-nudges');
  perform cron.schedule('daily-nudges', '0 9 * * *', 'select public.send_daily_nudges()');
end $$;
