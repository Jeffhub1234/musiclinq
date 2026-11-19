-- 0018: Fejlrapporter og forslag fra brugerne
-- Alle (også uden login) kan sende en rapport. Kun admins kan læse og behandle dem.
-- Admins får en mail, når der kommer en ny.

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  profile_id uuid references public.profiles (id) on delete set null default auth.uid(),
  kind text not null check (kind in ('fejl', 'mangel', 'ide', 'andet')),
  message text not null check (char_length(btrim(message)) between 5 and 2000),
  page text check (page is null or char_length(page) <= 200),
  platform text check (platform is null or char_length(platform) <= 40),
  contact_email text check (contact_email is null or (char_length(contact_email) <= 200 and contact_email like '%@%')),
  status text not null default 'open' check (status in ('open', 'resolved'))
);

create index if not exists feedback_created_idx on public.feedback (created_at desc);
alter table public.feedback enable row level security;

drop policy if exists "Alle kan sende feedback" on public.feedback;
create policy "Alle kan sende feedback" on public.feedback
  for insert to anon, authenticated
  with check (status = 'open' and (profile_id is null or profile_id = auth.uid()));

drop policy if exists "Admins kan læse feedback" on public.feedback;
create policy "Admins kan læse feedback" on public.feedback
  for select to authenticated using (public.is_admin());

drop policy if exists "Admins kan behandle feedback" on public.feedback;
create policy "Admins kan behandle feedback" on public.feedback
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

grant insert (kind, message, page, platform, contact_email) on public.feedback to anon, authenticated;
grant select on public.feedback to authenticated;
grant update (status) on public.feedback to authenticated;

-- Grænse mod spam: højst 5 rapporter i timen pr. bruger og 60 i timen i alt uden login
create or replace function public.limit_feedback()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.profile_id is not null then
    if (select count(*) from public.feedback f where f.profile_id = new.profile_id and f.created_at > now() - interval '1 hour') >= 5 then
      raise exception 'Du har sendt mange rapporter den sidste time. Prøv igen senere.';
    end if;
  elsif (select count(*) from public.feedback f where f.profile_id is null and f.created_at > now() - interval '1 hour') >= 60 then
    raise exception 'Der er sendt mange rapporter lige nu. Prøv igen senere.';
  end if;
  return new;
end;
$$;

drop trigger if exists feedback_limit on public.feedback;
create trigger feedback_limit before insert on public.feedback
  for each row execute function public.limit_feedback();

-- Mail til alle admins om en ny rapport
create or replace function public.notify_feedback()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  admin_id uuid;
  who text;
  label text := case new.kind when 'fejl' then 'Fejl' when 'mangel' then 'Mangel' when 'ide' then 'Idé' else 'Feedback' end;
begin
  select coalesce(p.name, 'Uden login') into who from public.profiles p where p.id = new.profile_id;
  for admin_id in select id from public.profiles where is_admin loop
    perform public.send_email(admin_id, null, 'feedback',
      label || ' fra ' || coalesce(who, 'en bruger uden login'),
      'Ny rapport: ' || label,
      left(new.message, 1500)
        || E'\n\nSide: ' || coalesce(new.page, 'ukendt') || ' · ' || coalesce(new.platform, '')
        || coalesce(E'\nKontakt: ' || new.contact_email, ''),
      '/admin');
  end loop;
  return new;
end;
$$;

drop trigger if exists feedback_notify on public.feedback;
create trigger feedback_notify after insert on public.feedback
  for each row execute function public.notify_feedback();

revoke execute on function public.limit_feedback() from public, anon, authenticated;
revoke execute on function public.notify_feedback() from public, anon, authenticated;
