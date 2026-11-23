-- 0036: Nyheder + bekræft e-mail senere
-- 1) Nyheder fra Musiclinq: admins skriver dem, alle kan læse dem.
-- 2) Man kan bruge Musiclinq med det samme og bekræfte sin e-mail senere (så Resend ikke overbelastes ved lancering).
--    Supabase' egen bekræftelse slås fra (Authentication → Email → "Confirm email" = fra).
--    I stedet har vi vores egen: profiles.email_verified_at. Ubekræftede adresser får ingen mails –
--    undtagen selve bekræftelsesmailen. Så kan ingen oprette en profil med en andens mail og sende spam til den.

-- ---------- 1) Nyheder ----------
create table if not exists public.news (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '' check (char_length(body) <= 4000),
  published boolean not null default true,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.news enable row level security;

drop policy if exists "Alle kan læse nyheder" on public.news;
create policy "Alle kan læse nyheder" on public.news for select to anon, authenticated using (published or public.is_admin());
drop policy if exists "Admins skriver nyheder" on public.news;
create policy "Admins skriver nyheder" on public.news for insert to authenticated with check (public.is_admin());
drop policy if exists "Admins retter nyheder" on public.news;
create policy "Admins retter nyheder" on public.news for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins sletter nyheder" on public.news;
create policy "Admins sletter nyheder" on public.news for delete to authenticated using (public.is_admin());

grant select on public.news to anon, authenticated;
grant insert, update, delete on public.news to authenticated;

-- ---------- 2) Egen e-mailbekræftelse ----------
alter table public.profiles add column if not exists email_verified_at timestamptz;

-- Alle, der allerede har bekræftet hos Supabase, tæller som bekræftede
update public.profiles p set email_verified_at = u.email_confirmed_at
from auth.users u
where u.id = p.id and u.email_confirmed_at is not null and p.email_verified_at is null
  and u.created_at < now() - interval '1 minute';

create table if not exists public.email_verifications (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  token uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now()
);
alter table public.email_verifications enable row level security;
revoke all on public.email_verifications from anon, authenticated;

-- Send en bekræftelsesmail (højst én hvert 5. minut)
create or replace function public.request_email_verification()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  v public.email_verifications;
begin
  if me is null then raise exception 'Log ind først'; end if;
  if exists (select 1 from public.profiles where id = me and email_verified_at is not null) then
    raise exception 'Din e-mail er allerede bekræftet';
  end if;
  select * into v from public.email_verifications where profile_id = me;
  if v.profile_id is not null and v.created_at > now() - interval '5 minutes' then
    raise exception 'Vi har lige sendt en mail – tjek din indbakke (og spam). Du kan sende igen om lidt.';
  end if;

  insert into public.email_verifications (profile_id) values (me)
  on conflict (profile_id) do update set token = gen_random_uuid(), created_at = now()
  returning * into v;

  perform public.send_email(me, null, 'verify',
    'Bekræft din e-mail til Musiclinq',
    'Bekræft din e-mail',
    E'Tryk på knappen for at bekræfte, at det er din e-mail.\n\nSå får du mails om beskeder og aftaler – og et flueben på din profil, så andre kan se, at du er ægte.',
    '/bekraeft?token=' || v.token);
end;
$$;
revoke execute on function public.request_email_verification() from public, anon;
grant execute on function public.request_email_verification() to authenticated;

-- Linket i mailen: virker også, hvis man åbner det på en anden enhed uden at være logget ind
create or replace function public.verify_email(token uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.email_verifications;
begin
  select * into v from public.email_verifications e where e.token = verify_email.token;
  if v.profile_id is null or v.created_at < now() - interval '7 days' then return false; end if;
  update public.profiles set email_verified_at = coalesce(email_verified_at, now()) where id = v.profile_id;
  delete from public.email_verifications where profile_id = v.profile_id;
  return true;
end;
$$;
revoke execute on function public.verify_email(uuid) from public;
grant execute on function public.verify_email(uuid) to anon, authenticated;

-- Brugerne må ikke selv sætte feltet
revoke update (email_verified_at) on public.profiles from authenticated, anon;

-- ---------- Mails: kun til bekræftede adresser ----------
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
  verified boolean;
  req bigint;
  html text;
begin
  select p.email_verified_at is not null into verified from public.profiles p where p.id = p_to;
  if p_kind <> 'verify' then
    -- Ubekræftede adresser får ingen mails (beskytter mod spam til fremmede adresser og sparer Resend)
    if not coalesce(verified, false) then
      insert into public.email_log (profile_id, conversation_id, kind, subject, skipped_reason)
      values (p_to, p_conv, p_kind, p_subject, 'e-mail ikke bekræftet');
      return;
    end if;
    -- Påmindelser har deres egen indstilling
    if p_kind = 'reminder' then
      select p.reminder_emails into wants from public.profiles p where p.id = p_to;
    else
      select p.email_notifications into wants from public.profiles p where p.id = p_to;
    end if;
    if not coalesce(wants, false) then return; end if;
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
    || '<p style="margin:24px 0 0"><a href="' || app_url || p_link || '" style="display:inline-block;background:#161513;color:#efe9dd;padding:12px 20px;text-decoration:none;font-weight:bold">'
    || case when p_kind = 'verify' then 'Bekræft min e-mail' else 'Åbn Musiclinq' end || '</a></p>'
    || '</div>'
    || case when p_kind = 'verify'
         then '<p style="max-width:520px;margin:12px auto 0;font-size:12px;color:#6b665d">Har du ikke oprettet en profil på Musiclinq, kan du se bort fra denne mail.</p>'
         else '<p style="max-width:520px;margin:12px auto 0;font-size:12px;color:#6b665d">Du får denne mail, fordi du har en profil på Musiclinq. '
           || '<a href="' || app_url || '/profil/indstillinger" style="color:#6b665d">Slå mails fra her</a>.</p>' end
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

-- ---------- Tryghed: "E-mail bekræftet" bruger den nye bekræftelse ----------
create or replace function public.profile_trust(p uuid)
returns json
language sql
stable
security definer
set search_path = public
as $$
  with done as (
    select a.buyer_id,
           coalesce(l.department, 'andet') as department,
           case when a.status = 'completed'
                then greatest(a.lesson_count - coalesce(cardinality(a.cancelled_dates), 0), 1)
                else public.lessons_passed(a) end as lessons
    from public.agreements a
    left join public.listings l on l.id = a.listing_id
    where a.seller_id = p
      and a.buyer_id is not null
      and (a.status = 'completed'
           or (a.status = 'accepted' and a.lesson_count > 1 and public.lessons_passed(a) >= 1))
  ),
  per_buyer as (
    select department, buyer_id, count(*) as n from done group by department, buyer_id
  ),
  stats as (
    select d.department,
           count(distinct d.buyer_id)::int as people,
           count(*)::int as jobs,
           sum(d.lessons)::int as lessons,
           (select count(*)::int from per_buyer b where b.department = d.department and b.n > 1) as repeat
    from done d
    group by d.department
  )
  select json_build_object(
    'completed_jobs', (select count(distinct buyer_id) from done),
    'stats', coalesce((select json_agg(s order by s.jobs desc) from stats s), '[]'::json),
    'email_confirmed', pr.email_verified_at is not null,
    'member_since', pr.created_at,
    'portfolio_count', (select count(*) from public.portfolio_items i where i.profile_id = pr.id),
    'audio_count', (select count(*) from public.portfolio_items i where i.profile_id = pr.id and i.kind = 'audio'),
    'has_avatar', pr.avatar_url is not null,
    'has_bio', coalesce(char_length(pr.bio), 0) >= 20,
    'link_count', (select count(*) from jsonb_each_text(pr.links) l where coalesce(l.value, '') <> ''),
    'rating_avg', pr.rating_avg,
    'rating_count', pr.rating_count
  )
  from public.profiles pr
  where pr.id = p
    and (pr.hidden = false or pr.id = auth.uid() or public.is_admin());
$$;
