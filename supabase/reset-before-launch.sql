-- Ryd op før lancering: slet ALLE brugere og alt indhold – undtagen admin-profilen.
-- Kør i Supabase → SQL Editor. DET KAN IKKE FORTRYDES.
--
-- Bliver tilbage: admin-profilen (navn, billede, beskrivelse, portefølje), nyheder, postnumre og demo-tallene til
-- dashboardet (analytics-skemaet).
-- Bliver slettet: alle andre brugere, ALLE opslag (også admins), samtaler, beskeder, aftaler, anmeldelser,
-- rapporter, fejlrapporter, favoritter, statistik-hændelser og mail-loggen.
--
-- Filerne (billeder og lydklip) skal slettes bagefter i Storage – se nederst.

-- 1) Tjek først, hvem der er admin (der skal være præcis én)
select id, name, username, is_admin from public.profiles where is_admin;

-- 2) Selve oprydningen
do $$
declare
  admin uuid;
  n integer;
begin
  select count(*) into n from public.profiles where is_admin;
  if n <> 1 then
    raise exception 'Der skal være præcis én admin – fandt %. Ret det først (update public.profiles set is_admin = ...).', n;
  end if;
  select id into admin from public.profiles where is_admin;

  delete from public.messages;
  delete from public.reviews;
  delete from public.agreements;          -- tager lektioner og leveringer med
  delete from public.conversations;
  delete from public.favorites;
  delete from public.listings;            -- alle opslag, også admins egne testopslag
  delete from public.reports;
  delete from public.feedback;
  delete from public.availability_blocks;
  delete from public.email_log;
  delete from public.reminder_log;
  delete from public.review_nudge_log;
  delete from public.expiry_warning_log;
  delete from public.email_verifications;
  delete from public.events;
  delete from public.portfolio_items where profile_id <> admin;

  -- Alle andre brugere (profilerne slettes med)
  delete from auth.users where id <> admin;

  -- Admins anmeldelser kom fra testaftaler – nulstil
  update public.profiles set rating_avg = null, rating_count = 0 where id = admin;

  raise notice 'Færdig. Tilbage: admin %', admin;
end $$;

-- 3) Kontrol – skal give 1 profil og 0 opslag
select (select count(*) from public.profiles) as profiler,
       (select count(*) from public.listings) as opslag,
       (select count(*) from public.conversations) as samtaler,
       (select count(*) from auth.users) as brugere;

-- 4) Filerne i Storage
-- Supabase tillader ikke, at filer slettes med SQL. Gør det i Dashboard → Storage:
--   - listing-media: slet ALLE mapper (opslagsbilleder)
--   - avatars og portfolio: slet alle mapper UNDTAGEN den, der hedder admins id (fra trin 1)
-- Hver bruger har sin egen mappe, opkaldt efter bruger-id'et.
