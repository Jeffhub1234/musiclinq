-- 0017: Ret fejl i generate_demo (variablen "rating" havde samme navn som en kolonne)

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

select analytics.generate_demo();
