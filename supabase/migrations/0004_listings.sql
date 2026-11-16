-- Opslag (tilbyder/søger) og favoritter (etape 3)

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('offer', 'request')),
  department text not null check (department in ('undervisning', 'livemusik', 'produktion', 'band')),
  subcategory text not null,
  title text not null check (char_length(title) between 3 and 90),
  description text not null default '' check (char_length(description) <= 4000),
  genres text[] not null default '{}',
  -- Hele kroner. Tilbyder: prisen. Søger: budget. null = "pris aftales" / intet budget.
  price integer check (price is null or price between 0 and 1000000),
  price_unit text not null default 'none'
    check (price_unit in ('lesson', 'show', 'hour', 'song', 'beat', 'fixed', 'rehearsal', 'none')),
  price_from boolean not null default false,
  event_date date,
  online boolean not null default false,
  postal_code text,
  city text,
  region text,
  status text not null default 'active' check (status in ('active', 'paused', 'closed', 'filled')),
  expires_at timestamptz,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists listings_browse_idx on public.listings (department, type, status, created_at desc);
create index if not exists listings_profile_idx on public.listings (profile_id, created_at desc);

drop trigger if exists listings_set_updated_at on public.listings;
create trigger listings_set_updated_at
  before update on public.listings
  for each row execute function public.set_updated_at();

-- Søger-opslag lukker af sig selv: dagen efter datoen, ellers 60 dage efter oprettelse
create or replace function public.set_listing_expiry()
returns trigger
language plpgsql
as $$
begin
  if new.type = 'request' then
    if new.event_date is not null then
      new.expires_at := (new.event_date + 1)::timestamptz;
    elsif tg_op = 'INSERT' or new.expires_at is null then
      new.expires_at := now() + interval '60 days';
    end if;
  else
    new.expires_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists listings_set_expiry on public.listings;
create trigger listings_set_expiry
  before insert or update of type, event_date on public.listings
  for each row execute function public.set_listing_expiry();

alter table public.listings enable row level security;

drop policy if exists "Aktive opslag kan læses af alle" on public.listings;
create policy "Aktive opslag kan læses af alle" on public.listings
  for select to anon, authenticated
  using (
    profile_id = auth.uid()
    or (hidden = false and status = 'active' and (expires_at is null or expires_at > now()))
  );

drop policy if exists "Egne opslag: opret" on public.listings;
create policy "Egne opslag: opret" on public.listings
  for insert to authenticated with check (profile_id = auth.uid());

drop policy if exists "Egne opslag: ret" on public.listings;
create policy "Egne opslag: ret" on public.listings
  for update to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());

drop policy if exists "Egne opslag: slet" on public.listings;
create policy "Egne opslag: slet" on public.listings
  for delete to authenticated using (profile_id = auth.uid());

-- Brugere må ikke selv skjule/vise (det er til moderation)
revoke update on public.listings from authenticated;
grant update (type, department, subcategory, title, description, genres, price, price_unit, price_from,
  event_date, online, postal_code, city, region, status, expires_at)
  on public.listings to authenticated;

-- Visning til browsing: opslag + ejerens navn, billede og bedømmelse (så man kan sortere på den)
create or replace view public.listings_feed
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

-- ---------- Favoritter ----------
create table if not exists public.favorites (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profile_id, listing_id)
);

alter table public.favorites enable row level security;

drop policy if exists "Egne favoritter: læs" on public.favorites;
create policy "Egne favoritter: læs" on public.favorites
  for select to authenticated using (profile_id = auth.uid());

drop policy if exists "Egne favoritter: opret" on public.favorites;
create policy "Egne favoritter: opret" on public.favorites
  for insert to authenticated with check (profile_id = auth.uid());

drop policy if exists "Egne favoritter: slet" on public.favorites;
create policy "Egne favoritter: slet" on public.favorites
  for delete to authenticated using (profile_id = auth.uid());
