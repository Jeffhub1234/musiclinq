-- Kontakt-mail og telefon (gemt i profiles.links) tæller ikke som links i tryghedsboksen.
-- Samme funktion som i 0036 – kun link_count er ændret.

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
    'link_count', (select count(*) from jsonb_each_text(pr.links) l where coalesce(l.value, '') <> '' and l.key not in ('email', 'phone')),
    'rating_avg', pr.rating_avg,
    'rating_count', pr.rating_count
  )
  from public.profiles pr
  where pr.id = p
    and (pr.hidden = false or pr.id = auth.uid() or public.is_admin());
$$;

grant execute on function public.profile_trust(uuid) to anon, authenticated;
