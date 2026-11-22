-- 0027: Se om den anden har andre aftaler, før man sender et forslag
-- Giver KUN datoer – ikke tidspunkt, hvad aftalen er, eller hvem den er med.
-- Og kun for folk, man har en samtale med. Så ved man, at man lige skal spørge.

drop function if exists public.busy_times(uuid, date, date, uuid);

create function public.busy_times(other uuid, from_date date, to_date date, ignore uuid default null)
returns table (date date)
language sql
stable
security definer
set search_path = public
as $$
  select distinct s.date
  from public.agreements a
  cross join lateral public.lesson_slots(a) s
  where exists (
      select 1 from public.conversations c
      where (c.participant_a = auth.uid() and c.participant_b = other)
         or (c.participant_b = auth.uid() and c.participant_a = other)
    )
    and other in (a.buyer_id, a.seller_id)
    and a.status in ('proposed', 'accepted')
    and (ignore is null or a.id <> ignore)
    and s.date between from_date and least(to_date, from_date + 400)
    and not (s.date = any(a.cancelled_dates))
  order by s.date
$$;

revoke execute on function public.busy_times(uuid, date, date, uuid) from public, anon;
grant execute on function public.busy_times(uuid, date, date, uuid) to authenticated;
