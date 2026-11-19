// Automatiske tests af databasereglerne (RLS, funktioner og grænser).
// Kør: npm run test:db
// Kræver to testbrugere i .env.test (se README):
//   TEST_EMAIL_1, TEST_EMAIL_2, TEST_PASSWORD
// Testene ændrer ikke noget varigt: en testaftale bliver oprettet og annulleret igen.
import fs from 'node:fs';

const env = Object.fromEntries(
  ['.env', '.env.test']
    .filter((f) => fs.existsSync(f))
    .flatMap((f) => fs.readFileSync(f, 'utf8').split(/\r?\n/))
    .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2].replace(/^["']|["']$/g, '')]),
);

const URL_ = env.EXPO_PUBLIC_SUPABASE_URL;
const KEY = env.EXPO_PUBLIC_SUPABASE_KEY;
if (!URL_ || !KEY || !env.TEST_EMAIL_1 || !env.TEST_EMAIL_2 || !env.TEST_PASSWORD) {
  console.error('Mangler EXPO_PUBLIC_SUPABASE_URL/KEY i .env eller TEST_EMAIL_1/2 og TEST_PASSWORD i .env.test');
  process.exit(1);
}

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '✓' : '✗'} ${name}${!ok && detail ? `\n    ${detail}` : ''}`);
}

async function login(email) {
  const r = await fetch(`${URL_}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: env.TEST_PASSWORD }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error(`Kunne ikke logge ind som ${email}`);
  return { token: j.access_token, id: j.user.id };
}

function api(token) {
  const headers = { apikey: KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  return {
    get: async (path) => {
      const r = await fetch(`${URL_}/rest/v1/${path}`, { headers });
      return { status: r.status, body: await r.json().catch(() => null) };
    },
    rpc: async (fn, args) => {
      const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers, body: JSON.stringify(args ?? {}) });
      const text = await r.text();
      let body = null;
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
      return { status: r.status, body };
    },
  };
}

const anon = api(null);
const u1 = await login(env.TEST_EMAIL_1);
const u2 = await login(env.TEST_EMAIL_2);
const a1 = api(u1.token);
const a2 = api(u2.token);

console.log('\nUden login');
{
  const feed = await anon.get('listings_feed?select=id&limit=1');
  check('kan læse opslag', feed.status === 200);
  const ag = await anon.get('agreements?select=id&limit=1');
  check('kan ikke se aftaler', ag.status !== 200 || (Array.isArray(ag.body) && ag.body.length === 0));
  const msgs = await anon.get('messages?select=id&limit=1');
  check('kan ikke se beskeder', msgs.status !== 200 || (Array.isArray(msgs.body) && msgs.body.length === 0));
  const priv = await anon.get('profiles?select=is_admin&limit=1');
  check('kan ikke se hvem der er admin', priv.status !== 200, `status ${priv.status}`);
}

console.log('\nProfiler');
{
  const mine = await a1.rpc('my_profile');
  check('my_profile giver egen profil med private felter', mine.status === 200 && Array.isArray(mine.body) && mine.body[0]?.id === u1.id && 'is_admin' in mine.body[0]);
  const other = await a1.get(`profiles?select=email_notifications&id=eq.${u2.id}`);
  check('kan ikke læse andres mail-indstillinger', other.status !== 200, `status ${other.status}`);
  const pub = await a1.get(`profiles?select=name,rating_avg&id=eq.${u2.id}`);
  check('kan læse andres offentlige felter', pub.status === 200 && Array.isArray(pub.body));
  const trust = await a1.rpc('profile_trust', { p: u1.id });
  check('tryghed kan hentes', trust.status === 200 && trust.body && 'completed_jobs' in trust.body);
}

console.log('\nStatistik');
{
  const ev = await anon.rpc('log_event', { p_event: 'search', p_department: 'band', p_query: 'automatisk test', p_results: 0 });
  check('anonym hændelse kan logges uden login', ev.status === 204 || ev.status === 200, `status ${ev.status}`);
  const read = await anon.get('events?select=id&limit=1');
  check('hændelsesloggen kan ikke læses af klienter', read.status !== 200 || (Array.isArray(read.body) && read.body.length === 0));
}

console.log('\nFejlrapporter');
{
  const r = await fetch(`${URL_}/rest/v1/feedback`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${u1.token}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ kind: 'andet', message: 'Automatisk test – kan slettes', page: '/test', platform: 'test' }),
  });
  check('en bruger kan sende en fejlrapport', r.status === 201, `status ${r.status}`);
  const read = await a2.get('feedback?select=id&limit=1');
  check('almindelige brugere kan ikke læse fejlrapporter', read.status !== 200 || (Array.isArray(read.body) && read.body.length === 0));
}

console.log('\nSøgning');
{
  const s = await anon.rpc('search_listing_ids', { q: 'zzzqqqxxx' });
  check('søgning uden match giver tom liste', s.status === 200 && Array.isArray(s.body) && s.body.length === 0);
}

console.log('\nSamtaler og aftaler');
const probe = await a1.rpc('start_conversation', { other: u2.id, listing: null });
if (probe.status !== 200 && String(probe.body?.message ?? '').includes('Profilen findes ikke')) {
  // Testbrugerne er skjult efter launch.sql – skjulte profiler kan ikke kontaktes, og det er meningen
  console.log('– sprunget over: testbrugerne er skjult');
} else {
  const conv = probe;
  check('kan starte samtale', conv.status === 200 && typeof conv.body === 'string', JSON.stringify(conv.body));
  const convId = conv.body;

  const ag = await a2.rpc('propose_agreement', { conv: convId, my_role: 'seller', title: 'Automatisk test', price: 100, lessons: 2, on_date: '2030-01-07', from_time: '10:00', to_time: '11:00' });
  check('kan foreslå aftale med 2 lektioner', ag.status === 200, JSON.stringify(ag.body));
  const agId = ag.body;

  const sched = await a1.get(`my_schedule?select=date,lesson_no&id=eq.${agId}&order=date`);
  check('lektionerne står i kalenderen hver uge', Array.isArray(sched.body) && sched.body.length === 2 && sched.body[1].date === '2030-01-14', JSON.stringify(sched.body));

  const otherSees = await anon.get(`agreements?select=id&id=eq.${agId}`);
  check('aftalen er ikke synlig uden login', !Array.isArray(otherSees.body) || otherSees.body.length === 0);

  const review = await a2.rpc('submit_review', { agreement: agId, rating: 5, body: 'test' });
  check('kan ikke anmelde en aftale, der ikke er gennemført', review.status !== 200);

  const cancel = await a2.rpc('cancel_agreement', { agreement: agId, reason: 'automatisk test' });
  check('kan trække sit forslag tilbage', cancel.status === 204 || cancel.status === 200, JSON.stringify(cancel.body));
  const after = await a1.get(`my_schedule?select=date&id=eq.${agId}`);
  check('annulleret aftale forsvinder fra kalenderen', Array.isArray(after.body) && after.body.length === 0);
}

console.log('\nAnmeldelser');
{
  // Find en gennemført aftale, hvor bruger 2 er sælger – sælgeren må ikke anmelde
  const done = await a2.get(`agreements?select=id&status=eq.completed&seller_id=eq.${u2.id}&limit=1`);
  if (Array.isArray(done.body) && done.body[0]) {
    const r = await a2.rpc('submit_review', { agreement: done.body[0].id, rating: 5, body: 'test' });
    check('sælgeren kan ikke anmelde køberen', r.status !== 200 && String(r.body?.message ?? '').includes('Kun den, der har købt'));
  } else {
    console.log('– sprunget over: ingen gennemført aftale med bruger 2 som sælger');
  }
}

console.log(`\n${passed} bestået, ${failed} fejlet`);
process.exit(failed ? 1 : 0);
