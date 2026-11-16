-- Profiler: én pr. bruger, ingen "side". id = auth.users.id.

create extension if not exists "pgcrypto";

-- Fælles trigger til updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  avatar_url text,
  headline text,
  bio text,
  postal_code text,
  city text,
  region text,
  genres text[] not null default '{}',
  links jsonb not null default '{}'::jsonb,
  rating_avg numeric(3, 2),
  rating_count integer not null default 0,
  is_admin boolean not null default false,
  hidden boolean not null default false,
  onboarded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_region_idx on public.profiles (region);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Opret profilen automatisk, når en bruger oprettes (navnet kommer fra signUp-metadata)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Adgang
alter table public.profiles enable row level security;

drop policy if exists "Profiler kan læses af alle" on public.profiles;
create policy "Profiler kan læses af alle" on public.profiles
  for select to anon, authenticated
  using (hidden = false or id = auth.uid());

drop policy if exists "Man kan rette sin egen profil" on public.profiles;
create policy "Man kan rette sin egen profil" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Brugere må kun rette deres egne "almindelige" felter – ikke admin-flag, bedømmelse eller skjult
revoke update on public.profiles from authenticated;
grant update (name, avatar_url, headline, bio, postal_code, city, region, genres, links, onboarded)
  on public.profiles to authenticated;
