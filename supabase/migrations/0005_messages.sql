-- Samtaler, beskeder og tilbud (etape 4)

-- ---------- Samtaler ----------
-- Altid to deltagere. participant_a < participant_b, så samme par kun får én samtale pr. opslag.
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references public.listings (id) on delete set null,
  participant_a uuid not null references public.profiles (id) on delete cascade,
  participant_b uuid not null references public.profiles (id) on delete cascade,
  last_message_at timestamptz,
  last_message_preview text,
  last_sender_id uuid,
  a_read_at timestamptz,
  b_read_at timestamptz,
  created_at timestamptz not null default now(),
  check (participant_a < participant_b)
);

-- Én samtale pr. par pr. opslag (og én "direkte" samtale pr. par uden opslag)
create unique index if not exists conversations_pair_listing_key
  on public.conversations (participant_a, participant_b, coalesce(listing_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index if not exists conversations_a_idx on public.conversations (participant_a, last_message_at desc);
create index if not exists conversations_b_idx on public.conversations (participant_b, last_message_at desc);

alter table public.conversations enable row level security;

drop policy if exists "Deltagere kan se samtalen" on public.conversations;
create policy "Deltagere kan se samtalen" on public.conversations
  for select to authenticated
  using (auth.uid() in (participant_a, participant_b));

-- Samtaler oprettes og opdateres kun via funktionerne herunder
revoke insert, update, delete on public.conversations from authenticated, anon;

-- ---------- Beskeder ----------
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null default 'text' check (kind in ('text', 'offer', 'system')),
  body text not null default '' check (char_length(body) <= 4000),
  -- Kun på tilbud: prisen i hele kroner
  offer_price integer check (offer_price is null or offer_price between 0 and 1000000),
  created_at timestamptz not null default now(),
  check (kind <> 'text' or char_length(btrim(body)) > 0),
  check (kind <> 'offer' or offer_price is not null)
);

create index if not exists messages_conversation_idx on public.messages (conversation_id, created_at);

alter table public.messages enable row level security;

drop policy if exists "Deltagere kan læse beskeder" on public.messages;
create policy "Deltagere kan læse beskeder" on public.messages
  for select to authenticated
  using (exists (
    select 1 from public.conversations c
    where c.id = conversation_id and auth.uid() in (c.participant_a, c.participant_b)
  ));

drop policy if exists "Deltagere kan skrive" on public.messages;
create policy "Deltagere kan skrive" on public.messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and kind in ('text', 'offer')
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id and auth.uid() in (c.participant_a, c.participant_b)
    )
  );

revoke update, delete on public.messages from authenticated, anon;

-- Ny besked: opdatér samtalens seneste besked og markér den læst for afsenderen
create or replace function public.on_message_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.conversations c set
    last_message_at = new.created_at,
    last_message_preview = case
      when new.kind = 'offer' then 'Tilbud: ' || to_char(new.offer_price, 'FM999G999G999') || ' kr.'
      else left(new.body, 140)
    end,
    last_sender_id = new.sender_id,
    a_read_at = case when c.participant_a = new.sender_id then new.created_at else c.a_read_at end,
    b_read_at = case when c.participant_b = new.sender_id then new.created_at else c.b_read_at end
  where c.id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists messages_after_insert on public.messages;
create trigger messages_after_insert
  after insert on public.messages
  for each row execute function public.on_message_insert();

-- ---------- Funktioner ----------

-- Find eller opret samtalen mellem mig og en anden, evt. om et opslag
create or replace function public.start_conversation(other uuid, listing uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  a uuid;
  b uuid;
  conv uuid;
begin
  if me is null then raise exception 'Ikke logget ind'; end if;
  if other is null or other = me then raise exception 'Du kan ikke skrive til dig selv'; end if;
  if not exists (select 1 from public.profiles where id = other and hidden = false) then
    raise exception 'Profilen findes ikke';
  end if;
  if listing is not null and not exists (
    select 1 from public.listings l where l.id = listing and l.profile_id in (me, other)
  ) then
    raise exception 'Opslaget hører ikke til samtalen';
  end if;

  a := least(me, other);
  b := greatest(me, other);

  select id into conv from public.conversations
  where participant_a = a and participant_b = b
    and coalesce(listing_id, '00000000-0000-0000-0000-000000000000'::uuid)
      = coalesce(listing, '00000000-0000-0000-0000-000000000000'::uuid);

  if conv is null then
    insert into public.conversations (listing_id, participant_a, participant_b)
    values (listing, a, b)
    on conflict do nothing
    returning id into conv;
    -- Hvis en anden nåede at oprette den samtidig
    if conv is null then
      select id into conv from public.conversations
      where participant_a = a and participant_b = b
        and coalesce(listing_id, '00000000-0000-0000-0000-000000000000'::uuid)
          = coalesce(listing, '00000000-0000-0000-0000-000000000000'::uuid);
    end if;
  end if;

  return conv;
end;
$$;

-- Markér en samtale som læst
create or replace function public.mark_conversation_read(conv uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.conversations set
    a_read_at = case when participant_a = auth.uid() then now() else a_read_at end,
    b_read_at = case when participant_b = auth.uid() then now() else b_read_at end
  where id = conv and auth.uid() in (participant_a, participant_b);
$$;

revoke execute on function public.start_conversation(uuid, uuid) from anon;
revoke execute on function public.mark_conversation_read(uuid) from anon;

-- ---------- Visning: mine samtaler med den anden part og opslaget ----------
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
  other.name as other_name,
  other.username as other_username,
  other.avatar_url as other_avatar_url,
  l.title as listing_title,
  l.type as listing_type,
  l.profile_id as listing_owner_id,
  (
    c.last_message_at is not null
    and c.last_sender_id <> auth.uid()
    and c.last_message_at > coalesce(case when c.participant_a = auth.uid() then c.a_read_at else c.b_read_at end, '-infinity'::timestamptz)
  ) as unread
from public.conversations c
join public.profiles other
  on other.id = case when c.participant_a = auth.uid() then c.participant_b else c.participant_a end
left join public.listings l on l.id = c.listing_id
where auth.uid() in (c.participant_a, c.participant_b);

grant select on public.my_conversations to authenticated;

-- Tilbud på mine søger-opslag (ejeren ser dem samlet på opslaget)
create or replace view public.listing_offers
with (security_invoker = true) as
select
  m.id,
  m.conversation_id,
  c.listing_id,
  m.sender_id,
  p.name as sender_name,
  p.username as sender_username,
  p.avatar_url as sender_avatar_url,
  p.rating_avg as sender_rating_avg,
  p.rating_count as sender_rating_count,
  m.offer_price,
  m.body,
  m.created_at
from public.messages m
join public.conversations c on c.id = m.conversation_id
join public.profiles p on p.id = m.sender_id
where m.kind = 'offer';

grant select on public.listing_offers to authenticated;

-- ---------- Realtime ----------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
  if not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'conversations'
  ) then
    alter publication supabase_realtime add table public.conversations;
  end if;
end $$;
