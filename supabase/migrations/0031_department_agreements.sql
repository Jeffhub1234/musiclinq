-- 0031: Aftaler, der passer til hver afdeling
-- Livemusik: sted, ankomst, spilletid, hvad der er med, depositum, aflysning, ønsker, kontakt, påklædning
-- Produktion: leveringer (hver kan markeres leveret, med link), rettelsesrunder, betaling i to dele, kreditering
-- Band: prøveøvning, faste øvegange (bruger lektionerne), betalingsform
-- Alle: en fælles tjekliste, begge kan krydse af

-- Felterne gemmes samlet som json – de er forskellige fra afdeling til afdeling
alter table public.agreements add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public.agreements add column if not exists revisions_used integer not null default 0;

-- ---------- Leveringer (produktion) ----------
create table if not exists public.agreement_deliveries (
  id uuid primary key default gen_random_uuid(),
  agreement_id uuid not null references public.agreements (id) on delete cascade,
  no integer not null,
  label text not null check (char_length(label) between 1 and 80),
  due date,
  delivered_at timestamptz,
  link text check (link is null or char_length(link) <= 500),
  unique (agreement_id, no)
);
alter table public.agreement_deliveries enable row level security;
drop policy if exists "Parterne kan se leveringerne" on public.agreement_deliveries;
create policy "Parterne kan se leveringerne" on public.agreement_deliveries
  for select to authenticated
  using (exists (select 1 from public.agreements a where a.id = agreement_id and auth.uid() in (a.buyer_id, a.seller_id)));
grant select on public.agreement_deliveries to authenticated;
revoke insert, update, delete on public.agreement_deliveries from authenticated, anon;

-- ---------- Tjekliste (alle) ----------
create table if not exists public.agreement_checklist (
  id uuid primary key default gen_random_uuid(),
  agreement_id uuid not null references public.agreements (id) on delete cascade,
  no integer not null,
  label text not null check (char_length(label) between 1 and 80),
  done_at timestamptz,
  done_by uuid references public.profiles (id) on delete set null
);
alter table public.agreement_checklist enable row level security;
drop policy if exists "Parterne kan se tjeklisten" on public.agreement_checklist;
create policy "Parterne kan se tjeklisten" on public.agreement_checklist
  for select to authenticated
  using (exists (select 1 from public.agreements a where a.id = agreement_id and auth.uid() in (a.buyer_id, a.seller_id)));
grant select on public.agreement_checklist to authenticated;
revoke insert, update, delete on public.agreement_checklist from authenticated, anon;

-- ---------- Sæt felter, leveringer og tjekliste på en ny aftale ----------
-- Kaldes lige efter, at et forslag er lavet (af den, der lavede det) – eller af ejeren lige efter et accepteret tilbud
create or replace function public.set_agreement_extras(agreement uuid, extra jsonb, deliveries jsonb default '[]', checklist jsonb default '[]')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  a public.agreements;
  d jsonb;
  i integer := 0;
begin
  select * into a from public.agreements where id = agreement for update;
  if a.id is null or me not in (a.buyer_id, a.seller_id) then raise exception 'Aftalen findes ikke'; end if;
  if not ((a.status = 'proposed' and a.proposed_by = me) or a.created_at > now() - interval '5 minutes') then
    raise exception 'Aftalen kan ikke ændres her – foreslå en ændring i stedet';
  end if;
  if pg_column_size(extra) > 8000 then raise exception 'For meget tekst i aftalen'; end if;

  update public.agreements set extra = coalesce(set_agreement_extras.extra, '{}'::jsonb) where id = a.id;

  delete from public.agreement_deliveries where agreement_id = a.id;
  for d in select * from jsonb_array_elements(coalesce(deliveries, '[]')) loop
    i := i + 1;
    exit when i > 12;
    insert into public.agreement_deliveries (agreement_id, no, label, due)
    values (a.id, i, left(coalesce(nullif(btrim(d->>'label'), ''), 'Levering ' || i), 80), nullif(d->>'due', '')::date);
  end loop;

  i := 0;
  delete from public.agreement_checklist where agreement_id = a.id;
  for d in select * from jsonb_array_elements(coalesce(checklist, '[]')) loop
    i := i + 1;
    exit when i > 15;
    if nullif(btrim(d #>> '{}'), '') is not null then
      insert into public.agreement_checklist (agreement_id, no, label) values (a.id, i, left(btrim(d #>> '{}'), 80));
    end if;
  end loop;
end;
$$;
revoke execute on function public.set_agreement_extras(uuid, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.set_agreement_extras(uuid, jsonb, jsonb, jsonb) to authenticated;

-- ---------- Levering: den, der udfører, markerer leveret (med link) ----------
create or replace function public.mark_delivered(delivery uuid, link text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  d public.agreement_deliveries;
  a public.agreements;
begin
  select * into d from public.agreement_deliveries where id = delivery for update;
  select * into a from public.agreements where id = d.agreement_id;
  if a.id is null or me not in (a.buyer_id, a.seller_id) then raise exception 'Aftalen findes ikke'; end if;
  if me <> a.seller_id then raise exception 'Kun den, der laver arbejdet, kan markere en levering'; end if;
  if a.status <> 'accepted' then raise exception 'Aftalen er ikke aktiv'; end if;
  update public.agreement_deliveries set delivered_at = now(), link = nullif(btrim(mark_delivered.link), '') where id = d.id;
  perform public.agreement_message(a, me, 'Leveret: ' || d.label || coalesce(' – ' || nullif(btrim(mark_delivered.link), ''), ''));
end;
$$;
revoke execute on function public.mark_delivered(uuid, text) from public, anon;
grant execute on function public.mark_delivered(uuid, text) to authenticated;

-- ---------- Rettelse: køberen beder om en rettelse ----------
create or replace function public.request_revision(agreement uuid, note text default '')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  a public.agreements;
  included integer;
begin
  select * into a from public.agreements where id = agreement for update;
  if a.id is null or me not in (a.buyer_id, a.seller_id) then raise exception 'Aftalen findes ikke'; end if;
  if me <> a.buyer_id then raise exception 'Kun den, der har købt, kan bede om en rettelse'; end if;
  if a.status <> 'accepted' then raise exception 'Aftalen er ikke aktiv'; end if;
  included := nullif(a.extra->>'revisions', '')::int;
  if included is not null and included >= 0 and a.revisions_used >= included then
    raise exception 'Alle inkluderede rettelser er brugt – aftal en ny pris for flere';
  end if;
  update public.agreements set revisions_used = revisions_used + 1 where id = a.id returning * into a;
  perform public.agreement_message(a, me,
    'Rettelse ønsket (' || a.revisions_used || coalesce(' af ' || included, '') || ')' || coalesce(': ' || nullif(btrim(note), ''), ''));
end;
$$;
revoke execute on function public.request_revision(uuid, text) from public, anon;
grant execute on function public.request_revision(uuid, text) to authenticated;

-- ---------- Tjekliste: begge kan krydse af og tilføje ----------
create or replace function public.toggle_checklist(item uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  c public.agreement_checklist;
  a public.agreements;
begin
  select * into c from public.agreement_checklist where id = item for update;
  select * into a from public.agreements where id = c.agreement_id;
  if a.id is null or me not in (a.buyer_id, a.seller_id) then raise exception 'Aftalen findes ikke'; end if;
  update public.agreement_checklist set
    done_at = case when done_at is null then now() else null end,
    done_by = case when done_at is null then me else null end
  where id = c.id;
end;
$$;
revoke execute on function public.toggle_checklist(uuid) from public, anon;
grant execute on function public.toggle_checklist(uuid) to authenticated;

create or replace function public.add_checklist_item(agreement uuid, label text)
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
  if nullif(btrim(label), '') is null then raise exception 'Skriv et punkt'; end if;
  if (select count(*) from public.agreement_checklist where agreement_id = a.id) >= 20 then raise exception 'Tjeklisten er fuld'; end if;
  insert into public.agreement_checklist (agreement_id, no, label)
  values (a.id, coalesce((select max(no) from public.agreement_checklist where agreement_id = a.id), 0) + 1, left(btrim(label), 80));
end;
$$;
revoke execute on function public.add_checklist_item(uuid, text) from public, anon;
grant execute on function public.add_checklist_item(uuid, text) to authenticated;

-- ---------- Påmindelse dagen før: med sted, ankomst og kontakt ----------
create or replace function public.send_reminders()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  tomorrow date := public.today_dk() + 1;
  r record;
  sent integer := 0;
  who uuid;
  other_name text;
  practical text;
begin
  for r in
    select a.*, s.date as occ, s.start_time as occ_start, s.end_time as occ_end, s.lesson_no as occ_no
    from public.agreements a
    cross join lateral public.lesson_slots(a) s
    where a.status = 'accepted' and s.date = tomorrow
      and not (s.date = any(a.cancelled_dates))
  loop
    practical := concat_ws(E'\n',
      case when nullif(r.extra->>'venue', '') is not null then 'Sted: ' || (r.extra->>'venue') end,
      case when nullif(r.extra->>'arrival', '') is not null then 'Ankomst: kl. ' || (r.extra->>'arrival') end,
      case when nullif(r.extra->>'playtime', '') is not null then 'Spilletid: ' || (r.extra->>'playtime') end,
      case when nullif(r.extra->>'contact', '') is not null then 'Kontakt på dagen: ' || (r.extra->>'contact') end,
      case when nullif(r.extra->>'dress', '') is not null then 'Påklædning: ' || (r.extra->>'dress') end);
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
          || coalesce(' kl. ' || to_char(r.occ_start, 'HH24:MI'), '')
          || coalesce('–' || to_char(r.occ_end, 'HH24:MI'), '') || '.'
          || case when r.lesson_count > 1 then E'\nDet er nr. ' || r.occ_no || ' af ' || r.lesson_count || '.' else '' end
          || case when practical <> '' then E'\n\n' || practical else '' end,
        '/aftale/' || r.id);
      insert into public.reminder_log (agreement_id, on_date, profile_id) values (r.id, r.occ, who);
      sent := sent + 1;
    end loop;
  end loop;
  return sent;
end;
$$;
revoke execute on function public.send_reminders() from public, anon, authenticated;
