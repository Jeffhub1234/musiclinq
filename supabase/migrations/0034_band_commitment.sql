-- 0034: Band – fast medlem eller til et enkelt job (vikar til én koncert, et bryllup, en indspilning)

alter table public.listings add column if not exists commitment text
  check (commitment is null or commitment in ('fast', 'job', 'begge'));

grant insert (commitment), update (commitment) on public.listings to authenticated;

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
