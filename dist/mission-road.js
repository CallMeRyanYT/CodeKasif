import { localize } from './i18n.js';

// Stars are saved per mission, so completed missions may be separated by gaps.
export function missionRoadSteps({ currentMission = 1, stars = [], total = 30 } = {}) {
  const count = Number.isInteger(total) && total > 0 ? Math.min(total, 30) : 30;
  const current = Math.max(1, Math.min(count, Number.isInteger(currentMission) ? currentMission : 1));
  return Array.from({ length: count }, (_, index) => {
    const earned = Math.min(3, Math.max(0, Number.isFinite(stars?.[index]) ? Math.floor(stars[index]) : 0));
    return { mission: index + 1, current: index + 1 === current, stars: earned, completed: earned > 0 };
  });
}

const attribute = text => String(text ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// A small pill of dots: every mission fits without scrolling, the current one is a
// bigger circle with its number, and hovering a dot shows its number and name.
export function missionRoadMarkup({ currentMission = 1, stars = [], lang = 'en', total = 30, chapter = 0, names = [] } = {}) {
  const steps = missionRoadSteps({ currentMission, stars, total });
  const current = steps.find(step => step.current).mission;
  const say = (en, tr) => localize(en, tr, lang);
  const title = say('Your mission journey', 'Görev yolculuğun');
  return `<nav class="mission-road" aria-label="${title}" data-road-key="${Number.isInteger(chapter) ? chapter : 0}" data-current-mission="${current}"><ol class="mission-road-track">${steps.map(step => {
    const partial = step.completed && step.stars < 3;
    const status = partial ? say(`completed, ${step.stars} ${step.stars === 1 ? 'star' : 'stars'}`, `tamamlandı, ${step.stars} yıldız`) : step.completed ? say('completed', 'tamamlandı') : say('not completed', 'tamamlanmadı');
    const label = step.current ? say(`Mission ${step.mission}, ${status}, current mission`, `Görev ${step.mission}, ${status}, şu anki görev`) : say(`Mission ${step.mission}, ${status}`, `Görev ${step.mission}, ${status}`);
    const name = typeof names?.[step.mission - 1] === 'string' ? names[step.mission - 1] : '';
    const tip = attribute(name ? `${step.mission}. ${name}` : `${step.mission}.`);
    return `<li class="mission-road-step${step.completed ? ' is-complete' : ''}${partial ? ' is-partial' : ''}${step.current ? ' is-current' : ''}"><button class="mission-road-node" data-level="${step.mission - 1}" data-tip="${tip}" aria-label="${label}"${step.current ? ' aria-current="step"' : ''}>${step.current ? `<span aria-hidden="true">${step.mission}</span>` : ''}</button></li>`;
  }).join('')}</ol></nav>`;
}

// On wide screens the bar sits just above the board, as wide as the board's frame,
// so it lines up with the map instead of floating in the header. The board is sized
// by script (classroom2d.js), so the bar follows it whenever the board resizes.
// Narrow and portrait screens keep the bar in the header row.
const BOARD_FRAME = 8, BOARD_GAP = 10;
export function alignMissionRoad(host, win = globalThis) {
  const road = host?.querySelector?.('.mission-road');
  if (!road || typeof win?.matchMedia !== 'function') return () => {};
  const wide = win.matchMedia('(min-width:761px) and (orientation:landscape)');
  const place = () => {
    const board = host.querySelector('.classroom-board .classroom-plane');
    road.classList.remove('is-over-board');
    road.style.left = road.style.top = road.style.width = '';
    if (!wide.matches || !board?.clientWidth) return;
    road.classList.add('is-over-board');
    const plane = board.getBoundingClientRect();
    const parent = (road.offsetParent || road.parentElement).getBoundingClientRect();
    const top = Math.max(4, plane.top - BOARD_FRAME - BOARD_GAP - road.offsetHeight);
    road.style.left = `${plane.left - BOARD_FRAME - parent.left}px`;
    road.style.top = `${top - parent.top}px`;
    road.style.width = `${plane.width + BOARD_FRAME * 2}px`;
  };
  place();
  const board = host.querySelector('.classroom-board .classroom-plane');
  const observer = board && typeof win.ResizeObserver === 'function' ? new win.ResizeObserver(place) : null;
  observer?.observe(board);
  win.addEventListener?.('resize', place);
  wide.addEventListener?.('change', place);
  return () => {
    observer?.disconnect();
    win.removeEventListener?.('resize', place);
    wide.removeEventListener?.('change', place);
  };
}
