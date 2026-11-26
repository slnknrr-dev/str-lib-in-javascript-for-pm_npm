// which code points my script list didn't cover (excluding PUA and Unknown)?
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'build-tables.js'), 'utf8');
const list = src.match(/const SCRIPTS = \[([\s\S]*?)\];/)[1].match(/'([A-Za-z_]+)'/g).map((s) => s.slice(1, -1));

const res = [];
for (const n of list) { try { res.push(new RegExp(`^\\p{Script=${n}}$`, 'u')); } catch {} }

const gaps = [];
for (let cp = 0; cp < 0x110000; cp++) {
  if (cp >= 0xd800 && cp <= 0xdfff) continue;
  const s = String.fromCodePoint(cp);
  if (!/^\p{Assigned}$/u.test(s) || /^\p{Co}$/u.test(s) || /^\p{Script=Unknown}$/u.test(s)) continue;
  if (!res.some((r) => r.test(s))) gaps.push(cp);
}
// collapse into ranges
let out = [], s = -1, p = -2;
for (const cp of gaps) { if (cp !== p + 1) { if (s >= 0) out.push([s, p]); s = cp; } p = cp; }
if (s >= 0) out.push([s, p]);
console.log('uncovered:', gaps.length);
for (const [a, b] of out) console.log(`  U+${a.toString(16).toUpperCase()}..U+${b.toString(16).toUpperCase()}  ${String.fromCodePoint(a)}`);
