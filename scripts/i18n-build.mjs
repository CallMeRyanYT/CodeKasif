// Builds dist/lang/<code>.json from i18n/src/<code>.txt. Each line is
// "<number>\t<translation>", numbered as in i18n/keys.json (the English texts,
// in a fixed order: new texts are appended). Checks every text is there once, and
// that each translation uses the placeholders {0}, {1}, … its English {x} needs.
//   node scripts/i18n-build.mjs        → builds every language, fails on problems
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const keys = JSON.parse(readFileSync(new URL('i18n/keys.json', root), 'utf8'));
const outDir = new URL('dist/lang/', root);
if (!existsSync(outDir)) mkdirSync(outDir);
let problems = 0;
for (const file of readdirSync(new URL('i18n/src/', root)).filter(f => f.endsWith('.txt'))) {
  const code = file.replace('.txt', '');
  const lines = readFileSync(new URL(`i18n/src/${file}`, root), 'utf8').split(/\r?\n/).filter(line => line.trim());
  const dict = {}, seen = new Set();
  for (const line of lines) {
    const match = /^(\d+)\t(.*)$/.exec(line);
    if (!match) { console.error(`${code}: bad line: ${line.slice(0, 60)}`); problems++; continue; }
    const n = Number(match[1]), key = keys[n];
    if (key === undefined) { console.error(`${code}: no English text ${n}`); problems++; continue; }
    if (seen.has(n)) { console.error(`${code}: ${n} twice`); problems++; }
    seen.add(n);
    let value = match[2].trim();
    const holes = (key.match(/\{x\}/g) || []).length;
    for (const used of value.match(/\{(\d+)\}/g) || []) if (Number(used.slice(1, -1)) >= holes) { console.error(`${code} ${n}: ${used} but English has ${holes}`); problems++; }
    if (holes && !/\{0\}/.test(value) && /\{x\}/.test(key.replace(/[^{}x]/g, '') ) && holes === 1) { console.error(`${code} ${n}: missing {0}`); problems++; }
    // Keep the English text's leading/trailing spaces (e.g. "Did you know? ").
    value = (key.match(/^\s*/)[0]) + value + (key.match(/\s*$/)[0]);
    dict[key] = value;
  }
  const missing = keys.map((_, n) => n).filter(n => !seen.has(n));
  if (missing.length) { console.error(`${code}: missing ${missing.length}: ${missing.slice(0, 20).join(', ')}`); problems++; }
  writeFileSync(new URL(`${code}.json`, outDir), JSON.stringify(dict));
  console.log(`${code}: ${seen.size}/${keys.length}`);
}
if (problems) { console.error(`${problems} problem(s)`); process.exitCode = 1; }
