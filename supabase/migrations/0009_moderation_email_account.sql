-- Etape 6: indberetninger + admin, e-mail-notifikationer, slet profil

-- =====================================================================
-- Admin
-- =====================================================================
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Admins kan se skjulte profiler og opslag (så de kan vurdere og vise dem igen)
drop policy if exists "Profiler kan læses af alle" on public.profiles;
create policy "Profiler kan læses af alle" on public.profiles
  for select to anon, authenticated
  using (hidden = false or id = auth.uid() or public.is_admin());

drop policy if exists "Aktive opslag kan læses af alle" on public.listings;
create policy "Aktive opslag kan læses af alle" on public.listings
  for select to anon, authenticated
  using (
    profile_id = auth.uid()
    or public.is_admin()
    or (hidden = false and status = 'active' and (expires_at is null or expires_at > now()))
  );

-- =====================================================================
-- Indberetninger
-- =====================================================================
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles (id) on delete set null,
  target_type text not null check (target_type in ('listing', 'profile', 'review', 'message')),
  target_id uuid not null,
  reason text not null check (reason in ('spam', 'svindel', 'stoedende', 'falsk', 'andet')),
  details text not null default '' check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'resolved')),
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists reports_open_idx on public.reports (status, created_at desc);

alter table public.reports enable row level security;

drop policy if exists "Man kan indberette" on public.reports;
create policy "Man kan indberette" on public.reports
  for insert to authenticated
  with check (reporter_id = auth.uid() and status = 'open');

drop policy if exists "Admins ser indberetninger" on public.reports;
create policy "Admins ser indberetninger" on public.reports
  for select to authenticated using (public.is_admin());

revoke update, delete on public.reports from authenticated, anon;

-- Skjul/vis indhold (kun admins)
create or replace function public.admin_set_hidden(target_type text, target_id uuid, hide boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Kun for admins'; end if;
  if target_type = 'listing' then
    update public.listings set hidden = hide where id = target_id;
  elsif target_type = 'profile' then
    update public.profiles set hidden = hide where id = target_id;
  elsif target_type = 'review' then
    update public.reviews set hidden = hide where id = target_id;
    perform public.refresh_rating((select to_profile_id from public.reviews where id = target_id));
  else
    raise exception 'Kan ikke skjule den type';
  end if;
end;
$$;

create or replace function public.admin_resolve_report(report uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Kun for admins'; end if;
  update public.reports set status = 'resolved', resolved_by = auth.uid(), resolved_at = now() where id = report;
end;
$$;

revoke execute on function public.admin_set_hidden(text, uuid, boolean) from public, anon;
revoke execute on function public.admin_resolve_report(uuid) from public, anon;
grant execute on function public.admin_set_hidden(text, uuid, boolean) to authenticated;
grant execute on function public.admin_resolve_report(uuid) to authenticated;

-- Oversigt til admin-siden: indberetning + en kort beskrivelse af det indberettede
create or replace view public.admin_reports
with (security_invoker = true) as
select
  r.*,
  rp.name as reporter_name,
  case r.target_type
    when 'listing' then (select l.title from public.listings l where l.id = r.target_id)
    when 'profile' then (select p.name from public.profiles p where p.id = r.target_id)
    when 'review' then (select left(v.body, 120) from public.reviews v where v.id = r.target_id)
    when 'message' then (select left(m.body, 120) from public.messages m where m.id = r.target_id)
  end as target_label,
  case r.target_type
    when 'listing' then (select l.hidden from public.listings l where l.id = r.target_id)
    when 'profile' then (select p.hidden from public.profiles p where p.id = r.target_id)
    when 'review' then (select v.hidden from public.reviews v where v.id = r.target_id)
  end as target_hidden,
  case r.target_type
    when 'profile' then (select p.username from public.profiles p where p.id = r.target_id)
  end as target_username
from public.reports r
left join public.profiles rp on rp.id = r.reporter_id
where public.is_admin();

grant select on public.admin_reports to authenticated;

-- =====================================================================
-- Slet profil: samtaler og beskeder bevares hos den anden part som "Slettet bruger"
-- =====================================================================
alter table public.messages alter column sender_id drop not null;
alter table public.messages drop constraint if exists messages_sender_id_fkey;
alter table public.messages add constraint messages_sender_id_fkey
  foreign key (sender_id) references public.profiles (id) on delete set null;

alter table public.conversations alter column participant_a drop not null;
alter table public.conversations alter column participant_b drop not null;
alter table public.conversations drop constraint if exists conversations_participant_a_fkey;
alter table public.conversations drop constraint if exists conversations_participant_b_fkey;
alter table public.conversations add constraint conversations_participant_a_fkey
  foreign key (participant_a) references public.profiles (id) on delete set null;
alter table public.conversations add constraint conversations_participant_b_fkey
  foreign key (participant_b) references public.profiles (id) on delete set null;

-- Mine samtaler viser nu også samtaler med slettede brugere
create or replace view public.my_conversations
with (security_invoker = true) as
select
  c.id,
  c.listing_id,
  c.last_message_at,
  c.last_message_preview,
  c.last_sender_id,
  c.created_at,
  other.id as other_id,
  coalesce(other.name, 'Slettet bruger') as other_name,
  other.username as other_username,
  other.avatar_url as other_avatar_url,
  l.title as listing_title,
  l.type as listing_type,
  l.profile_id as listing_owner_id,
  (
    c.last_message_at is not null
    and c.last_sender_id is distinct from auth.uid()
    and c.last_message_at > coalesce(case when c.participant_a = auth.uid() then c.a_read_at else c.b_read_at end, '-infinity'::timestamptz)
  ) as unread
from public.conversations c
left join public.profiles other
  on other.id = case when c.participant_a = auth.uid() then c.participant_b else c.participant_a end
left join public.listings l on l.id = c.listing_id
where auth.uid() in (c.participant_a, c.participant_b);

grant select on public.my_conversations to authenticated;

-- Man kan ikke skrive til en slettet bruger
create or replace function public.conversation_open(conv uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select participant_a is not null and participant_b is not null from public.conversations where id = conv;
$$;

grant execute on function public.conversation_open(uuid) to authenticated;

drop policy if exists "Deltagere kan skrive" on public.messages;
create policy "Deltagere kan skrive" on public.messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and kind in ('text', 'offer')
    and public.conversation_open(conversation_id)
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id and auth.uid() in (c.participant_a, c.participant_b)
    )
  );

-- Selve sletningen. Filerne i Storage slettes af appen først (Storage tillader ikke sletning via SQL).
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  affected uuid[];
begin
  if me is null then raise exception 'Ikke logget ind'; end if;

  -- Dem, jeg har anmeldt eller er anmeldt af, skal have deres gennemsnit regnet om bagefter
  select array_agg(distinct x) into affected from (
    select to_profile_id as x from public.reviews where from_profile_id = me
    union select from_profile_id from public.reviews where to_profile_id = me
  ) s;

  delete from auth.users where id = me;  -- sletter profilen og alt, der hænger på den

  if affected is not null then
    perform public.refresh_rating(p) from unnest(affected) p;
  end if;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- =====================================================================
-- E-mail-notifikationer via Resend (pg_net). Slås til ved at lægge nøglen i Vault:
--   select vault.create_secret('re_...', 'resend_api_key');
-- =====================================================================
create extension if not exists pg_net;

alter table public.profiles add column if not exists email_notifications boolean not null default true;
grant update (email_notifications) on public.profiles to authenticated;

create table if not exists public.email_log (
  id bigint generated always as identity primary key,
  profile_id uuid references public.profiles (id) on delete cascade,
  conversation_id uuid references public.conversations (id) on delete cascade,
  kind text not null,
  subject text not null,
  request_id bigint,
  skipped_reason text,
  created_at timestamptz not null default now()
);

create index if not exists email_log_throttle_idx on public.email_log (profile_id, conversation_id, created_at desc);
alter table public.email_log enable row level security;  -- ingen policies: kun systemet læser den

create or replace function public.send_email(to_profile uuid, conv uuid, kind text, subject text, heading text, body text, link_path text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  api_key text;
  app_url text;
  recipient text;
  wants boolean;
  req bigint;
  html text;
begin
  select email_notifications into wants from public.profiles where id = to_profile;
  if not coalesce(wants, false) then return; end if;

  -- Højst én mail pr. samtale pr. time om nye beskeder
  if kind = 'message' and exists (
    select 1 from public.email_log
    where profile_id = to_profile and conversation_id = conv and kind = 'message' and created_at > now() - interval '1 hour'
  ) then
    return;
  end if;

  select email into recipient from auth.users where id = to_profile;
  select decrypted_secret into api_key from vault.decrypted_secrets where name = 'resend_api_key' limit 1;
  select coalesce((select decrypted_secret from vault.decrypted_secrets where name = 'app_url' limit 1), 'https://app.musiclinq.me') into app_url;

  if api_key is null or recipient is null then
    insert into public.email_log (profile_id, conversation_id, kind, subject, skipped_reason)
    values (to_profile, conv, kind, subject, case when api_key is null then 'ingen resend_api_key' else 'ingen e-mail' end);
    return;
  end if;

  html := '<div style="font-family:Arial,sans-serif;background:#efe9dd;padding:24px">'
    || '<div style="max-width:520px;margin:0 auto;background:#f7f3ea;border:2px solid #161513;padding:24px">'
    || '<p style="font-family:monospace;font-size:12px;letter-spacing:1px;color:#6b665d;margin:0 0 8px">MUSICLINQ</p>'
    || '<h1 style="font-size:24px;margin:0 0 12px;color:#161513">' || replace(replace(heading, '<', '&lt;'), '>', '&gt;') || '</h1>'
    || '<p style="font-size:16px;line-height:1.5;color:#161513;white-space:pre-line">' || replace(replace(body, '<', '&lt;'), '>', '&gt;') || '</p>'
    || '<p style="margin:24px 0 0"><a href="' || app_url || link_path || '" style="display:inline-block;background:#161513;color:#efe9dd;padding:12px 20px;text-decoration:none;font-weight:bold">Åbn Musiclinq</a></p>'
    || '</div>'
    || '<p style="max-width:520px;margin:12px auto 0;font-size:12px;color:#6b665d">Du får denne mail, fordi du har en profil på Musiclinq. Du kan slå mails fra under Mig → Indstillinger.</p>'
    || '</div>';

  select net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || api_key, 'Content-Type', 'application/json'),
    body := jsonb_build_object(
      'from', 'Musiclinq <besked@musiclinq.me>',
      'to', jsonb_build_array(recipient),
      'subject', subject,
      'html', html
    )
  ) into req;

  insert into public.email_log (profile_id, conversation_id, kind, subject, request_id)
  values (to_profile, conv, kind, subject, req);
exception when others then
  -- En mail må aldrig få en besked til at fejle
  insert into public.email_log (profile_id, conversation_id, kind, subject, skipped_reason)
  values (to_profile, conv, kind, subject, 'fejl: ' || sqlerrm);
end;
$$;

revoke execute on function public.send_email(uuid, uuid, text, text, text, text, text) from public, anon, authenticated;

-- Ny besked, tilbud eller aftale → mail til den anden part
create or replace function public.notify_on_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.conversations;
  recipient uuid;
  sender_name text;
  listing_title text;
begin
  if new.kind = 'system' or new.sender_id is null then return new; end if;
  select * into c from public.conversations where id = new.conversation_id;
  recipient := case when c.participant_a = new.sender_id then c.participant_b else c.participant_a end;
  if recipient is null then return new; end if;
  select name into sender_name from public.profiles where id = new.sender_id;
  select title into listing_title from public.listings where id = c.listing_id;

  if new.kind = 'offer' then
    perform public.send_email(recipient, c.id, 'offer',
      'Nyt tilbud fra ' || sender_name,
      sender_name || ' har sendt dig et tilbud',
      coalesce('På dit opslag “' || listing_title || '”: ', '') || public.kr(new.offer_price) || E'\n\n' || left(new.body, 400),
      '/samtale/' || c.id);
  elsif new.kind = 'agreement' then
    perform public.send_email(recipient, c.id, 'agreement',
      sender_name || ': ' || new.body,
      new.body,
      sender_name || ' har opdateret en aftale med dig.',
      '/samtale/' || c.id);
  else
    perform public.send_email(recipient, c.id, 'message',
      'Ny besked fra ' || sender_name,
      'Ny besked fra ' || sender_name,
      left(new.body, 400),
      '/samtale/' || c.id);
  end if;
  return new;
end;
$$;

revoke execute on function public.notify_on_message() from public, anon, authenticated;

drop trigger if exists messages_notify on public.messages;
create trigger messages_notify
  after insert on public.messages
  for each row execute function public.notify_on_message();

-- Interne funktioner fra denne fil
revoke execute on function public.conversation_open(uuid) from public, anon;
