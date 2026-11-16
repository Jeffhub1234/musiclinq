-- Ret: send_email fejlede med 'column reference "kind" is ambiguous', fordi en parameter hed det samme
-- som en kolonne i email_log. Parametrene får nu et p_-præfiks.
-- Desuden: loggen bevares, når en bruger sletter sin profil.

drop function if exists public.send_email(uuid, uuid, text, text, text, text, text);

create function public.send_email(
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
  req bigint;
  html text;
begin
  select p.email_notifications into wants from public.profiles p where p.id = p_to;
  if not coalesce(wants, false) then return; end if;

  -- Højst én mail pr. samtale pr. time om nye beskeder
  if p_kind = 'message' and exists (
    select 1 from public.email_log l
    where l.profile_id = p_to and l.conversation_id = p_conv and l.kind = 'message'
      and l.request_id is not null and l.created_at > now() - interval '1 hour'
  ) then
    return;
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
    || '<p style="margin:24px 0 0"><a href="' || app_url || p_link || '" style="display:inline-block;background:#161513;color:#efe9dd;padding:12px 20px;text-decoration:none;font-weight:bold">Åbn Musiclinq</a></p>'
    || '</div>'
    || '<p style="max-width:520px;margin:12px auto 0;font-size:12px;color:#6b665d">Du får denne mail, fordi du har en profil på Musiclinq. Du kan slå mails fra under Mig → Indstillinger.</p>'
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
  -- En mail må aldrig få en besked til at fejle
  insert into public.email_log (profile_id, conversation_id, kind, subject, skipped_reason)
  values (p_to, p_conv, p_kind, p_subject, 'fejl: ' || sqlerrm);
end;
$$;

revoke execute on function public.send_email(uuid, uuid, text, text, text, text, text) from public, anon, authenticated;

-- Behold loggen, når en bruger eller samtale slettes
alter table public.email_log drop constraint if exists email_log_profile_id_fkey;
alter table public.email_log add constraint email_log_profile_id_fkey
  foreign key (profile_id) references public.profiles (id) on delete set null;
alter table public.email_log drop constraint if exists email_log_conversation_id_fkey;
alter table public.email_log add constraint email_log_conversation_id_fkey
  foreign key (conversation_id) references public.conversations (id) on delete set null;
