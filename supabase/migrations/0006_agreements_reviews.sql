-- Aftaler og anmeldelser (etape 5)

-- ---------- Ret: dansk tusindtalsseparator i samtalelistens forhåndsvisning ----------
create or replace function public.kr(amount integer)
returns text
language sql
immutable
as $$
  select replace(to_char(amount, 'FM999G999G999'), ',', '.') || ' kr.';
$$;

-- ---------- Aftaler ----------
create table if not exists public.agreements (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  listing_id uuid references public.listings (id) on delete set null,
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  seller_id uuid not null references public.profiles (id) on delete cascade,
  proposed_by uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  price integer check (price is null or price between 0 and 1000000),
  date date,
  status text not null default 'proposed'
    check (status in ('proposed', 'accepted', 'declined', 'cancelled', 'completed')),
  buyer_done_at timestamptz,
  seller_done_at timestamptz,
  completed_at timestamptz,
  cancelled_by uuid references public.profiles (id) on delete set null,
  cancel_reason text,
  -- Klar til betaling gennem platformen senere. Kun 'direct' bruges nu.
  payment_mode text not null default 'direct' check (payment_mode in ('direct', 'escrow')),
  stripe_payment_intent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (buyer_id <> seller_id)
);

create index if not exists agreements_conversation_idx on public.agreements (conversation_id, created_at);
create index if not exists agreements_buyer_idx on public.agreements (buyer_id, created_at desc);
create index if not exists agreements_seller_idx on public.agreements (seller_id, created_at desc);

drop trigger if exists agreements_set_updated_at on public.agreements;
create trigger agreements_set_updated_at
  before update on public.agreements
  for each row execute function public.set_updated_at();

alter table public.agreements enable row level security;

drop policy if exists "Parterne kan se aftalen" on public.agreements;
create policy "Parterne kan se aftalen" on public.agreements
  for select to authenticated using (auth.uid() in (buyer_id, seller_id));

-- Aftaler ændres kun via funktionerne herunder
revoke insert, update, delete on public.agreements from authenticated, anon;

-- ---------- Beskeder kan nu pege på en aftale ----------
alter table public.messages add column if not exists agreement_id uuid references public.agreements (id) on delete cascade;
alter table public.messages drop constraint if exists messages_kind_check;
alter table public.messages add constraint messages_kind_check check (kind in ('text', 'offer', 'system', 'agreement'));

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
      when new.kind = 'offer' then 'Tilbud: ' || public.kr(new.offer_price)
      else left(new.body, 140)
    end,
    last_sender_id = new.sender_id,
    a_read_at = case when c.participant_a = new.sender_id then new.created_at else c.a_read_at end,
    b_read_at = case when c.participant_b = new.sender_id then new.created_at else c.b_read_at end
  where c.id = new.conversation_id;
  return new;
end;
$$;

-- Ret allerede gemte forhåndsvisninger
update public.conversations c set last_message_preview = 'Tilbud: ' || public.kr(m.offer_price)
from public.messages m
where m.conversation_id = c.id and m.kind = 'offer' and m.created_at = c.last_message_at;

-- Hjælper: læg en besked om aftalen i samtalen
create or replace function public.agreement_message(a public.agreements, sender uuid, body text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.messages (conversation_id, sender_id, kind, body, agreement_id)
  values (a.conversation_id, sender, 'agreement', body, a.id);
$$;

-- ---------- Funktioner ----------

-- Foreslå en aftale. my_role: 'seller' (jeg udfører) eller 'buyer' (jeg køber).
create or replace function public.propose_agreement(
  conv uuid, my_role text, title text, description text default '', price integer default null, on_date date default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  c public.conversations;
  other uuid;
  a public.agreements;
begin
  select * into c from public.conversations where id = conv;
  if c.id is null or me not in (c.participant_a, c.participant_b) then raise exception 'Samtalen findes ikke'; end if;
  if my_role not in ('seller', 'buyer') then raise exception 'Ugyldig rolle'; end if;
  other := case when c.participant_a = me then c.participant_b else c.participant_a end;

  insert into public.agreements (conversation_id, listing_id, buyer_id, seller_id, proposed_by, title, description, price, date)
  values (
    conv, c.listing_id,
    case when my_role = 'buyer' then me else other end,
    case when my_role = 'seller' then me else other end,
    me, btrim(title), coalesce(btrim(description), ''), price, on_date
  )
  returning * into a;

  perform public.agreement_message(a, me, 'Aftale foreslået: ' || a.title);
  return a.id;
end;
$$;

-- Accepter eller afvis (kun den, der ikke foreslog den)
create or replace function public.respond_agreement(agreement uuid, accept boolean)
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
  if a.status <> 'proposed' then raise exception 'Aftalen er ikke længere åben'; end if;
  if a.proposed_by = me then raise exception 'Den anden part skal svare'; end if;

  update public.agreements set status = case when accept then 'accepted' else 'declined' end
  where id = agreement returning * into a;

  perform public.agreement_message(a, me, case when accept then 'Aftale accepteret: ' else 'Aftale afvist: ' end || a.title);
end;
$$;

-- Markér min del som udført. Når begge har, er aftalen gennemført.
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
    perform public.agreement_message(a, me, 'Aftalen er gennemført – nu kan I anmelde hinanden.');
  else
    perform public.agreement_message(a, me, 'Markeret som udført: ' || a.title);
  end if;
end;
$$;

-- Annullér. Den, der foreslog, kan trække forslaget tilbage; efter accept kan begge annullere,
-- indtil aftalen er gennemført.
create or replace function public.cancel_agreement(agreement uuid, reason text default '')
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
  if a.status = 'proposed' and a.proposed_by <> me then raise exception 'Afvis i stedet aftalen'; end if;
  if a.status not in ('proposed', 'accepted') then raise exception 'Aftalen kan ikke annulleres'; end if;

  update public.agreements set status = 'cancelled', cancelled_by = me, cancel_reason = nullif(btrim(reason), '')
  where id = agreement returning * into a;

  perform public.agreement_message(a, me,
    'Aftale annulleret: ' || a.title || coalesce(' – ' || a.cancel_reason, ''));
end;
$$;

revoke execute on function public.propose_agreement(uuid, text, text, text, integer, date) from anon;
revoke execute on function public.respond_agreement(uuid, boolean) from anon;
revoke execute on function public.mark_agreement_done(uuid) from anon;
revoke execute on function public.cancel_agreement(uuid, text) from anon;
revoke execute on function public.agreement_message(public.agreements, uuid, text) from anon, authenticated;

-- ---------- Anmeldelser ----------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  agreement_id uuid not null references public.agreements (id) on delete cascade,
  from_profile_id uuid not null references public.profiles (id) on delete cascade,
  to_profile_id uuid not null references public.profiles (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  body text not null default '' check (char_length(body) <= 2000),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  unique (agreement_id, from_profile_id)
);

create index if not exists reviews_to_idx on public.reviews (to_profile_id, created_at desc);

alter table public.reviews enable row level security;

-- Man kan selv se de anmeldelser, man har skrevet
drop policy if exists "Egne anmeldelser" on public.reviews;
create policy "Egne anmeldelser" on public.reviews
  for select to authenticated using (from_profile_id = auth.uid());

revoke insert, update, delete on public.reviews from authenticated, anon;

-- En anmeldelse er synlig, når begge har anmeldt, eller 14 dage efter aftalen blev gennemført
create or replace function public.review_is_visible(r public.reviews)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not r.hidden and (
    exists (select 1 from public.reviews o where o.agreement_id = r.agreement_id and o.from_profile_id = r.to_profile_id)
    or exists (select 1 from public.agreements a where a.id = r.agreement_id and a.completed_at < now() - interval '14 days')
  );
$$;

-- Offentlig visning (ejes af systemet, så den viser synlige anmeldelser for alle)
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
  r.created_at
from public.reviews r
join public.profiles p on p.id = r.from_profile_id
join public.agreements a on a.id = r.agreement_id
where public.review_is_visible(r);

grant select on public.public_reviews to anon, authenticated;

-- Opdatér gennemsnit på profilerne ud fra synlige anmeldelser
create or replace function public.refresh_rating(profile uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.profiles p set
    rating_avg = s.avg,
    rating_count = s.cnt
  from (
    select round(avg(rating)::numeric, 2) as avg, count(*)::int as cnt
    from public.public_reviews where to_profile_id = profile
  ) s
  where p.id = profile;
$$;

revoke execute on function public.refresh_rating(uuid) from anon, authenticated;

create or replace function public.submit_review(agreement uuid, rating integer, body text default '')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  a public.agreements;
  other uuid;
begin
  select * into a from public.agreements where id = agreement;
  if a.id is null or me not in (a.buyer_id, a.seller_id) then raise exception 'Aftalen findes ikke'; end if;
  if a.status <> 'completed' then raise exception 'I kan først anmelde, når begge har markeret aftalen som udført'; end if;
  if a.completed_at < now() - interval '60 days' then raise exception 'Fristen for at anmelde er udløbet'; end if;
  other := case when me = a.buyer_id then a.seller_id else a.buyer_id end;

  insert into public.reviews (agreement_id, from_profile_id, to_profile_id, rating, body)
  values (agreement, me, other, rating, coalesce(btrim(body), ''));

  perform public.refresh_rating(other);
  perform public.refresh_rating(me);
end;
$$;

revoke execute on function public.submit_review(uuid, integer, text) from anon;

-- Anmeldelser, der bliver synlige efter 14 dage, tæller med i gennemsnittet via et dagligt job
do $$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule('refresh-ratings') where exists (select 1 from cron.job where jobname = 'refresh-ratings');
  perform cron.schedule('refresh-ratings', '15 3 * * *', $job$
    select public.refresh_rating(id) from public.profiles
    where id in (select to_profile_id from public.reviews where created_at > now() - interval '30 days')
  $job$);
exception when others then
  raise notice 'pg_cron er ikke slået til – gennemsnit opdateres kun, når der kommer nye anmeldelser';
end $$;

-- ---------- Realtime for aftaler ----------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'agreements'
  ) then
    alter publication supabase_realtime add table public.agreements;
  end if;
end $$;
