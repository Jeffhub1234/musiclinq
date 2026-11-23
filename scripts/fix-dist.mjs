// Netlify (og GitHub Pages) springer mapper med navnet "node_modules" over ved upload.
// Expo lægger ikon-skrifttyperne i dist/assets/node_modules/... – så ikonerne forsvinder.
// Her omdøbes mappen til "vendor", og alle henvisninger i JS-filerne rettes.
import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve('dist');
const from = path.join(dist, 'assets', 'node_modules');
const to = path.join(dist, 'assets', 'vendor');

if (fs.existsSync(from)) {
  fs.rmSync(to, { recursive: true, force: true });
  fs.cpSync(from, to, { recursive: true });
  fs.rmSync(from, { recursive: true, force: true });
}

let changed = 0;
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(js|html|css|json)$/.test(e.name)) {
      const s = fs.readFileSync(p, 'utf8');
      if (s.includes('assets/node_modules/')) {
        fs.writeFileSync(p, s.split('assets/node_modules/').join('assets/vendor/'));
        changed++;
      }
    }
  }
};
walk(dist);
console.log(`fix-dist: ${changed} filer rettet`);
