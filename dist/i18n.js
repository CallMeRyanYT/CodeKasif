// The game's languages. English and Turkish are written inline in the code as
// (English, Türkçe) pairs and are the only languages with KAŞİF's recorded voice.
// Every other language is a dictionary in /lang/<code>.json keyed by the English
// text (scripts/i18n-extract.mjs lists them all). A text not yet translated shows
// in English rather than not at all.
//
// Texts built from template literals are keyed with {x} where the code inserts a
// value, e.g. "Tap mission {x}"; the translation places them as {0}, {1}, … so a
// language may reorder them ("{x} of {x} stars" → zh "{1} 颗星中的 {0} 颗").

export const LANGUAGES = [
  { code: 'en', name: 'English', voice: true },
  { code: 'tr', name: 'Türkçe', voice: true },
  { code: 'de', name: 'Deutsch' },
  { code: 'es', name: 'Español' },
  { code: 'fr', name: 'Français' },
  { code: 'it', name: 'Italiano' },
  { code: 'pt', name: 'Português' },
  { code: 'ru', name: 'Русский' },
  { code: 'az', name: 'Azərbaycanca' },
  { code: 'ar', name: 'العربية', rtl: true },
  { code: 'zh', name: '简体中文' }
];

const LOCALES = { en: 'en-GB', tr: 'tr-TR', de: 'de-DE', es: 'es-ES', fr: 'fr-FR', it: 'it-IT', pt: 'pt-PT', ru: 'ru-RU', az: 'az-AZ', ar: 'ar', zh: 'zh-CN' };

export const isLanguage = code => LANGUAGES.some(language => language.code === code);
/** KAŞİF's recorded voice exists only in English and Turkish. */
export const hasVoice = code => code === 'en' || code === 'tr';
export const isRtl = code => Boolean(LANGUAGES.find(language => language.code === code)?.rtl);
export const localeOf = code => LOCALES[code] || 'en-GB';
export const languageName = code => LANGUAGES.find(language => language.code === code)?.name || 'English';

const dictionaries = new Map();
const templates = new Map();

/** Installs a language's dictionary (from /lang/<code>.json, or directly in tests). */
export function setDictionary(code, dictionary) {
  dictionaries.set(code, dictionary || {});
  templates.delete(code);
}

/** Loads a language's dictionary once; English and Turkish need none. */
export async function loadLanguage(code, fetcher = globalThis.fetch) {
  if (!isLanguage(code) || hasVoice(code) || dictionaries.has(code)) return;
  try {
    const response = await fetcher(`/lang/${code}.json`);
    setDictionary(code, response.ok ? await response.json() : {});
  } catch { setDictionary(code, {}); }
}

const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function templateList(code) {
  if (!templates.has(code)) {
    const list = [];
    for (const [key, value] of Object.entries(dictionaries.get(code) || {})) {
      if (!key.includes('{x}')) continue;
      // Only templates with enough fixed words to be recognised safely.
      if (key.replace(/\{x\}/g, '').replace(/[\s\W]/g, '').length < 3) continue;
      const pattern = new RegExp(`^${key.split('{x}').map(escapeRegExp).join('([\\s\\S]*?)')}$`);
      list.push([pattern, value]);
    }
    templates.set(code, list);
  }
  return templates.get(code);
}

/** The text in a language: Turkish and English from the pair, others from the dictionary. */
export function localize(en, tr, code) {
  if (code === 'tr') return tr ?? en;
  if (!code || code === 'en' || en == null) return en;
  const dictionary = dictionaries.get(code);
  if (!dictionary) return en;
  const text = String(en);
  if (Object.hasOwn(dictionary, text)) return dictionary[text];
  for (const [pattern, value] of templateList(code)) {
    const match = text.match(pattern);
    if (match) return value.replace(/\{(\d+)\}/g, (_, n) => match[Number(n) + 1] ?? '');
  }
  return text;
}

/** For [English, Türkçe] pairs. */
export const localizePair = (pair, code) => (pair ? localize(pair[0], pair[1], code) : '');
