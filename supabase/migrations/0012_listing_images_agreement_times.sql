-- Billeder på opslag + tidspunkt på aftaler (til ugeskemaet)

-- ---------- Billeder på opslag ----------
alter table public.listings add column if not exists images text[] not null default '{}';
alter table public.listings drop constraint if exists listings_images_max;
alter table public.listings add constraint listings_images_max check (coalesce(array_length(images, 1), 0) <= 5);

grant update (images) on public.listings to authenticated;

-- Viewet skal genskabes, så den nye kolonne kommer med (l.* låses ved oprettelse)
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

-- Bucket til opslagsbilleder (offentlig, max 8 MB pr. billede)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-media', 'listing-media', true, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Offentlige filer kan læses" on storage.objects;
create policy "Offentlige filer kan læses" on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('avatars', 'portfolio', 'listing-media'));

drop policy if exists "Upload i egen mappe" on storage.objects;
create policy "Upload i egen mappe" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('avatars', 'portfolio', 'listing-media') and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Ret i egen mappe" on storage.objects;
create policy "Ret i egen mappe" on storage.objects
  for update to authenticated
  using (bucket_id in ('avatars', 'portfolio', 'listing-media') and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Slet i egen mappe" on storage.objects;
create policy "Slet i egen mappe" on storage.objects
  for delete to authenticated
  using (bucket_id in ('avatars', 'portfolio', 'listing-media') and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- Tidspunkt på aftaler ----------
alter table public.agreements add column if not exists start_time time;
alter table public.agreements add column if not exists end_time time;
alter table public.agreements drop constraint if exists agreements_time_order;
alter table public.agreements add constraint agreements_time_order
  check (start_time is null or end_time is null or end_time > start_time);

-- Ny udgave af propose_agreement med tidspunkter (den gamle fjernes)
drop function if exists public.propose_agreement(uuid, text, text, text, integer, date);

create function public.propose_agreement(
  conv uuid, my_role text, title text, description text default '', price integer default null,
  on_date date default null, from_time time default null, to_time time default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  c public.conversations;
  other uuid;
  a public.agreements;
begin
  select * into c from public.conversations where id = conv;
  if c.id is null or me not in (c.participant_a, c.participant_b) then raise exception 'Samtalen findes ikke'; end if;
  if my_role not in ('seller', 'buyer') then raise exception 'Ugyldig rolle'; end if;
  other := case when c.participant_a = me then c.participant_b else c.participant_a end;
  if other is null then raise exception 'Den anden part har slettet sin profil'; end if;
  if (from_time is not null or to_time is not null) and on_date is null then raise exception 'Vælg en dato, når du angiver et tidspunkt'; end if;
  if from_time is not null and to_time is not null and to_time <= from_time then raise exception 'Sluttidspunktet skal være efter starttidspunktet'; end if;

  insert into public.agreements (conversation_id, listing_id, buyer_id, seller_id, proposed_by, title, description, price, date, start_time, end_time)
  values (
    conv, c.listing_id,
    case when my_role = 'buyer' then me else other end,
    case when my_role = 'seller' then me else other end,
    me, btrim(title), coalesce(btrim(description), ''), price, on_date, from_time, to_time
  )
  returning * into a;

  perform public.agreement_message(a, me, 'Aftale foreslået: ' || a.title);
  return a.id;
end;
$$;

revoke execute on function public.propose_agreement(uuid, text, text, text, integer, date, time, time) from public, anon;
grant execute on function public.propose_agreement(uuid, text, text, text, integer, date, time, time) to authenticated;

-- Mit skema: mine aftaler med dato (ikke afviste/annullerede) + navnet på den anden part
create or replace view public.my_schedule
with (security_invoker = true) as
select
  a.id,
  a.conversation_id,
  a.title,
  a.price,
  a.date,
  a.start_time,
  a.end_time,
  a.status,
  case when a.seller_id = auth.uid() then 'seller' else 'buyer' end as my_role,
  coalesce(p.name, 'Slettet bruger') as other_name,
  l.department
from public.agreements a
left join public.profiles p on p.id = case when a.seller_id = auth.uid() then a.buyer_id else a.seller_id end
left join public.listings l on l.id = a.listing_id
where auth.uid() in (a.buyer_id, a.seller_id)
  and a.date is not null
  and a.status in ('proposed', 'accepted', 'completed');

grant select on public.my_schedule to authenticated;
