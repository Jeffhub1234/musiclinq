-- 0035: Mail til admins, når noget bliver anmeldt (fx en falsk anmeldelse)
-- Så falske anmeldelser og spam bliver opdaget med det samme – ikke først, når man kigger i /admin.

create or replace function public.notify_report()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  admin_id uuid;
  what text := case new.target_type
    when 'review' then 'en anmeldelse'
    when 'listing' then 'et opslag'
    when 'profile' then 'en profil'
    when 'message' then 'en besked'
    else 'noget' end;
  preview text := case new.target_type
    when 'review' then (select left(v.body, 300) || ' (' || v.rating || ' stjerner)' from public.reviews v where v.id = new.target_id)
    when 'listing' then (select l.title from public.listings l where l.id = new.target_id)
    when 'profile' then (select p.name from public.profiles p where p.id = new.target_id)
    when 'message' then (select left(m.body, 300) from public.messages m where m.id = new.target_id)
  end;
begin
  for admin_id in select id from public.profiles where is_admin loop
    perform public.send_email(admin_id, null, 'feedback',
      'Anmeldt: ' || what,
      'Nogen har anmeldt ' || what,
      'Grund: ' || coalesce(new.reason, '–')
        || coalesce(E'\n' || nullif(btrim(new.details), ''), '')
        || coalesce(E'\n\nIndhold: ' || preview, ''),
      '/admin');
  end loop;
  return new;
end;
$$;

revoke execute on function public.notify_report() from public, anon, authenticated;

drop trigger if exists reports_notify on public.reports;
create trigger reports_notify after insert on public.reports
  for each row execute function public.notify_report();
