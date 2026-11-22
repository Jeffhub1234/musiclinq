-- 0033: Egen prisenhed – fx "pr. EP", "pr. album" eller "pr. mix"

alter table public.listings drop constraint if exists listings_price_unit_check;
alter table public.listings add constraint listings_price_unit_check
  check (price_unit in ('lesson', 'show', 'hour', 'song', 'beat', 'fixed', 'rehearsal', 'none', 'custom'));

alter table public.listings add column if not exists price_unit_label text
  check (price_unit_label is null or char_length(price_unit_label) between 1 and 30);

grant insert (price_unit_label), update (price_unit_label) on public.listings to authenticated;

-- Viewet genskabes, så den nye kolonne kommer med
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
