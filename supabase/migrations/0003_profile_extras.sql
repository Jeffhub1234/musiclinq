-- Brugernavn, portefølje, kalender og fillager (etape 2)

-- ---------- Brugernavn ----------
alter table public.profiles add column if not exists username text;

alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles add constraint profiles_username_format
  check (username is null or username ~ '^[a-z0-9_]{3,30}$');

create unique index if not exists profiles_username_key on public.profiles (username);

grant update (username) on public.profiles to authenticated;

-- ---------- Portefølje ----------
create table if not exists public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('audio', 'image', 'link')),
  title text not null default '',
  url text not null,
  provider text check (provider is null or provider in ('spotify', 'soundcloud', 'youtube', 'other')),
  -- sat når filen ligger i vores egen bucket, så vi kan slette den igen
  storage_path text,
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists portfolio_items_profile_idx on public.portfolio_items (profile_id, sort);

alter table public.portfolio_items enable row level security;

drop policy if exists "Portefølje kan læses af alle" on public.portfolio_items;
create policy "Portefølje kan læses af alle" on public.portfolio_items
  for select to anon, authenticated using (true);

drop policy if exists "Egen portefølje: opret" on public.portfolio_items;
create policy "Egen portefølje: opret" on public.portfolio_items
  for insert to authenticated with check (profile_id = auth.uid());

drop policy if exists "Egen portefølje: ret" on public.portfolio_items;
create policy "Egen portefølje: ret" on public.portfolio_items
  for update to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());

drop policy if exists "Egen portefølje: slet" on public.portfolio_items;
create policy "Egen portefølje: slet" on public.portfolio_items
  for delete to authenticated using (profile_id = auth.uid());

-- Højst 5 uploadede lydklip pr. profil (links tæller ikke med)
create or replace function public.check_audio_limit()
returns trigger
language plpgsql
as $$
begin
  if new.kind = 'audio' and new.storage_path is not null then
    if (
      select count(*) from public.portfolio_items
      where profile_id = new.profile_id and kind = 'audio' and storage_path is not null
    ) >= 5 then
      raise exception 'Du kan højst have 5 uploadede lydklip';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists portfolio_audio_limit on public.portfolio_items;
create trigger portfolio_audio_limit
  before insert on public.portfolio_items
  for each row execute function public.check_audio_limit();

-- ---------- Kalender: kun optagede datoer gemmes ----------
create table if not exists public.availability_blocks (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  date date not null,
  primary key (profile_id, date)
);

alter table public.availability_blocks enable row level security;

drop policy if exists "Kalender kan læses af alle" on public.availability_blocks;
create policy "Kalender kan læses af alle" on public.availability_blocks
  for select to anon, authenticated using (true);

drop policy if exists "Egen kalender: opret" on public.availability_blocks;
create policy "Egen kalender: opret" on public.availability_blocks
  for insert to authenticated with check (profile_id = auth.uid());

drop policy if exists "Egen kalender: slet" on public.availability_blocks;
create policy "Egen kalender: slet" on public.availability_blocks
  for delete to authenticated using (profile_id = auth.uid());

-- ---------- Fillager ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('portfolio', 'portfolio', true, 10485760, array[
    'audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/m4a', 'audio/aac',
    'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/ogg', 'audio/flac', 'audio/x-flac',
    'image/jpeg', 'image/png', 'image/webp'
  ])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Alle kan læse; man kan kun skrive i en mappe med sit eget bruger-id
drop policy if exists "Offentlige filer kan læses" on storage.objects;
create policy "Offentlige filer kan læses" on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('avatars', 'portfolio'));

drop policy if exists "Upload i egen mappe" on storage.objects;
create policy "Upload i egen mappe" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('avatars', 'portfolio') and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Ret i egen mappe" on storage.objects;
create policy "Ret i egen mappe" on storage.objects
  for update to authenticated
  using (bucket_id in ('avatars', 'portfolio') and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Slet i egen mappe" on storage.objects;
create policy "Slet i egen mappe" on storage.objects
  for delete to authenticated
  using (bucket_id in ('avatars', 'portfolio') and (storage.foldername(name))[1] = auth.uid()::text);
