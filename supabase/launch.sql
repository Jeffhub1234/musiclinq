-- Kør på lanceringsdagen, EFTER 0015, i SQL Editor.

-- 1) Mails skal linke til den rigtige adresse
select vault.update_secret(
  (select id from vault.secrets where name = 'app_url'),
  'https://app.musiclinq.me'
);

-- 2) Skjul testbrugerne i stedet for at slette dem, så de automatiske tests (npm run test:db) stadig virker.
--    Skjulte profiler og deres opslag kan ikke ses af andre.
update public.profiles set hidden = true
where id in (select id from auth.users where email in ('test1@musiclinq.me', 'test2@musiclinq.me', 'delivered@resend.dev'));

-- Tjek: hvilke profiler er stadig synlige?
select p.name, p.username, u.email, p.hidden
from public.profiles p join auth.users u on u.id = p.id
order by p.created_at;
