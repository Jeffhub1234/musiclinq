-- 0013: Tryghed – samler det, der gør en profil troværdig, i ét kald.
-- Bruges på profilen og på opslag. Afslører kun tal og ja/nej, aldrig selve aftalerne eller e-mailen.

create or replace function public.profile_trust(p uuid)
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'completed_jobs', (
      select count(*) from public.agreements a
      where a.status = 'completed' and (a.buyer_id = pr.id or a.seller_id = pr.id)
    ),
    'email_confirmed', (select u.email_confirmed_at is not null from auth.users u where u.id = pr.id),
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

revoke all on function public.profile_trust(uuid) from public;
grant execute on function public.profile_trust(uuid) to anon, authenticated;
