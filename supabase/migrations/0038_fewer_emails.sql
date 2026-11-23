-- 0038: Færre mails
-- Tilbud og aftaler sendte en mail for hver handling. Nu: højst én mail pr. samtale hver 30. minut,
-- samme slags mail uden samtale (fx fejlrapporter til admin) højst hvert 10. minut, og højst 10 mails pr. person i døgnet.
-- Bekræftelsesmails er undtaget. Ellers samme funktion som i 0036.

create or replace function public.send_email(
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
  verified boolean;
  req bigint;
  html text;
begin
  select p.email_verified_at is not null into verified from public.profiles p where p.id = p_to;
  if p_kind <> 'verify' then
    -- Ubekræftede adresser får ingen mails (beskytter mod spam til fremmede adresser og sparer Resend)
    if not coalesce(verified, false) then
      insert into public.email_log (profile_id, conversation_id, kind, subject, skipped_reason)
      values (p_to, p_conv, p_kind, p_subject, 'e-mail ikke bekræftet');
      return;
    end if;
    -- Påmindelser har deres egen indstilling
    if p_kind = 'reminder' then
      select p.reminder_emails into wants from public.profiles p where p.id = p_to;
    else
      select p.email_notifications into wants from public.profiles p where p.id = p_to;
    end if;
    if not coalesce(wants, false) then return; end if;
  end if;

  -- Højst én mail pr. samtale hver 30. minut (en aktiv samtale ses jo i appen), og samme slags
  -- mail uden samtale (fx til admin) højst hvert 10. minut. Højst 10 mails pr. person i døgnet.
  if p_kind <> 'verify' then
    if exists (
      select 1 from public.email_log l
      where l.profile_id = p_to and l.request_id is not null
        and ((p_conv is not null and l.conversation_id = p_conv and l.created_at > now() - interval '30 minutes')
          or (p_conv is null and l.kind = p_kind and l.created_at > now() - interval '10 minutes'))
    ) then
      insert into public.email_log (profile_id, conversation_id, kind, subject, skipped_reason)
      values (p_to, p_conv, p_kind, p_subject, 'samlet: der er sendt en mail for nylig');
      return;
    end if;
    if (select count(*) from public.email_log l
        where l.profile_id = p_to and l.request_id is not null and l.created_at > now() - interval '24 hours') >= 10 then
      insert into public.email_log (profile_id, conversation_id, kind, subject, skipped_reason)
      values (p_to, p_conv, p_kind, p_subject, 'grænse: 10 mails i døgnet');
      return;
    end if;
  end if;

  select u.email into recipient from auth.users u where u.id = p_to;
  select s.decrypted_secret into api_key from vault.decrypted_secrets s where s.name = 'resend_api_key' limit 1;
  select coalesce((select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'app_url' limit 1), 'https://musiclinq.me')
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
    || '<p style="margin:24px 0 0"><a href="' || app_url || p_link || '" style="display:inline-block;background:#161513;color:#efe9dd;padding:12px 20px;text-decoration:none;font-weight:bold">'
    || case when p_kind = 'verify' then 'Bekræft min e-mail' else 'Åbn Musiclinq' end || '</a></p>'
    || '</div>'
    || case when p_kind = 'verify'
         then '<p style="max-width:520px;margin:12px auto 0;font-size:12px;color:#6b665d">Har du ikke oprettet en profil på Musiclinq, kan du se bort fra denne mail.</p>'
         else '<p style="max-width:520px;margin:12px auto 0;font-size:12px;color:#6b665d">Du får denne mail, fordi du har en profil på Musiclinq. '
           || '<a href="' || app_url || '/profil/indstillinger" style="color:#6b665d">Slå mails fra her</a>.</p>' end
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
  insert into public.email_log (profile_id, conversation_id, kind, subject, skipped_reason)
  values (p_to, p_conv, p_kind, p_subject, 'fejl: ' || sqlerrm);
end;
$$;
