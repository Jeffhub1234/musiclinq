-- 0014: Rettelser efter første testrunde
-- Opslag: lektionslængde, prisbeskrivelse, udstyr/kørsel (livemusik), videolinks
-- Søgning, der tåler stavefejl. Flere lektioner i én aftale. Kun køberen anmelder.
-- Mail: link til at slå mails fra, kvittering ved annullering, påmindelse dagen før.

-- ---------- Opslag ----------
alter table public.listings add column if not exists lesson_minutes smallint
  check (lesson_minutes is null or lesson_minutes between 15 and 240);
alter table public.listings add column if not exists price_note text
  check (price_note is null or char_length(price_note) <= 300);
alter table public.listings add column if not exists own_gear boolean not null default false;
alter table public.listings add column if not exists gear_needs text
  check (gear_needs is null or char_length(gear_needs) <= 500);
alter table public.listings add column if not exists travel_km integer
  check (travel_km is null or travel_km between 0 and 1000);
alter table public.listings add column if not exists videos text[] not null default '{}'
  check (cardinality(videos) <= 3);

grant update (lesson_minutes, price_note, own_gear, gear_needs, travel_km, videos) on public.listings to authenticated;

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

-- ---------- Søgning, der tåler små stavefejl ----------
create extension if not exists pg_trgm with schema extensions;

-- Alle ord skal passe: enten som del af teksten eller næsten (trigram-lighed)
create or replace function public.search_listing_ids(q text)
returns setof uuid
language sql
stable
security invoker
set search_path = public, extensions
as $$
  with words as (
    select lower(w) as w from regexp_split_to_table(btrim(coalesce(q, '')), '\s+') w where char_length(w) >= 2
  )
  select l.id
  from public.listings l
  where not exists (
    select 1 from words
    where not (
      lower(l.title || ' ' || l.description || ' ' || l.subcategory || ' ' || array_to_string(l.genres, ' ')) like '%' || words.w || '%'
      or extensions.word_similarity(words.w, lower(l.title || ' ' || l.subcategory || ' ' || array_to_string(l.genres, ' '))) >= 0.5
    )
  );
$$;

grant execute on function public.search_listing_ids(text) to anon, authenticated;

-- ---------- Flere lektioner i én aftale ----------
alter table public.agreements add column if not exists lesson_count smallint not null default 1
  check (lesson_count between 1 and 52);

drop function if exists public.propose_agreement(uuid, text, text, text, integer, date, time, time);

-- Rollen udledes af opslaget, når der er et: ejeren af et tilbud udfører, ejeren af et søger-opslag køber
create function public.propose_agreement(
  conv uuid, my_role text, title text, description text default '', price integer default null,
  on_date date default null, from_time time default null, to_time time default null, lessons integer default 1
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  c public.conversations;
  l public.listings;
  other uuid;
  role text := my_role;
  a public.agreements;
begin
  select * into c from public.conversations where id = conv;
  if c.id is null or me not in (c.participant_a, c.participant_b) then raise exception 'Samtalen findes ikke'; end if;
  other := case when c.participant_a = me then c.participant_b else c.participant_a end;
  if other is null then raise exception 'Den anden part har slettet sin profil'; end if;

  if c.listing_id is not null then
    select * into l from public.listings where id = c.listing_id;
    if l.id is not null then
      role := case when (l.profile_id = me) = (l.type = 'offer') then 'seller' else 'buyer' end;
    end if;
  end if;
  if role not in ('seller', 'buyer') then raise exception 'Ugyldig rolle'; end if;

  if (from_time is not null or to_time is not null) and on_date is null then raise exception 'Vælg en dato, når du angiver et tidspunkt'; end if;
  if from_time is not null and to_time is not null and to_time <= from_time then raise exception 'Sluttidspunktet skal være efter starttidspunktet'; end if;
  if coalesce(lessons, 1) not between 1 and 52 then raise exception 'Antal lektioner skal være mellem 1 og 52'; end if;
  if coalesce(lessons, 1) > 1 and on_date is null then raise exception 'Vælg en dato for første lektion'; end if;

  insert into public.agreements (conversation_id, listing_id, buyer_id, seller_id, proposed_by, title, description, price, date, start_time, end_time, lesson_count)
  values (
    conv, c.listing_id,
    case when role = 'buyer' then me else other end,
    case when role = 'seller' then me else other end,
    me, btrim(title), coalesce(btrim(description), ''), price, on_date, from_time, to_time, coalesce(lessons, 1)
  )
  returning * into a;

  perform public.agreement_message(a, me, 'Aftale foreslået: ' || a.title);
  return a.id;
end;
$$;

revoke execute on function public.propose_agreement(uuid, text, text, text, integer, date, time, time, integer) from public, anon;
grant execute on function public.propose_agreement(uuid, text, text, text, integer, date, time, time, integer) to authenticated;

-- Skemaet viser hver lektion som sin egen dag (samme tid hver uge)
drop view if exists public.my_schedule;
create view public.my_schedule
with (security_invoker = true) as
select
  a.id,
  a.conversation_id,
  a.title,
  a.price,
  (a.date + (n.i * 7))::date as date,
  a.start_time,
  a.end_time,
  a.status,
  n.i + 1 as lesson_no,
  a.lesson_count,
  case when a.seller_id = auth.uid() then 'seller' else 'buyer' end as my_role,
  coalesce(p.name, 'Slettet bruger') as other_name,
  l.department
from public.agreements a
cross join lateral generate_series(0, a.lesson_count - 1) as n(i)
left join public.profiles p on p.id = case when a.seller_id = auth.uid() then a.buyer_id else a.seller_id end
left join public.listings l on l.id = a.listing_id
where auth.uid() in (a.buyer_id, a.seller_id)
  and a.date is not null
  and a.status in ('proposed', 'accepted', 'completed');

grant select on public.my_schedule to authenticated;

-- ---------- Anmeldelser: kun køberen anmelder den, der udførte arbejdet ----------
create or replace function public.review_is_visible(r public.reviews)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not r.hidden and exists (
    select 1 from public.agreements a where a.id = r.agreement_id and a.seller_id = r.to_profile_id
  );
$$;

create or replace function public.submit_review(agreement uuid, rating integer, body text default '')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  a public.agreements;
begin
  select * into a from public.agreements where id = agreement;
  if a.id is null or me not in (a.buyer_id, a.seller_id) then raise exception 'Aftalen findes ikke'; end if;
  if me <> a.buyer_id then raise exception 'Kun den, der har købt, kan anmelde'; end if;
  if a.status <> 'completed' then raise exception 'I kan først anmelde, når begge har markeret aftalen som udført'; end if;
  if a.completed_at < now() - interval '60 days' then raise exception 'Fristen for at anmelde er udløbet'; end if;

  insert into public.reviews (agreement_id, from_profile_id, to_profile_id, rating, body)
  values (agreement, me, a.seller_id, rating, coalesce(btrim(body), ''));

  perform public.refresh_rating(a.seller_id);
end;
$$;

revoke execute on function public.submit_review(uuid, integer, text) from public, anon;
grant execute on function public.submit_review(uuid, integer, text) to authenticated;

-- Genberegn alle bedømmelser efter den nye regel
select public.refresh_rating(id) from public.profiles;

-- ---------- Mails ----------
alter table public.profiles add column if not exists reminder_emails boolean not null default true;
grant update (reminder_emails) on public.profiles to authenticated;

create or replace function public.send_email(
  p_to uuid, p_conv uuid, p_kind text, p_subject text, p_heading text, p_body text, p_link text
)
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
  -- Påmindelser har deres egen indstilling
  if p_kind = 'reminder' then
    select p.reminder_emails into wants from public.profiles p where p.id = p_to;
  else
    select p.email_notifications into wants from public.profiles p where p.id = p_to;
  end if;
  if not coalesce(wants, false) then return; end if;

  -- Højst én mail pr. samtale pr. time om nye beskeder
  if p_kind = 'message' and exists (
    select 1 from public.email_log l
    where l.profile_id = p_to and l.conversation_id = p_conv and l.kind = 'message'
      and l.request_id is not null and l.created_at > now() - interval '1 hour'
  ) then
    return;
  end if;

  select u.email into recipient from auth.users u where u.id = p_to;
  select s.decrypted_secret into api_key from vault.decrypted_secrets s where s.name = 'resend_api_key' limit 1;
  select coalesce((select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'app_url' limit 1), 'https://app.musiclinq.me')
    into app_url;

  if api_key is null or recipient is null then
    insert into public.email_log (profile_id, conversation_id, kind, subject, skipped_reason)
    values (p_to, p_conv, p_kind, p_subject, case when api_key is null then 'ingen resend_api_key' else 'ingen e-mail' end);
    return;
  end if;

  html := '<div style="font-family:Arial,sans-serif;background:#efe9dd;padding:24px">'
    || '<div style="max-width:520px;margin:0 auto;background:#f7f3ea;border:2px solid #161513;padding:24px">'
    || '<p style="font-family:monospace;font-size:12px;letter-spacing:1px;color:#6b665d;margin:0 0 8px">MUSICLINQ</p>'
    || '<h1 style="font-size:24px;margin:0 0 12px;color:#161513">' || replace(replace(p_heading, '<', '&lt;'), '>', '&gt;') || '</h1>'
    || '<p style="font-size:16px;line-height:1.5;color:#161513;white-space:pre-line">' || replace(replace(p_body, '<', '&lt;'), '>', '&gt;') || '</p>'
    || '<p style="margin:24px 0 0"><a href="' || app_url || p_link || '" style="display:inline-block;background:#161513;color:#efe9dd;padding:12px 20px;text-decoration:none;font-weight:bold">Åbn Musiclinq</a></p>'
    || '</div>'
    || '<p style="max-width:520px;margin:12px auto 0;font-size:12px;color:#6b665d">Du får denne mail, fordi du har en profil på Musiclinq. '
    || '<a href="' || app_url || '/profil/indstillinger" style="color:#6b665d">Slå mails fra her</a>.</p>'
    || '</div>';

  select net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || api_key, 'Content-Type', 'application/json'),
    body := jsonb_build_object(
      'from', 'Musiclinq <besked@musiclinq.me>',
      'to', jsonb_build_array(recipient),
      'subject', p_subject,
      'html', html
    )
  ) into req;

  insert into public.email_log (profile_id, conversation_id, kind, subject, request_id)
  values (p_to, p_conv, p_kind, p_subject, req);
exception when others then
  insert into public.email_log (profile_id, conversation_id, kind, subject, skipped_reason)
  values (p_to, p_conv, p_kind, p_subject, 'fejl: ' || sqlerrm);
end;
$$;

revoke execute on function public.send_email(uuid, uuid, text, text, text, text, text) from public, anon, authenticated;

-- Annullering: den anden part får besked via beskeden; den, der annullerer, får en kvittering
create or replace function public.cancel_agreement(agreement uuid, reason text default '')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  a public.agreements;
  other_name text;
begin
  select * into a from public.agreements where id = agreement for update;
  if a.id is null or me not in (a.buyer_id, a.seller_id) then raise exception 'Aftalen findes ikke'; end if;
  if a.status = 'proposed' and a.proposed_by <> me then raise exception 'Afvis i stedet aftalen'; end if;
  if a.status not in ('proposed', 'accepted') then raise exception 'Aftalen kan ikke annulleres'; end if;

  update public.agreements set status = 'cancelled', cancelled_by = me, cancel_reason = nullif(btrim(reason), '')
  where id = agreement returning * into a;

  perform public.agreement_message(a, me,
    'Aftale annulleret: ' || a.title || coalesce(' – ' || a.cancel_reason, ''));

  select name into other_name from public.profiles
  where id = case when me = a.buyer_id then a.seller_id else a.buyer_id end;
  perform public.send_email(me, a.conversation_id, 'agreement',
    'Du har annulleret aftalen: ' || a.title,
    'Aftalen er annulleret',
    'Du har annulleret aftalen “' || a.title || '”' || coalesce(' med ' || other_name, '') || '. Vi har givet den anden part besked.',
    '/samtale/' || a.conversation_id);
end;
$$;

-- Tydelig emnelinje, når den anden part annullerer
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
  elsif new.kind = 'agreement' and new.body like 'Aftale annulleret:%' then
    perform public.send_email(recipient, c.id, 'agreement',
      sender_name || ' har annulleret jeres aftale',
      'Aftalen er annulleret',
      sender_name || E' har annulleret aftalen.\n\n' || new.body,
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

-- ---------- Påmindelse dagen før ----------
create table if not exists public.reminder_log (
  agreement_id uuid not null references public.agreements (id) on delete cascade,
  on_date date not null,
  profile_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (agreement_id, on_date, profile_id)
);
alter table public.reminder_log enable row level security;

create or replace function public.send_reminders()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  tomorrow date := ((now() at time zone 'Europe/Copenhagen')::date + 1);
  r record;
  sent integer := 0;
  who uuid;
  other_name text;
begin
  for r in
    select a.*, (a.date + n.i * 7)::date as occ
    from public.agreements a
    cross join lateral generate_series(0, a.lesson_count - 1) as n(i)
    where a.status = 'accepted' and a.date is not null and (a.date + n.i * 7)::date = tomorrow
  loop
    foreach who in array array[r.buyer_id, r.seller_id] loop
      if who is null then continue; end if;
      if exists (select 1 from public.reminder_log l where l.agreement_id = r.id and l.on_date = r.occ and l.profile_id = who) then
        continue;
      end if;
      select name into other_name from public.profiles where id = case when who = r.buyer_id then r.seller_id else r.buyer_id end;
      perform public.send_email(who, r.conversation_id, 'reminder',
        'I morgen: ' || r.title,
        'Påmindelse: ' || r.title || ' i morgen',
        'Du har en aftale' || coalesce(' med ' || other_name, '') || ' i morgen'
          || coalesce(' kl. ' || to_char(r.start_time, 'HH24:MI'), '')
          || coalesce('–' || to_char(r.end_time, 'HH24:MI'), '') || '.'
          || case when r.lesson_count > 1 then E'\nDet er lektion ' || ((r.occ - r.date) / 7 + 1) || ' af ' || r.lesson_count || '.' else '' end,
        '/samtale/' || r.conversation_id);
      insert into public.reminder_log (agreement_id, on_date, profile_id) values (r.id, r.occ, who);
      sent := sent + 1;
    end loop;
  end loop;
  return sent;
end;
$$;

revoke execute on function public.send_reminders() from public, anon, authenticated;

-- Hver dag kl. 16 dansk tid (15 UTC om vinteren)
do $$
begin
  perform cron.unschedule('send-reminders') where exists (select 1 from cron.job where jobname = 'send-reminders');
  perform cron.schedule('send-reminders', '0 15 * * *', 'select public.send_reminders()');
end $$;

-- Ny tekst, når en aftale er gennemført (kun køberen anmelder nu)
create or replace function public.mark_agreement_done(agreement uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  a public.agreements;
begin
  select * into a from public.agreements where id = agreement for update;
  if a.id is null or me not in (a.buyer_id, a.seller_id) then raise exception 'Aftalen findes ikke'; end if;
  if a.status <> 'accepted' then raise exception 'Aftalen er ikke aktiv'; end if;

  update public.agreements set
    buyer_done_at = case when me = buyer_id then coalesce(buyer_done_at, now()) else buyer_done_at end,
    seller_done_at = case when me = seller_id then coalesce(seller_done_at, now()) else seller_done_at end
  where id = agreement returning * into a;

  if a.buyer_done_at is not null and a.seller_done_at is not null then
    update public.agreements set status = 'completed', completed_at = now() where id = agreement returning * into a;
    perform public.agreement_message(a, me, 'Aftalen er gennemført – køberen kan nu skrive en anmeldelse.');
  else
    perform public.agreement_message(a, me, 'Markeret som udført: ' || a.title);
  end if;
end;
$$;

-- Gamle beskeder med den forkerte tekst
update public.messages set body = 'Aftalen er gennemført – køberen kan nu skrive en anmeldelse.'
where kind = 'agreement' and body = 'Aftalen er gennemført – nu kan I anmelde hinanden.';
