-- 0024: Færre mails og tydeligere anmeldelser
-- 1) Beskeder giver ikke længere en mail hver gang. Én samlet mail om dagen (kl. 17 dansk tid)
--    med ulæste beskeder. Tilbud og aftaler sendes stadig med det samme – de er vigtige og sjældne.
-- 2) Anmeldelser viser, hvilket opslag og hvilken aftale de stammer fra.

-- ---------- 1) Beskeder: ingen mail pr. besked ----------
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
  -- Almindelige beskeder samles i den daglige mail (send_message_digest)
  if new.kind not in ('offer', 'agreement') then return new; end if;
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
  elsif new.body like 'Aftale annulleret:%' then
    perform public.send_email(recipient, c.id, 'agreement',
      sender_name || ' har annulleret jeres aftale',
      'Aftalen er annulleret',
      sender_name || E' har annulleret aftalen.\n\n' || new.body,
      '/samtale/' || c.id);
  else
    perform public.send_email(recipient, c.id, 'agreement',
      sender_name || ': ' || new.body,
      new.body,
      sender_name || ' har opdateret en aftale med dig.',
      '/samtale/' || c.id);
  end if;
  return new;
end;
$$;

revoke execute on function public.notify_on_message() from public, anon, authenticated;

-- Én mail om dagen med ulæste beskeder – kun beskeder, der er kommet siden sidste samlede mail
create or replace function public.send_message_digest()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  n integer := 0;
  body text;
begin
  -- Kører hver time, men sender kun kl. 17 dansk tid
  if extract(hour from now() at time zone 'Europe/Copenhagen') <> 17 then return 0; end if;

  for r in
    with last_digest as (
      select profile_id, max(created_at) as at from public.email_log
      where kind = 'message_digest' and request_id is not null
      group by profile_id
    ),
    unread as (
      select
        case when c.participant_a = m.sender_id then c.participant_b else c.participant_a end as recipient,
        c.id as conversation_id,
        m.sender_id,
        m.created_at
      from public.messages m
      join public.conversations c on c.id = m.conversation_id
      where m.kind = 'text'
        and m.sender_id is not null
        and m.created_at > now() - interval '2 days'
        -- stadig ulæst hos modtageren
        and m.created_at > coalesce(case when c.participant_a = m.sender_id then c.b_read_at else c.a_read_at end, '-infinity'::timestamptz)
    )
    select u.recipient,
           count(*) as msgs,
           count(distinct u.conversation_id) as convs,
           string_agg(distinct coalesce(p.name, 'Nogen'), ', ') as senders,
           (array_agg(u.conversation_id order by u.created_at desc))[1] as latest_conv
    from unread u
    left join public.profiles p on p.id = u.sender_id
    left join last_digest d on d.profile_id = u.recipient
    where u.recipient is not null
      and u.created_at > coalesce(d.at, '-infinity'::timestamptz)
    group by u.recipient
  loop
    body := case when r.msgs = 1 then 'Du har 1 ulæst besked' else 'Du har ' || r.msgs || ' ulæste beskeder' end
      || ' fra ' || r.senders || E'.\n\nVi samler beskeder i én mail om dagen, så du ikke bliver forstyrret hele tiden.';
    perform public.send_email(r.recipient, case when r.convs = 1 then r.latest_conv else null end, 'message_digest',
      case when r.msgs = 1 then 'Ny besked fra ' || r.senders else r.msgs || ' nye beskeder på Musiclinq' end,
      case when r.msgs = 1 then 'Du har en ny besked' else 'Du har nye beskeder' end,
      body,
      case when r.convs = 1 then '/samtale/' || r.latest_conv else '/beskeder' end);
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke execute on function public.send_message_digest() from public, anon, authenticated;

do $$
begin
  perform cron.unschedule('message-digest') where exists (select 1 from cron.job where jobname = 'message-digest');
  perform cron.schedule('message-digest', '0 * * * *', 'select public.send_message_digest()');
end $$;

-- ---------- 2) Anmeldelser: hvilket opslag og hvilken aftale ----------
-- Nye kolonner tilføjes til sidst, så viewet kan erstattes uden at bryde noget
create or replace view public.public_reviews as
select
  r.id,
  r.agreement_id,
  r.to_profile_id,
  r.from_profile_id,
  p.name as from_name,
  p.username as from_username,
  p.avatar_url as from_avatar_url,
  r.rating,
  r.body,
  a.title as agreement_title,
  r.created_at,
  l.title as listing_title,
  l.department as department,
  a.date as agreement_date,
  a.lesson_count as lesson_count,
  case when l.status = 'active' and not l.hidden then l.id end as listing_id
from public.reviews r
join public.profiles p on p.id = r.from_profile_id
join public.agreements a on a.id = r.agreement_id
left join public.listings l on l.id = a.listing_id
where public.review_is_visible(r);

grant select on public.public_reviews to anon, authenticated;
