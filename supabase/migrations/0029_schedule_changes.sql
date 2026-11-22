-- 0029: Kalenderen kan se, om et forslag er en ændring af en eksisterende aftale
-- (så den gamle aftale og ændringsforslaget ikke ligner to forskellige aftaler)

create or replace view public.my_schedule
with (security_invoker = true) as
select
  a.id,
  a.conversation_id,
  a.title,
  a.price,
  s.date,
  s.start_time,
  s.end_time,
  a.status,
  s.lesson_no,
  a.lesson_count,
  case when a.seller_id = auth.uid() then 'seller' else 'buyer' end as my_role,
  coalesce(p.name, 'Slettet bruger') as other_name,
  l.department,
  a.replaces is not null as is_change
from public.agreements a
cross join lateral public.lesson_slots(a) s
left join public.profiles p on p.id = case when a.seller_id = auth.uid() then a.buyer_id else a.seller_id end
left join public.listings l on l.id = a.listing_id
where auth.uid() in (a.buyer_id, a.seller_id)
  and a.status in ('proposed', 'accepted', 'completed')
  and not (s.date = any(a.cancelled_dates));

grant select on public.my_schedule to authenticated;
