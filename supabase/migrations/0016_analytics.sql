-- 0016: Data til Power BI
-- 1) Anonym hændelseslog (visninger, søgninger, klik på "Skriv til", oprettelser) – ingen navne eller mails
-- 2) Skemaet "analytics" med views som en stjernemodel (fakta + dimensioner). Brugere er pseudonymiserede.
-- 3) Simulerede data i egne tabeller (source = 'demo'), som aldrig vises på siden
-- 4) Rollen powerbi_reader, der kun kan læse analytics
--
-- Efter kørsel: skift adgangskoden til powerbi_reader (se nederst) og kør
--   select analytics.generate_demo();
-- for at lave de simulerede data.

-- ---------- 1) Hændelseslog ----------
create table if not exists public.events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  event text not null check (event in ('listing_view', 'search', 'contact_click', 'signup', 'listing_created')),
  department text check (department is null or department in ('undervisning', 'livemusik', 'produktion', 'band')),
  listing_id uuid,
  query text check (query is null or char_length(query) <= 100),
  result_count integer
);
create index if not exists events_created_idx on public.events (created_at);
alter table public.events enable row level security;
-- Ingen politikker: klienter kan hverken læse eller skrive direkte – kun via log_event()

create or replace function public.log_event(
  p_event text, p_department text default null, p_listing uuid default null, p_query text default null, p_results integer default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_event not in ('listing_view', 'search', 'contact_click', 'signup', 'listing_created') then return; end if;
  insert into public.events (event, department, listing_id, query, result_count)
  values (
    p_event,
    case when p_department in ('undervisning', 'livemusik', 'produktion', 'band') then p_department end,
    p_listing,
    nullif(lower(left(btrim(coalesce(p_query, '')), 100)), ''),
    p_results
  );
exception when others then
  -- Statistik må aldrig få siden til at fejle
  return;
end;
$$;

revoke execute on function public.log_event(text, text, uuid, text, integer) from public;
grant execute on function public.log_event(text, text, uuid, text, integer) to anon, authenticated;

-- ---------- 2) Analyse-skemaet ----------
create schema if not exists analytics;
create schema if not exists analytics_private;
revoke all on schema analytics from public;
revoke all on schema analytics_private from public;

-- Hemmeligt salt til pseudonymer (kun læsbart for databasens ejer)
create table if not exists analytics_private.salt (id int primary key default 1, value text not null);
insert into analytics_private.salt (id, value) values (1, gen_random_uuid()::text) on conflict (id) do nothing;

-- Stabilt, anonymt id for en bruger: samme bruger får altid samme nøgle, men den kan ikke føres tilbage
create or replace function analytics_private.pkey(p uuid)
returns text
language sql
stable
security definer
set search_path = analytics_private, public
as $$
  select case when p is null then null else 'u' || left(md5(p::text || (select value from analytics_private.salt where id = 1)), 11) end;
$$;

-- ----- Tabeller til simulerede data (samme kolonner som de levende views) -----
create table if not exists analytics.demo_profiles (
  profile_key text primary key, created_at timestamptz, region text, onboarded boolean, has_avatar boolean, has_bio boolean,
  rating_avg numeric, rating_count integer
);
create table if not exists analytics.demo_listings (
  listing_key text primary key, profile_key text, type text, department text, subcategory text, region text,
  price integer, price_unit text, lesson_minutes integer, online boolean, own_gear boolean, status text, created_at timestamptz
);
create table if not exists analytics.demo_conversations (
  conversation_key text primary key, listing_key text, department text, started_at timestamptz,
  first_reply_minutes numeric, message_count integer, offer_count integer
);
create table if not exists analytics.demo_agreements (
  agreement_key text primary key, conversation_key text, listing_key text, department text, buyer_key text, seller_key text,
  price integer, lesson_count integer, status text, created_at timestamptz, completed_at timestamptz
);
create table if not exists analytics.demo_reviews (
  review_key text primary key, agreement_key text, to_profile_key text, rating integer, created_at timestamptz
);
create table if not exists analytics.demo_events (
  id bigint generated always as identity primary key, event text, department text, query text, result_count integer, created_at timestamptz
);

-- ----- Dimensioner -----
create or replace view analytics.dim_date as
select
  d::date as date,
  extract(year from d)::int as year,
  extract(month from d)::int as month,
  to_char(d, 'YYYY-MM') as year_month,
  (array['januar','februar','marts','april','maj','juni','juli','august','september','oktober','november','december'])[extract(month from d)::int] as month_name,
  extract(isoyear from d)::int * 100 + extract(week from d)::int as year_week,
  extract(week from d)::int as week,
  extract(isodow from d)::int as weekday,
  (array['mandag','tirsdag','onsdag','torsdag','fredag','lørdag','søndag'])[extract(isodow from d)::int] as weekday_name
from generate_series(date '2026-01-01', date '2027-12-31', interval '1 day') d;

create or replace view analytics.dim_department as
select * from (values
  ('undervisning', 'Undervisning', '#3c7a4f', 1),
  ('livemusik', 'Livemusik', '#7a3c7a', 2),
  ('produktion', 'Produktion', '#2f4fd1', 3),
  ('band', 'Band', '#8a5a1f', 4)
) as t(department, department_name, color, sort_order);

create or replace view analytics.dim_region as
select * from (values
  ('København og omegn', 'Sjælland', 1), ('Nordsjælland', 'Sjælland', 2), ('Bornholm', 'Sjælland', 3),
  ('Sjælland og øerne', 'Sjælland', 4), ('Fyn', 'Syddanmark', 5), ('Sydjylland', 'Syddanmark', 6),
  ('Midt- og Vestjylland', 'Midtjylland', 7), ('Østjylland', 'Midtjylland', 8), ('Nordjylland', 'Nordjylland', 9)
) as t(region, landsdel_gruppe, sort_order);

create or replace view analytics.dim_profile as
select 'live' as source, analytics_private.pkey(p.id) as profile_key, p.created_at, p.created_at::date as created_date, p.region,
       p.onboarded, p.avatar_url is not null as has_avatar, coalesce(char_length(p.bio), 0) >= 20 as has_bio,
       p.rating_avg, p.rating_count
from public.profiles p
where not p.hidden
union all
select 'demo', profile_key, created_at, created_at::date, region, onboarded, has_avatar, has_bio, rating_avg, rating_count
from analytics.demo_profiles;

-- ----- Fakta -----
create or replace view analytics.fact_listings as
select 'live' as source, l.id::text as listing_key, analytics_private.pkey(l.profile_id) as profile_key, l.type, l.department,
       l.subcategory, l.region, l.price, l.price_unit, l.lesson_minutes, l.online, l.own_gear, l.status,
       l.created_at, l.created_at::date as created_date
from public.listings l
join public.profiles p on p.id = l.profile_id and not p.hidden
where not l.hidden
union all
select 'demo', listing_key, profile_key, type, department, subcategory, region, price, price_unit, lesson_minutes, online, own_gear,
       status, created_at, created_at::date
from analytics.demo_listings;

-- Samtaler med tid til første svar (fra den anden part)
create or replace view analytics.fact_conversations as
with msgs as (
  select m.conversation_id, m.sender_id, m.kind, m.created_at
  from public.messages m
  where m.kind in ('text', 'offer') and m.sender_id is not null
),
firsts as (
  select distinct on (conversation_id) conversation_id, sender_id as first_sender, created_at as first_at
  from msgs order by conversation_id, created_at
)
select 'live' as source, c.id::text as conversation_key, c.listing_id::text as listing_key, l.department,
       f.first_at as started_at, f.first_at::date as started_date,
       round(extract(epoch from (
         select min(m.created_at) from msgs m where m.conversation_id = c.id and m.sender_id <> f.first_sender and m.created_at > f.first_at
       ) - f.first_at) / 60.0, 1) as first_reply_minutes,
       (select count(*) from msgs m where m.conversation_id = c.id)::int as message_count,
       (select count(*) from msgs m where m.conversation_id = c.id and m.kind = 'offer')::int as offer_count
from public.conversations c
join firsts f on f.conversation_id = c.id
left join public.listings l on l.id = c.listing_id
union all
select 'demo', conversation_key, listing_key, department, started_at, started_at::date, first_reply_minutes, message_count, offer_count
from analytics.demo_conversations;

create or replace view analytics.fact_agreements as
select 'live' as source, a.id::text as agreement_key, a.conversation_id::text as conversation_key, a.listing_id::text as listing_key,
       l.department, analytics_private.pkey(a.buyer_id) as buyer_key, analytics_private.pkey(a.seller_id) as seller_key,
       a.price, a.lesson_count, a.status, a.created_at, a.created_at::date as created_date, a.completed_at,
       round(extract(epoch from (a.completed_at - a.created_at)) / 86400.0, 1) as days_to_complete
from public.agreements a
left join public.listings l on l.id = a.listing_id
union all
select 'demo', agreement_key, conversation_key, listing_key, department, buyer_key, seller_key, price, lesson_count, status,
       created_at, created_at::date, completed_at, round(extract(epoch from (completed_at - created_at)) / 86400.0, 1)
from analytics.demo_agreements;

create or replace view analytics.fact_reviews as
select 'live' as source, r.id::text as review_key, r.agreement_id::text as agreement_key, analytics_private.pkey(r.to_profile_id) as to_profile_key,
       r.rating, r.created_at, r.created_at::date as created_date
from public.reviews r
where public.review_is_visible(r)
union all
select 'demo', review_key, agreement_key, to_profile_key, rating, created_at, created_at::date
from analytics.demo_reviews;

create or replace view analytics.fact_events as
select 'live' as source, e.event, e.department, e.query, e.result_count, e.created_at, e.created_at::date as created_date
from public.events e
union all
select 'demo', event, department, query, result_count, created_at, created_at::date
from analytics.demo_events;

-- ---------- 3) Simulerede data ----------
-- Realistisk aktivitet over de sidste ~6 måneder. Kan køres igen; den sletter først de gamle demodata.
create or replace function analytics.generate_demo(n_users integer default 300)
returns text
language plpgsql
security definer
set search_path = analytics, public
as $$
declare
  regions text[] := array['København og omegn','København og omegn','København og omegn','Østjylland','Østjylland','Fyn',
                          'Nordsjælland','Sjælland og øerne','Midt- og Vestjylland','Sydjylland','Nordjylland','Bornholm'];
  subs_u text[] := array['Sang','Klaver','Guitar','Produktion','Trommer','Bas','Violin','Sangskrivning','DJ','Musikteori & hørelære'];
  subs_l text[] := array['Band','Duo & solo','DJ','Lydtekniker','Pianist','Jazzband','Trubadur','Strygekvartet'];
  subs_p text[] := array['Mix & master','Beats & produktion','Sangskrivning','Indspilning & studie','Vokalproduktion & tuning','Arrangement'];
  subs_b text[] := array['Guitar','Bas','Trommer','Keys','Vokal','Saxofon','Kor'];
  searches text[] := array['sangtimer','guitar begynder','klaver','band til bryllup','dj fest','mix og master','beats','trommeslager',
                           'bassist','producer','jazz','vokal','sangskriver','firmafest','julefrokost band','lydtekniker',
                           'harpe','sækkepibe','tuba lærer','metal trommer århus','gospelkor','ukulele børn'];
  zero_hits text[] := array['harpe','sækkepibe','tuba lærer','gospelkor'];
  u record; l record; c record; a record;
  i int; n int; k int;
  dept text; typ text; sub text; unit text; pr int; created timestamptz; st text; lessons int; v_rating int;
  t0 timestamptz := now() - interval '180 days';
begin
  truncate analytics.demo_profiles, analytics.demo_listings, analytics.demo_conversations,
           analytics.demo_agreements, analytics.demo_reviews, analytics.demo_events restart identity;

  -- Brugere: væksten tager til over tid (flere nye brugere de seneste måneder)
  for i in 1..n_users loop
    insert into analytics.demo_profiles values (
      'd' || lpad(i::text, 5, '0'),
      t0 + (interval '180 days') * sqrt(random()),
      regions[1 + floor(random() * array_length(regions, 1))::int],
      random() < 0.85, random() < 0.6, random() < 0.5, null, 0
    );
  end loop;

  -- Opslag
  n := 0;
  for u in select * from analytics.demo_profiles where onboarded loop
    for k in 1..(case when random() < 0.45 then 0 when random() < 0.75 then 1 when random() < 0.92 then 2 else 3 end) loop
      n := n + 1;
      dept := (array['undervisning','undervisning','undervisning','undervisning','livemusik','livemusik','livemusik','produktion','produktion','produktion','band','band'])[1 + floor(random() * 12)::int];
      typ := case when random() < (case dept when 'band' then 0.4 when 'livemusik' then 0.6 else 0.72 end) then 'offer' else 'request' end;
      sub := case dept
        when 'undervisning' then subs_u[1 + floor(random() * array_length(subs_u, 1))::int]
        when 'livemusik' then subs_l[1 + floor(random() * array_length(subs_l, 1))::int]
        when 'produktion' then subs_p[1 + floor(random() * array_length(subs_p, 1))::int]
        else subs_b[1 + floor(random() * array_length(subs_b, 1))::int] end;
      unit := case dept when 'undervisning' then 'lesson' when 'livemusik' then (case when random() < 0.8 then 'show' else 'hour' end)
                        when 'produktion' then (array['song','song','beat','hour','fixed'])[1 + floor(random() * 5)::int]
                        else (case when random() < 0.6 then 'none' else 'rehearsal' end) end;
      pr := case unit
        when 'lesson' then 250 + floor(random() * 8) * 50
        when 'show' then 3000 + floor(random() * 30) * 500
        when 'hour' then 300 + floor(random() * 10) * 50
        when 'song' then 500 + floor(random() * 20) * 100
        when 'beat' then 500 + floor(random() * 15) * 100
        when 'fixed' then 1000 + floor(random() * 20) * 250
        when 'rehearsal' then floor(random() * 6) * 250
        else null end;
      if random() < 0.15 and unit <> 'none' then pr := null; end if; -- efter aftale
      created := u.created_at + (now() - u.created_at) * random() * 0.6;
      st := case when random() < 0.68 then 'active' when random() < 0.5 then 'paused' when typ = 'request' then 'filled' else 'closed' end;
      insert into analytics.demo_listings values (
        'dl' || lpad(n::text, 5, '0'), u.profile_key, typ, dept, sub, u.region, pr, unit,
        case when dept = 'undervisning' then (array[45,60,60,60,90])[1 + floor(random() * 5)::int] end,
        dept in ('undervisning','produktion') and random() < 0.4,
        dept = 'livemusik' and random() < 0.6,
        st, created
      );
    end loop;
  end loop;

  -- Samtaler, aftaler og anmeldelser
  n := 0;
  for l in select * from analytics.demo_listings loop
    for k in 1..(floor(power(random(), 1.6) * 7))::int loop
      n := n + 1;
      insert into analytics.demo_conversations values (
        'dc' || lpad(n::text, 6, '0'), l.listing_key, l.department,
        l.created_at + (now() - l.created_at) * random() * 0.8,
        case when random() < 0.82 then round((exp(random() * 7.2))::numeric, 1) end, -- fra få minutter til ~1 døgn
        2 + floor(power(random(), 2) * 28)::int,
        case when l.type = 'request' and random() < 0.7 then 1 else 0 end
      );
    end loop;
  end loop;

  n := 0;
  for c in select dc.*, dl.type, dl.price, dl.profile_key as owner_key, dl.department as dept
           from analytics.demo_conversations dc join analytics.demo_listings dl on dl.listing_key = dc.listing_key
           where dc.first_reply_minutes is not null loop
    if random() < 0.38 then
      n := n + 1;
      lessons := case when c.dept = 'undervisning' then (array[1,1,4,4,6,8,10])[1 + floor(random() * 7)::int] else 1 end;
      st := (array['completed','completed','completed','completed','completed','accepted','accepted','proposed','cancelled','declined'])[1 + floor(random() * 10)::int];
      created := c.started_at + interval '1 hour' * (1 + random() * 72);
      insert into analytics.demo_agreements values (
        'da' || lpad(n::text, 6, '0'), c.conversation_key, c.listing_key, c.dept,
        case when c.type = 'offer' then 'd' || lpad((1 + floor(random() * n_users))::text, 5, '0') else c.owner_key end,
        case when c.type = 'offer' then c.owner_key else 'd' || lpad((1 + floor(random() * n_users))::text, 5, '0') end,
        coalesce(c.price, 400 + floor(random() * 20) * 100) * lessons, lessons, st, created,
        case when st = 'completed' then created + interval '1 day' * (1 + random() * (7 * lessons + 10)) end
      );
    end if;
  end loop;

  n := 0;
  for a in select * from analytics.demo_agreements where status = 'completed' and completed_at < now() loop
    if random() < 0.72 then
      n := n + 1;
      v_rating := case when random() < 0.56 then 5 when random() < 0.7 then 4 when random() < 0.65 then 3 when random() < 0.5 then 2 else 1 end;
      insert into analytics.demo_reviews values ('dr' || lpad(n::text, 6, '0'), a.agreement_key, a.seller_key, v_rating,
                                                 a.completed_at + interval '1 hour' * random() * 96);
    end if;
  end loop;

  update analytics.demo_profiles p set rating_avg = s.avg, rating_count = s.cnt
  from (select to_profile_key, round(avg(rating), 2) as avg, count(*)::int as cnt from analytics.demo_reviews group by 1) s
  where s.to_profile_key = p.profile_key;

  -- Hændelser: oprettelser, opslag, visninger, klik og søgninger
  insert into analytics.demo_events (event, department, query, result_count, created_at)
  select 'signup', null::text, null::text, null::int, created_at from analytics.demo_profiles;
  insert into analytics.demo_events (event, department, query, result_count, created_at)
  select 'listing_created', department, null::text, null::int, created_at from analytics.demo_listings;
  insert into analytics.demo_events (event, department, query, result_count, created_at)
  select 'listing_view', x.department, null::text, null::int, x.created_at + (now() - x.created_at) * random()
  from analytics.demo_listings x cross join lateral generate_series(1, 4 + floor(power(random(), 2) * 120)::int);
  insert into analytics.demo_events (event, department, query, result_count, created_at)
  select 'contact_click', department, null::text, null::int, started_at - interval '1 minute' * random() * 5 from analytics.demo_conversations
  union all
  select 'contact_click', department, null::text, null::int, started_at - interval '1 hour' * random() * 48 from analytics.demo_conversations where random() < 0.3;
  insert into analytics.demo_events (event, department, query, result_count, created_at)
  select 'search',
         (array['undervisning','livemusik','produktion','band'])[1 + floor(random() * 4)::int],
         q,
         case when q = any(zero_hits) then 0 else 1 + floor(random() * 25)::int end,
         t0 + (interval '180 days') * sqrt(random())
  from (select searches[1 + floor(power(random(), 1.5) * array_length(searches, 1))::int] as q
        from generate_series(1, n_users * 12)) s;

  return format('Demodata lavet: %s brugere, %s opslag, %s samtaler, %s aftaler, %s anmeldelser, %s hændelser',
    (select count(*) from analytics.demo_profiles), (select count(*) from analytics.demo_listings),
    (select count(*) from analytics.demo_conversations), (select count(*) from analytics.demo_agreements),
    (select count(*) from analytics.demo_reviews), (select count(*) from analytics.demo_events));
end;
$$;

revoke execute on function analytics.generate_demo(integer) from public;

-- ---------- 4) Rollen til Power BI ----------
-- Adgangskoden skal skiftes, før rollen bruges:
--   alter role powerbi_reader with password 'EN-LANG-TILFÆLDIG-ADGANGSKODE';
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'powerbi_reader') then
    create role powerbi_reader login password null;
  end if;
end $$;

grant usage on schema analytics to powerbi_reader;
grant select on all tables in schema analytics to powerbi_reader;
alter default privileges in schema analytics grant select on tables to powerbi_reader;
-- Views i analytics ejes af postgres og kan derfor læse de underliggende tabeller.
-- powerbi_reader har ingen adgang til public, analytics_private eller auth.
