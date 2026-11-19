// Skriver privatlivspolitikken fra src/constants/privacy.ts til privatlivspolitik.txt
// Kør: npm run privacy:txt  (efter hver ændring af teksten)
import fs from 'node:fs';

import { PRIVACY_UPDATED, PRIVACY_VERSION, privacyIntro, privacySections } from '../src/constants/privacy.ts';

const wrap = (text, indent = '') => {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > 90 - indent.length) {
      lines.push(line.trim());
      line = w;
    } else line += ' ' + w;
  }
  if (line.trim()) lines.push(line.trim());
  return lines.map((l, i) => (i === 0 ? l : indent + l)).join('\n');
};

let out = `PRIVATLIVSPOLITIK – MUSICLINQ\nSenest opdateret ${PRIVACY_UPDATED} (version ${PRIVACY_VERSION})\n\n${wrap(privacyIntro)}\n`;
for (const s of privacySections) {
  out += `\n\n${s.title.toUpperCase()}\n\n`;
  for (const b of s.blocks) {
    if ('p' in b) out += wrap(b.p) + '\n\n';
    else out += b.list.map((item) => '  - ' + wrap(item, '    ')).join('\n') + '\n\n';
  }
}
fs.writeFileSync('privatlivspolitik.txt', out.replace(/\n{3,}/g, '\n\n').trimEnd() + '\n');
console.log('privatlivspolitik.txt skrevet');
