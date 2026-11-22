  -- 0032: Et opslag kan have flere kategorier (fx både Klaver og Sang)
  -- subcategories er listen; subcategory holdes lig den første, så alt det gamle virker som før.

  alter table public.listings add column if not exists subcategories text[] not null default '{}'
    check (cardinality(subcategories) <= 5);

  update public.listings set subcategories = array[subcategory]
  where cardinality(subcategories) = 0 and subcategory is not null;

  grant insert (subcategories), update (subcategories) on public.listings to authenticated;

  -- Den første kategori er hovedkategorien
  create or replace function public.sync_subcategory()
  returns trigger
  language plpgsql
  as $$
  begin
    if cardinality(new.subcategories) > 0 then
      new.subcategory := new.subcategories[1];
    elsif new.subcategory is not null then
      new.subcategories := array[new.subcategory];
    end if;
    return new;
  end;
  $$;

  drop trigger if exists listings_sync_subcategory on public.listings;
  create trigger listings_sync_subcategory before insert or update on public.listings
    for each row execute function public.sync_subcategory();

  -- Viewet skal genskabes, for at den nye kolonne kommer med (l.* låses, når viewet oprettes)
  drop view if exists public.listings_feed;
  create view public.listings_feed
  with (security_invoker = true) as
  select
    l.*,
    p.name as owner_name,
    p.username as owner_username,
    p.avatar_url as owner_avatar_url,
    p.rating_avg as owner_rating_avg,
    p.rating_count as owner_rating_count
  from public.listings l
  join public.profiles p on p.id = l.profile_id
  where p.hidden = false;

  grant select on public.listings_feed to anon, authenticated;

  create index if not exists listings_subcategories_idx on public.listings using gin (subcategories);
