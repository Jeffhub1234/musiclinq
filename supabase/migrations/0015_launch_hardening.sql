-- 0015: Klar til lancering
-- 1) Private profilfelter (admin, mail-indstillinger) kan ikke længere læses af andre
-- 2) Grænser mod spam: beskeder, nye samtaler, rapporter og opslag
-- 3) Påmindelser sendes kl. 16 dansk tid hele året

-- ---------- 1) Private profilfelter ----------
-- Alle må læse de offentlige kolonner. is_admin, email_notifications, reminder_emails, onboarded og updated_at
-- kan kun læses af ejeren via my_profile().
revoke select on public.profiles from anon, authenticated;
grant select (id, username, name, avatar_url, headline, bio, postal_code, city, region, genres, links,
              rating_avg, rating_count, hidden, created_at)
  on public.profiles to anon, authenticated;

create or replace function public.my_profile()
returns setof public.profiles
language sql
stable
security definer
set search_path = public
as $$
  select * from public.profiles where id = auth.uid();
$$;

revoke execute on function public.my_profile() from public, anon;
grant execute on function public.my_profile() to authenticated;

-- ---------- 2) Grænser mod spam ----------
create or replace function public.limit_messages()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.sender_id is null or new.kind in ('system', 'agreement') then return new; end if;
  if (select count(*) from public.messages m where m.sender_id = new.sender_id and m.created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Du sender for mange beskeder lige nu. Vent et øjeblik.';
  end if;
  if (select count(*) from public.messages m where m.sender_id = new.sender_id and m.created_at > now() - interval '1 hour') >= 300 then
    raise exception 'Du har sendt mange beskeder den sidste time. Prøv igen senere.';
  end if;
  return new;
end;
$$;

drop trigger if exists messages_limit on public.messages;
create trigger messages_limit before insert on public.messages
  for each row execute function public.limit_messages();

create or replace function public.limit_conversations()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then return new; end if;
  if (select count(*) from public.conversations c
      where (c.participant_a = me or c.participant_b = me) and c.created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Du har startet mange samtaler den sidste time. Prøv igen senere.';
  end if;
  return new;
end;
$$;

drop trigger if exists conversations_limit on public.conversations;
create trigger conversations_limit before insert on public.conversations
  for each row execute function public.limit_conversations();

create or replace function public.limit_reports()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.reports r where r.reporter_id = new.reporter_id and r.created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Du har sendt mange rapporter den sidste time. Prøv igen senere.';
  end if;
  return new;
end;
$$;

drop trigger if exists reports_limit on public.reports;
create trigger reports_limit before insert on public.reports
  for each row execute function public.limit_reports();

create or replace function public.limit_listings()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.listings l where l.profile_id = new.profile_id and l.created_at > now() - interval '1 day') >= 20 then
    raise exception 'Du har oprettet mange opslag i dag. Prøv igen i morgen.';
  end if;
  return new;
end;
$$;

drop trigger if exists listings_limit on public.listings;
create trigger listings_limit before insert on public.listings
  for each row execute function public.limit_listings();

revoke execute on function public.limit_messages() from public, anon, authenticated;
revoke execute on function public.limit_conversations() from public, anon, authenticated;
revoke execute on function public.limit_reports() from public, anon, authenticated;
revoke execute on function public.limit_listings() from public, anon, authenticated;

-- ---------- 3) Påmindelser kl. 16 dansk tid hele året ----------
-- Jobbet kører hver time; funktionen sender kun, når klokken er 16 i Danmark.
do $$
begin
  perform cron.unschedule('send-reminders') where exists (select 1 from cron.job where jobname = 'send-reminders');
  perform cron.schedule('send-reminders', '0 * * * *', $job$
    select public.send_reminders() where extract(hour from now() at time zone 'Europe/Copenhagen') = 16
  $job$);
end $$;
