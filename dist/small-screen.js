// The game is made for tablets and computers. On a phone, or in a tiny window on a
// computer, the board, the blocks and the program do not fit, so the game is blocked
// with a friendly message instead.
//
// Phones are found by the device's screen, not the window: on a tablet the on-screen
// keyboard (typing a name on the certificate) shrinks the window but not the screen,
// and that must never block the game. Phones have a shorter side of at most about
// 430 CSS pixels; the smallest tablets have 600 or more.
// Tiny windows are checked only on devices driven by a mouse or trackpad (laptops and
// desktops), where the window size is the player's choice, never a keyboard popping up.
export const MIN_SCREEN_SIDE = 520;
export const MIN_WINDOW = { width: 600, height: 420 };

const usesMouse = win => {
  try { return Boolean(win?.matchMedia?.('(pointer: fine)')?.matches); } catch { return false; }
};

export function isSmallScreen(screen = globalThis.screen, win = globalThis) {
  const width = Number(screen?.width), height = Number(screen?.height);
  if (width > 0 && height > 0 && Math.min(width, height) < MIN_SCREEN_SIDE) return true;
  if (!usesMouse(win)) return false;
  const innerWidth = Number(win?.innerWidth), innerHeight = Number(win?.innerHeight);
  if (!(innerWidth > 0) || !(innerHeight > 0)) return false;
  return innerWidth < MIN_WINDOW.width || innerHeight < MIN_WINDOW.height;
}

export function smallScreenMarkup(say) {
  return `<div class="small-screen-card"><img src="/assets/level-one-robot.webp" alt="" draggable="false"><h1>${say('Please use a bigger screen', 'Lütfen daha büyük bir ekran kullan')}</h1><p>${say('This game is made for tablets and computers. Open it on a bigger screen to play!', 'Bu oyun tabletler ve bilgisayarlar için yapıldı. Oynamak için daha büyük bir ekranda aç!')}</p></div>`;
}

/** Shows or hides the notice and keeps its text in the current language. */
export function updateSmallScreenNotice(doc = globalThis.document, say, screen = globalThis.screen, win = globalThis) {
  if (!doc?.body) return false;
  const small = isSmallScreen(screen, win);
  doc.documentElement.dataset.smallScreen = String(small);
  let notice = doc.getElementById('small-screen');
  if (!small) { notice?.remove(); return false; }
  if (!notice) {
    notice = doc.createElement('div');
    notice.id = 'small-screen';
    notice.setAttribute('role', 'alert');
    doc.body.append(notice);
  }
  const markup = smallScreenMarkup(say);
  if (notice.innerHTML !== markup) notice.innerHTML = markup;
  return true;
}
