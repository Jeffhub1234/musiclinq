// Netlify Drop springer mapper over, der hedder "node_modules" eller starter med "@".
// Expo lægger ikon-skrifttyperne i dist/assets/node_modules/@expo/... – så ikonerne forsvinder.
// Her flyttes alt til dist/assets/vendor/ uden "@" i mappenavnene, og henvisningerne i JS-filerne rettes.
import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve('dist');
const from = path.join(dist, 'assets', 'node_modules');
const to = path.join(dist, 'assets', 'vendor');
const clean = (rel) => rel.split('/').map((p) => p.replace(/^@/, '')).join('/');

const moves = []; // [gammel sti, ny sti] relativt til dist
const walkFiles = (dir, base = '') => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) walkFiles(path.join(dir, e.name), rel);
    else moves.push(rel);
  }
};

if (fs.existsSync(from)) {
  walkFiles(from);
  fs.rmSync(to, { recursive: true, force: true });
  for (const rel of moves) {
    const dest = path.join(to, clean(rel));
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(from, rel), dest);
  }
  fs.rmSync(from, { recursive: true, force: true });
}

let changed = 0;
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(js|html|css|json)$/.test(e.name)) {
      let s = fs.readFileSync(p, 'utf8');
      const before = s;
      for (const rel of moves) s = s.split(`assets/node_modules/${rel}`).join(`assets/vendor/${clean(rel)}`);
      if (s !== before) {
        fs.writeFileSync(p, s);
        changed++;
      }
    }
  }
};
walk(dist);

// Kontrol: ingen mapper med "@" eller "node_modules" må være tilbage
const bad = [];
const check = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (e.name.startsWith('@') || e.name === 'node_modules' || e.name.startsWith('.')) bad.push(path.join(dir, e.name));
      check(path.join(dir, e.name));
    }
  }
};
check(dist);
if (bad.length) throw new Error('Mapper Netlify springer over:\n' + bad.join('\n'));
console.log(`fix-dist: ${moves.length} filer flyttet, ${changed} filer rettet`);
