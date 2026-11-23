// Gennemtest af den rigtige platform (database + musiclinq.me) med to midlertidige brugere.
// Kør: npm run test:live
// Opretter to testbrugere (test-live-…@musiclinq.me), gennemgår opslag → besked → aftale → ændring,
// og sletter brugerne igen til sidst (med alt deres indhold). Der sendes ingen mails til testbrugerne,
// fordi deres mail ikke er bekræftet. Admin får én mail om testønsket (FEEDBACK=0 springer det over).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const env = Object.fromEntries(
  fs
    .readFileSync('.env', 'utf8')
    .split(/\r?\n/)
    .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2].replace(/^["']|["']$/g, '')]),
);
const URL_ = env.EXPO_PUBLIC_SUPABASE_URL;
const KEY = env.EXPO_PUBLIC_SUPABASE_KEY;
const SITE = process.env.SITE ?? 'https://musiclinq.me';
const SHOT_DIR = process.env.SHOT_DIR ?? os.tmpdir();

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '✓' : '✗'} ${name}${!ok && detail ? `\n    ${detail}` : ''}`);
  return ok;
}

function client(token) {
  const headers = { apikey: KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const parse = async (r) => {
    const t = await r.text();
    try {
      return { status: r.status, body: JSON.parse(t) };
    } catch {
      return { status: r.status, body: t };
    }
  };
  return {
    get: (p) => fetch(`${URL_}/rest/v1/${p}`, { headers }).then(parse),
    post: (p, b) =>
      fetch(`${URL_}/rest/v1/${p}`, { method: 'POST', headers: { ...headers, Prefer: 'return=representation' }, body: JSON.stringify(b) }).then(
        parse,
      ),
    patch: (p, b) =>
      fetch(`${URL_}/rest/v1/${p}`, { method: 'PATCH', headers: { ...headers, Prefer: 'return=minimal' }, body: JSON.stringify(b) }).then(parse),
    rpc: (fn, a) => fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers, body: JSON.stringify(a ?? {}) }).then(parse),
  };
}

const rand = Math.random().toString(36).slice(2, 8);
const password = `Test-${rand}-${Date.now()}`;
async function signup(n) {
  const email = `test-live-${rand}-${n}@musiclinq.me`;
  const r = await fetch(`${URL_}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      password,
      data: { name: `Testbruger ${n}`, privacy_version: 'test', privacy_accepted_at: new Date().toISOString() },
    }),
  });
  const j = await r.json();
  const token = j.access_token ?? j.session?.access_token;
  const id = j.user?.id ?? j.id;
  return { email, token, id, raw: j };
}

const anon = client(null);
const users = [];

async function cleanup() {
  console.log('\nOprydning');
  for (const u of users) {
    if (!u.token) continue;
    const r = await client(u.token).rpc('delete_my_account');
    check(`testbruger ${u.n} er slettet igen`, r.status === 200 || r.status === 204, JSON.stringify(r.body));
  }
  if (users[0]?.username) {
    const gone = await anon.get(`profiles?select=id&username=eq.${users[0].username}`);
    check('profilen findes ikke længere', Array.isArray(gone.body) && gone.body.length === 0);
  }
}

try {
  console.log(`Tester ${SITE} og databasen\n\nSiden`);
  for (const p of ['/', '/p/findes-ikke', '/nyheder', '/guide/lyd']) {
    const r = await fetch(SITE + p);
    const html = await r.text();
    check(`${p} svarer`, r.status === 200 && html.includes('<div id="root"'), `status ${r.status}`);
  }
  const www = await fetch(SITE.replace('://', '://www.'), { redirect: 'manual' });
  check('www sender videre', [301, 302, 308].includes(www.status), `status ${www.status}`);

  console.log('\nOpret profil');
  for (const n of [1, 2]) {
    const u = await signup(n);
    u.n = n;
    users.push(u);
    check(`testbruger ${n} kan oprette sig og er logget ind med det samme`, !!u.token && !!u.id, JSON.stringify(u.raw).slice(0, 200));
  }
  if (!users.every((u) => u.token)) throw new Error('stop');
  const [u1, u2] = users;
  const a1 = client(u1.token);
  const a2 = client(u2.token);

  for (const u of users) {
    u.username = `testlive${rand}${u.n}`;
    const r = await client(u.token).patch(`profiles?id=eq.${u.id}`, {
      name: `Testbruger ${u.n}`,
      username: u.username,
      headline: 'Automatisk test',
      bio: 'Denne profil er oprettet af en automatisk test og slettes igen om lidt.',
      postal_code: '2000',
      city: 'Frederiksberg',
      region: 'Hovedstaden',
      onboarded: true,
      links: u.n === 1 ? { email: 'kontakt@eksempel.dk', phone: '12 34 56 78' } : {},
    });
    const me = await client(u.token).rpc('my_profile');
    check(
      `profil ${u.n} kan udfyldes (onboarding)`,
      r.status === 204 && me.body?.[0]?.onboarded === true && me.body?.[0]?.username === u.username,
      JSON.stringify(r.body).slice(0, 200),
    );
  }
  const pub = await anon.get(`profiles?select=name,links&username=eq.${u1.username}`);
  check('offentlig profil viser kontakt-mail og telefon', pub.body?.[0]?.links?.phone === '12 34 56 78', JSON.stringify(pub.body));
  const tr = await anon.rpc('profile_trust', { p: u1.id });
  check('kontakt-mail og telefon tæller ikke som links i tryghedsboksen', tr.body?.link_count === 0, JSON.stringify(tr.body).slice(0, 200));
  const mine = await a1.rpc('my_profile');
  check('ny bruger er ikke bekræftet endnu (får ingen mails)', Array.isArray(mine.body) && !mine.body[0]?.email_verified_at);

  console.log('\nOpslag');
  const lst = await a1.post('listings', {
    profile_id: u1.id,
    type: 'offer',
    department: 'undervisning',
    subcategory: 'Guitar',
    subcategories: ['Guitar', 'Bas'],
    title: `Automatisk test ${rand}`,
    description: 'Testopslag – slettes automatisk.',
    genres: [],
    images: [],
    price: null,
    price_unit: 'none',
    online: true,
    videos: ['https://soundcloud.com/forss/flickermood'],
    postal_code: '2000',
    city: 'Frederiksberg',
    region: 'Hovedstaden',
    status: 'active',
  });
  check('kan lave et opslag med to kategorier og et SoundCloud-link', lst.status === 201, JSON.stringify(lst.body).slice(0, 300));
  const listingId = lst.body?.[0]?.id;
  const feed = await anon.get(`listings_feed?select=id,subcategories&id=eq.${listingId}`);
  check('opslaget kan ses uden login', feed.body?.[0]?.subcategories?.length === 2, JSON.stringify(feed.body));
  const search = await anon.rpc('search_listing_ids', { q: `Automatisk test ${rand}` });
  check(
    'opslaget kan findes i søgningen',
    Array.isArray(search.body) && JSON.stringify(search.body).includes(listingId),
    JSON.stringify(search.body).slice(0, 200),
  );

  console.log('\nBeskeder');
  const conv = await a2.rpc('start_conversation', { other: u1.id, listing: listingId });
  check('kan skrive til opslaget', conv.status === 200 && typeof conv.body === 'string', JSON.stringify(conv.body));
  const convId = conv.body;
  const msg = await a2.post('messages', { conversation_id: convId, sender_id: u2.id, kind: 'text', body: 'Hej! Har du tid til guitartimer?' });
  check('kan sende en besked', msg.status === 201, JSON.stringify(msg.body).slice(0, 200));
  const read = await a1.get(`messages?select=body&conversation_id=eq.${convId}`);
  check(
    'modtageren kan læse beskeden',
    read.body?.some?.((m) => m.body?.includes('guitartimer')),
    JSON.stringify(read.body),
  );
  const outsider = await anon.get(`messages?select=id&conversation_id=eq.${convId}`);
  check('andre kan ikke læse beskeden', !Array.isArray(outsider.body) || outsider.body.length === 0);

  console.log('\nAftale');
  const ag = await a1.rpc('propose_agreement', {
    conv: convId,
    my_role: 'seller',
    title: 'Guitartimer',
    description: 'Automatisk test',
    price: 300,
    on_date: '2030-01-07',
    from_time: '10:00',
    to_time: '11:00',
    lessons: 2,
    plan: 'total',
  });
  check('underviseren kan sende et tilbud på 2 lektioner', ag.status === 200, JSON.stringify(ag.body));
  const agId = ag.body;
  const acc = await a2.rpc('respond_agreement', { agreement: agId, accept: true });
  check('eleven kan acceptere', acc.status === 200 || acc.status === 204, JSON.stringify(acc.body));
  const sched = await a2.get(`my_schedule?select=date,start_time&id=eq.${agId}&order=date`);
  check('begge lektioner står i kalenderen', Array.isArray(sched.body) && sched.body.length === 2, JSON.stringify(sched.body));

  console.log('\nÆndring');
  const ch = await a1.rpc('propose_change', {
    agreement: agId,
    title: 'Guitartimer',
    description: 'Automatisk test – flyttet',
    price: 300,
    on_date: '2030-01-07',
    from_time: '12:00',
    to_time: '13:00',
    lessons: 2,
    plan: 'total',
  });
  check('kan foreslå en ændring', ch.status === 200, JSON.stringify(ch.body));
  const chId = ch.body;
  const still = await a2.get(`my_schedule?select=start_time&id=eq.${agId}`);
  check('den gamle aftale gælder, indtil ændringen er accepteret', Array.isArray(still.body) && still.body.length === 2, JSON.stringify(still.body));
  const acc2 = await a2.rpc('respond_agreement', { agreement: chId, accept: true });
  check('ændringen kan accepteres', acc2.status === 200 || acc2.status === 204, JSON.stringify(acc2.body));
  const moved = await a2.get(`my_schedule?select=start_time&id=eq.${chId}&order=date`);
  check('kalenderen viser de nye tider', moved.body?.[0]?.start_time?.startsWith('12:00'), JSON.stringify(moved.body));
  const old = await a2.get(`my_schedule?select=id&id=eq.${agId}`);
  check('den gamle aftale er væk fra kalenderen', Array.isArray(old.body) && old.body.length === 0, JSON.stringify(old.body));

  console.log('\nØnsker & idéer');
  if (process.env.FEEDBACK === '0') console.log('– sprunget over');
  else {
    const fb = await a1.post('feedback', { kind: 'andet', message: `Automatisk test (${rand}) – kan slettes`, page: '/test', platform: 'test' });
    check('kan sende et ønske (admin får en mail)', fb.status === 201, JSON.stringify(fb.body).slice(0, 200));
  }

  console.log('\nNyheder');
  const news = await anon.get('news?select=id&limit=1');
  check('nyheder kan læses uden login', news.status === 200, JSON.stringify(news.body).slice(0, 200));

  console.log('\nSkærmbillede af den offentlige profil');
  try {
    const file = path.join(SHOT_DIR, 'test-live-profil.png');
    execFileSync(
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      [
        '--headless=new',
        '--disable-gpu',
        `--user-data-dir=${path.join(SHOT_DIR, `cdp-live-${Date.now()}`)}`,
        '--window-size=1280,1400',
        '--virtual-time-budget=20000',
        `--screenshot=${file}`,
        `${SITE}/p/${u1.username}`,
      ],
      { stdio: 'ignore', timeout: 60000 },
    );
    console.log(`  gemt: ${file}`);
  } catch {
    console.log('  (kunne ikke tage skærmbillede)');
  }
} catch (e) {
  if (e.message !== 'stop') {
    failed++;
    console.log('✗ uventet fejl:', e.message);
  }
} finally {
  await cleanup();
}

console.log(`\n${passed} bestået, ${failed} fejlet`);
process.exit(failed ? 1 : 0);
