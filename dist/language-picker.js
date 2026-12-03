// The language button: a globe with the current language; tapping it opens the
// list of every language. Languages without KAŞİF's recorded voice (all but English
// and Turkish) show a crossed-out speaker, and a note under the list says why.
import { LANGUAGES, localize } from './i18n.js';

const GLOBE = '<svg class="lang-globe" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9M12 3C9.4 5.6 8.2 8.6 8.2 12s1.2 6.4 3.8 9"/></svg>';
const CHEVRON = '<svg class="lang-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
export const MUTED_SPEAKER = '<svg class="lang-mute" viewBox="0 0 24 24" aria-hidden="true"><path class="lang-mute-box" d="M4 9.5h3.5L12 5.5v13l-4.5-4H4Z"/><path class="lang-mute-cross" d="m15.5 9.5 5 5m0-5-5 5"/></svg>';

export function languagePickerMarkup(lang, { compact = false } = {}) {
  const current = LANGUAGES.find(language => language.code === lang) || LANGUAGES[0];
  const say = (en, tr) => localize(en, tr, lang);
  const noVoice = say('no voice, text only', 'ses yok, yalnızca yazı');
  const items = LANGUAGES.map(language => `<button type="button" class="lang-option${language.code === current.code ? ' is-current' : ''}" role="menuitemradio" aria-checked="${language.code === current.code}" data-lang="${language.code}" lang="${language.code}" dir="${language.rtl ? 'rtl' : 'ltr'}"><span class="lang-option-name">${language.name}</span>${language.voice ? '' : `${MUTED_SPEAKER}<span class="sr-only">(${noVoice})</span>`}</button>`).join('');
  const note = say('KAŞİF speaks only in English, Turkish and Romanian. In the other languages his words appear as text.', 'KAŞİF yalnızca İngilizce, Türkçe ve Rumence konuşur. Diğer dillerde sözleri yazı olarak görünür.');
  return `<div class="lang-picker${compact ? ' is-compact' : ''}"><button type="button" class="lang-picker-button" data-action="lang-menu" aria-haspopup="menu" aria-expanded="false" aria-label="${say('Language', 'Dil')}: ${current.name}${current.voice ? '' : ` (${noVoice})`}">${GLOBE}<span class="lang-picker-name">${compact ? current.code.toUpperCase() : current.name}</span>${current.voice ? '' : MUTED_SPEAKER}${CHEVRON}</button><div class="lang-menu" role="menu" hidden>${items}<p class="lang-menu-note">${MUTED_SPEAKER}<span>${note}</span></p></div></div>`;
}

export function closeLanguageMenus(doc = document, except = null) {
  for (const picker of doc.querySelectorAll('.lang-picker')) {
    if (picker === except) continue;
    picker.querySelector('.lang-menu')?.setAttribute('hidden', '');
    picker.querySelector('.lang-picker-button')?.setAttribute('aria-expanded', 'false');
  }
}

/** Opens or closes the list under the button that was tapped. */
export function toggleLanguageMenu(button) {
  const picker = button?.closest('.lang-picker');
  const menu = picker?.querySelector('.lang-menu');
  if (!menu) return;
  const open = menu.hasAttribute('hidden');
  closeLanguageMenus(button.ownerDocument, picker);
  menu.toggleAttribute('hidden', !open);
  button.setAttribute('aria-expanded', String(open));
  if (open) (menu.querySelector('.is-current') || menu.querySelector('button'))?.focus({ preventScroll: true });
}

/** A tap anywhere else, or Escape, closes an open list. Call once. */
export function mountLanguageMenus(doc = document) {
  doc.addEventListener('click', event => { if (!event.target.closest?.('.lang-picker')) closeLanguageMenus(doc); });
  doc.addEventListener('keydown', event => { if (event.key === 'Escape') closeLanguageMenus(doc); });
}
