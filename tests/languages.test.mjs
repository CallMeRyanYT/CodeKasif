import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LANGUAGES, hasVoice, isRtl, setDictionary, localize, localizePair, loadLanguage } from '../dist/i18n.js';
import { languagePickerMarkup, MUTED_SPEAKER } from '../dist/language-picker.js';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const keys = JSON.parse(read('i18n/keys.json'));
const english = Object.values(keys);
const TEXT_ONLY = LANGUAGES.filter(language => !language.voice).map(language => language.code);
// Every language but English and Turkish (written in the code) has a dictionary, Romanian too.
const DICTIONARY = LANGUAGES.map(language => language.code).filter(code => code !== 'en' && code !== 'tr');
const dictionary = code => JSON.parse(read(`dist/lang/${code}.json`));
for (const code of DICTIONARY) setDictionary(code, dictionary(code));

test('The game has English, Turkish, Romanian and the text-only languages', () => {
  assert.deepEqual(LANGUAGES.map(language => language.code), ['en', 'tr', 'de', 'es', 'fr', 'it', 'pt', 'ro', 'ru', 'az', 'ar', 'zh']);
  assert.equal(languagePickerMarkup('ro').includes('Română'), true);
  assert.deepEqual(LANGUAGES.filter(language => language.voice).map(language => language.code), ['en', 'tr', 'ro']);
  for (const code of TEXT_ONLY) assert.equal(hasVoice(code), false, code);
  assert.equal(isRtl('ar'), true);
  assert.equal(isRtl('de'), false);
});

test('Every language translates every text, keeping its {x} values', () => {
  for (const code of DICTIONARY) {
    const words = dictionary(code);
    for (const key of english) {
      assert.ok(Object.hasOwn(words, key), `${code} is missing “${key}”`);
      const slots = (key.match(/\{x\}/g) || []).length;
      for (const [, n] of words[key].matchAll(/\{(\d+)\}/g)) assert.ok(Number(n) < slots, `${code} “${key}” uses {${n}}`);
      // Tips never give numbers away, in any language.
      if (!/\d/.test(key)) assert.doesNotMatch(words[key].replace(/\{\d+\}/g, ''), /\d/, `${code} adds a number to “${key}”`);
    }
  }
});

test('Every English text in the game code has a translation key', async () => {
  const { extract } = await import('../scripts/i18n-extract.mjs');
  const missing = [...extract().keys()].filter(text => !english.includes(text));
  assert.deepEqual(missing, [], 'add these to i18n/keys.json and to each i18n/src/<language>.txt');
});

test('Texts with values find their own template and put the values in place', () => {
  for (const code of DICTIONARY) {
    const words = dictionary(code);
    for (const key of english.filter(text => text.includes('{x}'))) {
      if (key.replace(/\{x\}/g, '').replace(/[\s\W]/g, '').length < 3) continue;
      let i = 0;
      const sample = key.replace(/\{x\}/g, () => `Q${i++}q`);
      const expected = words[key].replace(/\{(\d+)\}/g, (_, n) => `Q${n}q`);
      assert.equal(localize(sample, 'tr', code), expected, `${code}: ${sample}`);
    }
  }
});

test('Turkish comes from the pair, unknown texts stay English', () => {
  assert.equal(localize('Back', 'Geri', 'tr'), 'Geri');
  assert.equal(localize('Back', 'Geri', 'en'), 'Back');
  assert.equal(localize('Back', 'Geri', 'de'), 'Zurück');
  assert.equal(localizePair(['Back', 'Geri'], 'zh'), '返回');
  assert.equal(localize('A brand new sentence nobody translated', 'x', 'fr'), 'A brand new sentence nobody translated');
});

test('A language that cannot load still shows English', async () => {
  setDictionary('it', undefined);
  await loadLanguage('it', async () => { throw new Error('offline'); });
  assert.equal(localize('Back', 'Geri', 'it'), 'Back');
  setDictionary('it', dictionary('it'));
});

test('The language button lists every language and crosses out the speaker where KAŞİF has no voice', () => {
  const html = languagePickerMarkup('en');
  for (const language of LANGUAGES) assert.match(html, new RegExp(`data-lang="${language.code}"`));
  const options = html.match(/<button[^>]*class="lang-option[\s\S]*?<\/button>/g);
  assert.equal(options.length, LANGUAGES.length);
  for (const option of options) {
    const voiced = /data-lang="(en|tr|ro)"/.test(option);
    assert.equal(option.includes(MUTED_SPEAKER), !voiced, option.slice(0, 80));
  }
  assert.match(html, /KAŞİF speaks only in English, Turkish and Romanian/);
  // The button itself shows the crossed speaker while a text-only language is chosen.
  const button = lang => languagePickerMarkup(lang).match(/<button[^>]*lang-picker-button[\s\S]*?<\/button>/)[0];
  assert.ok(button('de').includes(MUTED_SPEAKER));
  assert.ok(!button('tr').includes(MUTED_SPEAKER));
  assert.match(languagePickerMarkup('ar'), /dir="rtl"/);
});

test('Text-only languages never play a voice file', () => {
  const app = read('dist/app.js');
  assert.match(app, /src: hasVoice\(lang\) \? voicePath\(id, lang\) : null/);
  assert.match(app, /src: hasVoice\(lang\) \? tipVoicePath\(tip, lang\) : null/);
});
