// Collects every English/Turkish text pair in the game code, so the other languages
// (dist/lang/<code>.json, keyed by the English text) can be checked for gaps.
//   node scripts/i18n-extract.mjs            → writes i18n/strings.json and lists counts
//   node scripts/i18n-extract.mjs --missing  → lists English texts each language lacks
// Pairs are found in: text()/t()/label()/localize() calls (with ternaries in either
// argument), two-string arrays ['English', 'Türkçe'] and { en: '…', tr: '…' } objects.
// Template literals keep their ${…} parts as {x}; the game matches them at run time.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';

const DIST = new URL('../dist/', import.meta.url);
const SKIP = new Set(['i18n.js']);

/** Reads one JS string literal at s[i] (', " or `); returns [value, end] or null. */
function literal(s, i) {
  const q = s[i];
  if (!`'"\``.includes(q)) return null;
  let out = '', j = i + 1;
  while (j < s.length && s[j] !== q) {
    if (s[j] === '\\') { const n = s[j + 1]; out += n === 'n' ? '\n' : n; j += 2; continue; }
    if (q === '`' && s[j] === '$' && s[j + 1] === '{') {
      let depth = 1; j += 2;
      while (j < s.length && depth) { if (s[j] === '{') depth++; else if (s[j] === '}') depth--; else if (`'"\``.includes(s[j])) { const r = literal(s, j); if (r) { j = r[1]; continue; } } j++; }
      out += '{x}'; continue;
    }
    out += s[j++];
  }
  return [out, j + 1];
}

/** Splits a call's top-level arguments, starting after "(". Returns [args, end]. */
function args(s, i) {
  const list = []; let depth = 0, start = i, j = i;
  while (j < s.length) {
    const c = s[j];
    if (`'"\``.includes(c)) { const r = literal(s, j); if (r) { j = r[1]; continue; } }
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) { if (!depth) { list.push(s.slice(start, j)); return [list, j + 1]; } depth--; }
    else if (c === ',' && !depth) { list.push(s.slice(start, j)); start = j + 1; }
    j++;
  }
  return [list, j];
}

/** Every string an argument can give: a literal, or the literal branches of a ternary chain. */
function options(arg) {
  const out = [];
  const a = arg.trim();
  const whole = literal(a, 0);
  if (whole && whole[1] === a.length) return [whole[0]];
  // cond ? 'x' : cond2 ? 'y' : 'z'
  for (let j = 0; j < a.length; j++) {
    if ((a[j] === '?' || a[j] === ':') && a[j + 1] !== '.' && a[j + 1] !== '?') {
      let k = j + 1; while (a[k] === ' ') k++;
      const r = literal(a, k);
      if (r) { out.push(r[0]); j = r[1] - 1; }
    } else if (`'"\``.includes(a[j])) { const r = literal(a, j); if (r) j = r[1] - 1; }
  }
  return out;
}

const looksLikeText = s => /[A-Za-z]/.test(s) && !/^[\w./-]+\.(webp|png|svg|mp3|js|css|json)$/.test(s) && !s.startsWith('/');
// A pair is text when the two languages differ ("stars" / "yıldız"), or when it is a
// capitalised word or phrase both spell alike ("Mars", "PROGRAM") that others may not.
// Code values that happen to be passed through the same helpers, not words to show.
const NOT_TEXT = new Set(['pending', 'downloading', 'wall']);
const isPair = (en, tr) => en && tr && !NOT_TEXT.has(en) && looksLikeText(en) && (en !== tr ? !/^[a-z0-9-]+$/.test(en) || /^[a-z]+$/.test(tr.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i')) : /^[A-Z][A-Za-z]{2,}/.test(en));

export function extract() {
  const pairs = new Map();
  const add = (en, tr, file) => { if (isPair(en, tr)) { if (!pairs.has(en)) pairs.set(en, { tr, files: new Set() }); pairs.get(en).files.add(file); } };
  for (const file of readdirSync(DIST).filter(f => f.endsWith('.js') && !SKIP.has(f))) {
    const s = readFileSync(new URL(file, DIST), 'utf8');
    // Calls: text(en, tr), t(en, tr), localize(en, tr), label(lang, en, tr), t(lang, en, tr)
    for (const m of s.matchAll(/\b(text|t|label|localize|say)\(/g)) {
      const [list] = args(s, m.index + m[0].length);
      let [enArg, trArg] = list;
      if (list.length === 3 && /^\s*lang(\(\))?\s*$/.test(list[0])) [, enArg, trArg] = list;
      if (enArg === undefined || trArg === undefined) continue;
      const en = options(enArg), tr = options(trArg);
      // text(n === 1 ? 'block' : 'blocks', 'blok'): one Turkish word for both forms.
      en.forEach((e, n) => add(e, tr[n] ?? tr[tr.length - 1], file));
    }
    // Two-string arrays.
    for (const m of s.matchAll(/\[\s*(?=['"`])/g)) {
      const i = m.index + m[0].length, a = literal(s, i); if (!a) continue;
      const rest = s.slice(a[1]).match(/^\s*,\s*/); if (!rest) continue;
      const b = literal(s, a[1] + rest[0].length); if (!b) continue;
      if (/^\s*\]/.test(s.slice(b[1]))) add(a[0], b[0], file);
    }
    // { en: '…', tr: '…' }
    for (const m of s.matchAll(/\ben:\s*(?=['"`])/g)) {
      const a = literal(s, m.index + m[0].length); if (!a) continue;
      const rest = s.slice(a[1]).match(/^\s*,\s*tr:\s*/); if (!rest) continue;
      const b = literal(s, a[1] + rest[0].length); if (b) add(a[0], b[0], file);
    }
  }
  return pairs;
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('i18n-extract.mjs')) {
  const pairs = extract();
  const out = Object.fromEntries([...pairs].map(([en, { tr, files }]) => [en, { tr, files: [...files] }]));
  const dir = new URL('../i18n/', import.meta.url);
  if (!existsSync(dir)) mkdirSync(dir);
  writeFileSync(new URL('strings.json', dir), JSON.stringify(out, null, 1));
  const chars = [...pairs.keys()].reduce((n, k) => n + k.length, 0);
  console.log(`${pairs.size} English texts (${chars} characters) → i18n/strings.json`);
  if (process.argv.includes('--missing')) {
    for (const f of readdirSync(new URL('lang/', DIST)).filter(f => f.endsWith('.json'))) {
      const dict = JSON.parse(readFileSync(new URL(`lang/${f}`, DIST), 'utf8'));
      const missing = [...pairs.keys()].filter(k => !(k in dict));
      console.log(`${f}: ${missing.length} missing${missing.length ? '\n  ' + missing.slice(0, 30).join('\n  ') : ''}`);
    }
  }
}
