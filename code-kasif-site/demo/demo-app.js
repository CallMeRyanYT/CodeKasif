// The website's playable demo: the first Explorer mission on the game's own play screen.
//
// Everything on screen is drawn by the game's modules and stylesheets, copied next to
// this file by tools/sync-demo.mjs. This file is the small part of the game's app.js
// that runs a mission (the functions below are taken from it and kept in its order),
// without the menus, maps, story, voice files, music and saved progress, and without
// the big talking KAŞİF beside the board (only the KAŞİF on the board plays).
import { chapterMission, isOpeningMission } from './opening-missions.js';
import { isFirstMission, guideStep, guideMarkup, mountFirstMissionGuide } from './first-mission-guide.js';
import { brandMarkup } from './brand.js';
import { alignMissionRoad } from './mission-road.js';
import { scrollTopForBlock } from './program-layout.js';
import { PUZZLE_GEOMETRY, CONNECTED_STACK, createPuzzleWorkspace, puzzleBlockCount, puzzleStackBlocks, puzzleStacks, movePuzzleStack, removePuzzleBlock, mountPuzzleInteractions } from './puzzle-workspace.js';
import { mountMotionBudget } from './motion-budget.js';
import { routePreview, routePreviewSvg } from './route-preview.js';
import { LOOP, LOOP_END, LOOP_MIN, LOOP_MAX, loopProgram, flattenLoops, loopCardCount, loopDepthAt, newLoop, carriedLength } from './loop-blocks.js';
import { localize, localizePair } from './i18n.js';
import { Coach } from './coach.js';
import { icon } from './icons.js';
import { SoundEffects } from './sounds.js';
import { mountVictoryCelebration } from './victory-celebration.js';
import { Classroom2D } from './classroom2d.js';
import { MOVE_MS, TURN_MS, PICKUP_MS, WIN_MS, LAUNCH_MS, PRESS_MS, IMPACT_MS } from './robot-motion.js';
import { LEVELS, MAX_BLOCKS, MAX_DIRECTION_COUNT, isDirectionBlock, directionBlockCount, directionCountsAvailable, missionTargetProgram, missionBlockTarget, requiresThreeStars, initialState, step, expandProgram, availableActions, scoreRun } from './engine.js';

// ---- What the demo adds to the game ------------------------------------------------
// The demo is one mission, by its place in the Explorer chapter (0 = mission 1, the
// one with the hand that shows how to drag a block). Finishing it ends the demo: the
// last box offers only "Back to the site" and "Download the app".
const DEMO_MISSIONS = [0];
const SITE_URL = '../';
const DOWNLOAD_URL = '../#download';
const embedded = (() => { try { return window.parent !== window; } catch { return true; } })();
const app = document.querySelector('#app');
const params = new URLSearchParams(location.search);
const readSetting = (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } };
let lang = params.get('lang') === 'tr' ? 'tr' : 'en';
const theme = 'dark';
let sound = readSetting('ck-muted', '0') !== '1';
const audio = new SoundEffects({ enabled: sound });
const activeChapter = 0;
let demoIndex = 0, levelIndex = DEMO_MISSIONS[0], demoStars = DEMO_MISSIONS.map(() => 0);
let disposeRoad = () => {}, disposeGuide = () => {}, guideDismissed = false;
let reducedRobotMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tellSite = (type, detail = {}) => { try { parent.postMessage({ source: 'ck-demo', type, ...detail }, '*'); } catch {} };

// ---- From the game's app.js --------------------------------------------------------
let program = [], state = initialState(LEVELS[0]);
let repeatCount = 1, activeIteration = 0;
let loopOpen = false;
let puzzleWorkspace = createPuzzleWorkspace(), disposePuzzle = () => {};
const motionBudget = mountMotionBudget();
let running = false, runId = 0, activeBlock = -1, stepCursor = 0, hintOpen = false, assisted = false, feedback = 'ready';
let dialogReturnFocus = null;
let disposeVictory = () => {};
function clearVictory() { disposeVictory(); disposeVictory = () => {}; }
const text = (en, tr) => localize(en, tr, lang);
const localized = pair => localizePair(pair, lang);
const coach = new Coach();
// The demo is always on a 2D Explorer mission; these keep the game's functions as they are.
const view = 'game';
const isBoardChapter = () => true;
const chapterMissionCount = () => DEMO_MISSIONS.length;
const progressOf = () => ({ stars: demoStars });
const completedCount = () => demoStars.filter(stars => stars > 0).length;
/** The hand that shows what to tap in a dialog. */
function updateCoach() {
  const next = document.querySelector('dialog[open] .success-next');
  if (next) coach.show(next, next.dataset.dialog === 'restart' ? text('Play again', 'Yeniden oyna') : text('Tap to continue', 'Devam etmek için dokun'), 'continue', { placement: 'below' });
  else coach.hide();
}

// Route preview, only on each world's first mission (where a new idea is
// introduced): a line where KAŞİF will drive, a badge at each turn, and a red ✖
// where he would bump. Later missions leave the planning to the child.
// (Mars 1–3 are its introduction: straight ahead, straight down, then turning.)
const previewMission = () => firstMission() || (activeChapter === 1 && level().id <= 3) || (activeChapter === 2 && level().id === 1);
function paintRoutePreview() {
  const plane = app.querySelector('.classroom-board .classroom-plane');
  plane?.querySelectorAll('.route-preview').forEach(layer => layer.remove());
  if (!plane || !previewMission() || running || state.won || !program.length || !plane.clientWidth) return;
  let actions;
  try { actions = expandProgram(level(), loopProgram(program).program, 1); } catch { return; }
  const tile = plane.querySelector('.classroom-tile');
  const size = tile.offsetWidth / plane.clientWidth * 100;
  const centre = (row, col) => {
    const cell = plane.querySelector(`.classroom-tile[data-cell="${row},${col}"]`);
    return cell ? [(cell.offsetLeft + cell.offsetWidth / 2) / plane.clientWidth * 100, (cell.offsetTop + cell.offsetHeight / 2) / plane.clientHeight * 100] : [50, 50];
  };
  plane.insertAdjacentHTML('beforeend', routePreviewSvg(routePreview(level(), actions), centre, size));
}
const level = () => chapterMission(LEVELS[levelIndex], activeChapter);
const firstMission = () => isFirstMission(activeChapter, level().id);
const openingMission = () => isOpeningMission(activeChapter, level().id);
const classroom = new Classroom2D();
const twoDimensional = () => true;
const activeBoard = () => classroom;
const firstDirection = () => level().solution.find(action => ['up', 'right', 'down', 'left'].includes(action.type))?.type || 'up';
const editorActions = () => firstMission() ? [firstDirection()] : openingMission() ? ['up', 'down', 'left', 'right'] : [...availableActions(level(), state), ...(level().loops ? [LOOP] : [])];
const currentGuideStep = () => guideStep({ chapter: activeChapter, missionId: level().id, blockCount: loopCardCount(program), running, won: state.won, dismissed: guideDismissed, target: missionBlockTarget(level()) });
const labels = { loop: ['Repeat', 'Tekrarla'], up: ['Forward', 'İleri'], right: ['Robot’s right', 'Robotun sağı'], down: ['Backward', 'Geri'], left: ['Robot’s left', 'Robotun solu'], forward: ['Forward', 'İlerle'], turnRight: ['Turn right', 'Sağa dön'], turnLeft: ['Turn left', 'Sola dön'], collect: ['Collect crystal', 'Kristali topla'], press: ['Press button', 'Düğmeye bas'], launch: ['Launch', 'Fırlat'] };
const disabled = () => running ? 'disabled' : '';
const compassLabels = { up: ['Up', 'Yukarı'], down: ['Down', 'Aşağı'], left: ['Left', 'Sol'], right: ['Right', 'Sağ'] };
const actionLabel = action => localized((isBoardChapter(activeChapter) ? compassLabels[action] : null) || labels[action] || [action, action]);
const announce = message => { const live = document.querySelector('#live-status'); if (live) live.textContent = message; };
const esc = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
function soundIcon() { return `<span class="sound-note ${sound?'':'is-muted'}" aria-hidden="true">♫</span>`; }
function sceneHTML() { return `<div class="scene-host game-scene classroom-scene" role="group" aria-label="${text('2D adventure puzzle', '2D macera bulmacası')}"></div>`; }
function toolbox() {
  return `<section class="puzzle-toolbox" data-puzzle-trash aria-labelledby="palette-title" aria-description="${text('Drop blocks here to delete them', 'Blokları silmek için buraya bırak')}."><h2 id="palette-title">${text('BLOCKS', 'BLOKLAR')}</h2><div class="block-palette">${editorActions().map(type => `<button class="code-block palette-block puzzle-palette-card ${type}" draggable="${!running}" data-add="${type}" ${disabled()} aria-label="${esc(text('Add', 'Ekle:') + ' ' + actionLabel(type))}">${icon(type)}<span>${actionLabel(type)}</span></button>`).join('')}</div><div class="puzzle-trash-overlay" aria-hidden="true"><svg class="trash-can" viewBox="0 0 64 76"><g class="trash-lid"><rect x="6" y="12" width="52" height="9" rx="4.5"/><rect x="23" y="5" width="18" height="9" rx="4"/></g><path class="trash-body" d="M11 25h42l-4.2 42.5a6 6 0 0 1-6 5.5H21.2a6 6 0 0 1-6-5.5Z"/><path class="trash-ribs" d="M25 34v30M32 34v30M39 34v30"/></svg><span>${text('Drop to delete', 'Silmek için bırak')}</span></div></section>`;
}
function programBudgetMarkup() {
  const placed = loopCardCount(program), target = missionBlockTarget(level());
  const guidance = text(
    `Target for 3 stars: ${target} coding block${target === 1 ? '' : 's'}. 1–4 extra blocks: 2 stars. 5 or more extra: 1 star.`,
    `3 yıldız hedefi: ${target} kod bloğu. 1–4 fazla blok: 2 yıldız. 5 veya daha fazla: 1 yıldız.`
  );
  const label = text(`${placed} connected blocks; target ${target} for 3 stars.`, `${placed} bağlı blok; 3 yıldız için hedef ${target}.`);
  return `<span class="program-budget${placed > target ? ' is-over-target' : ''}" role="status" aria-live="polite" aria-atomic="true" title="${esc(guidance)}" aria-label="${esc(label)}">${placed} / ${target} ${text(target === 1 ? 'block' : 'blocks', 'blok')}</span>`;
}
const routePart = block => block.type === 'repeat' ? `${actionLabel(LOOP)} ${block.count} × (${block.body.map(routePart).join(', ')})` : `${actionLabel(block.type)}${isDirectionBlock(block.type) && directionBlockCount(block) > 1 ? ` × ${directionBlockCount(block)}` : ''}`;
const targetRouteLabel = () => missionTargetProgram(level()).map(routePart).join(' → ');
function syncPuzzle(next) { puzzleWorkspace = next; program = next.connected; }
function resetPuzzle(blocks = []) { loopOpen = false; syncPuzzle(createPuzzleWorkspace(blocks)); }
function puzzleKey(stackId, index) { return stackId === CONNECTED_STACK ? String(index) : `${stackId}/${index}`; }
function puzzleBlockAtKey(key) {
  const parts = key.split('/');
  return parts.length === 1 ? program[Number(parts[0])] : puzzleStackBlocks(puzzleWorkspace, parts[0])?.[Number(parts[1])];
}
function directionCountControls(block, key) {
  const count = directionBlockCount(block), label = actionLabel(block.type);
  return `<div class="direction-count" role="group" aria-label="${esc(text(`${label} repetitions`, `${label} tekrar sayısı`))}"><button data-direction-count="${key}:-1" aria-label="${esc(text(`Decrease ${label} count, block ${key}`, `${label} sayısını azalt, blok ${key}`))}" ${running || count <= 1 ? 'disabled' : ''}>−</button><output aria-label="${esc(text('Repetitions', 'Tekrar sayısı'))}">${count}</output><button data-direction-count="${key}:1" aria-label="${esc(text(`Increase ${label} count, block ${key}`, `${label} sayısını artır, blok ${key}`))}" ${running || count >= MAX_DIRECTION_COUNT ? 'disabled' : ''}>+</button></div>`;
}
// The Repeat block's top: "Repeat [−] 3 [+]", like Scratch but with + and − instead of typing.
function loopCard(block, stackId, index, key) {
  const count = block.count ?? LOOP_MIN, label = actionLabel(LOOP);
  return `<div class="puzzle-card program-item loop" data-puzzle-stack="${stackId}" data-puzzle-index="${index}" data-key="${key}" draggable="${!running}" role="listitem" aria-label="${esc(text(`${label} ${count} times`, `${count} kez ${label}`))}"><span class="block-number">${index + 1}</span><span class="puzzle-command">${icon(LOOP)}<span class="command-text">${esc(label)}</span></span><div class="loop-count" role="group" aria-label="${esc(text('How many times', 'Kaç kez'))}"><button data-loop-count="${key}:-1" aria-label="${esc(text('Fewer times', 'Daha az'))}" ${running || count <= LOOP_MIN ? 'disabled' : ''}>−</button><output>${count}</output><button data-loop-count="${key}:1" aria-label="${esc(text('More times', 'Daha çok'))}" ${running || count >= LOOP_MAX ? 'disabled' : ''}>+</button></div></div>`;
}
function renderPuzzleCards(blocks, stackId = CONNECTED_STACK, firstIndex = 0) {
  // Cards between a Repeat's top and bottom are drawn inside its C.
  const whole = puzzleStackBlocks(puzzleWorkspace, stackId);
  let depth = whole && whole[firstIndex] === blocks[0] ? loopDepthAt(whole, firstIndex) : 0;
  return blocks.map((block, offset) => {
    const index = firstIndex + offset, key = puzzleKey(stackId, index);
    if (block.type === LOOP) { depth++; return loopCard(block, stackId, index, key); }
    if (block.type === LOOP_END) {
      depth = Math.max(0, depth - 1);
      const open = loopOpen && stackId === CONNECTED_STACK && index === program.length - 1;
      // An empty Repeat shows a dashed slot inside its C: where the first block goes.
      const empty = (offset > 0 ? blocks[offset - 1] : whole?.[index - 1])?.type === LOOP;
      // Its matching Repeat (no Repeat inside a Repeat): the nearest one above.
      const stack = whole || blocks, at = whole ? index : offset;
      const start = stack.slice(0, at).map(block => block.type).lastIndexOf(LOOP), startKey = puzzleKey(stackId, start + (whole ? 0 : firstIndex));
      return `<div class="puzzle-card program-item loop-end${open ? ' is-open' : ''}${empty ? ' is-empty' : ''}" data-puzzle-stack="${stackId}" data-puzzle-index="${index}" data-key="${key}" role="listitem" aria-label="${esc(text('End of Repeat', 'Tekrarla sonu'))}">${empty ? `<span class="loop-slot">${text('Put a block here', 'Bloğu buraya koy')}</span>` : ''}<span class="loop-end-arrow" aria-hidden="true">${icon(LOOP)}</span>${start >= 0 ? `<button class="block-delete" data-remove="${startKey}" aria-label="${text('Remove Repeat', 'Tekrarla’yı sil')}" ${disabled()}>×</button>` : ''}${open ? `<button class="loop-done" data-loop-done aria-label="${esc(text('Done: new blocks go below the Repeat', 'Tamam: yeni bloklar Tekrarla’nın altına gelir'))}" ${disabled()}>✓</button>` : ''}</div>`;
    }
    const counted = isDirectionBlock(block.type) && directionCountsAvailable(level());
    const count = counted ? directionBlockCount(block) : 1;
    return `<div class="puzzle-card program-item ${block.type}${counted ? ' has-direction-count' : ''}${depth > 0 ? ' in-loop' : ''}" data-puzzle-stack="${stackId}" data-puzzle-index="${index}" data-key="${key}" draggable="${!running}" role="listitem" aria-label="${esc(actionLabel(block.type))}"><span class="block-number">${index + 1}</span><span class="puzzle-command">${icon(block.type)}<span class="command-text">${esc(actionLabel(block.type))}${counted ? `<small>${count} ${text(count === 1 ? 'time' : 'times', 'kez')}</small>` : ''}</span></span>${counted ? directionCountControls(block, key) : ''}<button class="block-delete" data-remove="${key}" aria-label="${text('Remove block', 'Bloğu sil')} ${key}" ${disabled()}>×</button></div>`;
  }).join('');
}
function workspace() {
  const stacks = puzzleStacks(puzzleWorkspace), { x, y, height, width, startHeight } = PUZZLE_GEOMETRY;
  const planeHeight = Math.max(360, ...stacks.map(stack => stack.y + (stack.blocks.length + 1) * height));
  const planeWidth = Math.max(340, ...stacks.map(stack => stack.x + width + 30));
  return `<section class="puzzle-editor" aria-labelledby="program-title"><div class="puzzle-heading"><h2 id="program-title">${text('PROGRAM', 'PROGRAM')}</h2>${programBudgetMarkup()}<button class="program-clear" type="button" data-action="clear" title="${text('Start over', 'Baştan başla')}" aria-label="${text('Start over', 'Baştan başla')}"><span class="program-clear-icon" aria-hidden="true">↺</span><span class="program-clear-label" aria-hidden="true">${text('Start over', 'Baştan başla')}</span></button></div>${guideMarkup(currentGuideStep(), lang, firstDirection())}<div class="puzzle-body">${toolbox()}<div class="puzzle-canvas program-scroll" id="program-area" data-mission="${activeChapter}:${level().id}" role="region" aria-label="${text('Puzzle programming workspace. Connect blocks below Start to run them.', 'Bulmaca kodlama alanı. Çalıştırmak için blokları Başla altına bağla.')}" tabindex="0"><div class="puzzle-plane" style="min-width:${planeWidth}px;min-height:max(100%,${planeHeight}px)"><button class="puzzle-start start-block" style="left:${x}px;top:${y}px" data-connector="start" data-action="${running ? 'stop' : 'run'}" aria-label="${text(running ? 'Stop program' : 'Start program', running ? 'Programı durdur' : 'Programı başlat')}">${icon(running ? 'pause' : 'play')}<span>${text(running ? 'Stop' : 'Start', running ? 'Durdur' : 'Başla')}</span><span class="puzzle-fixed" aria-hidden="true">⌖</span></button>${stacks.map(stack => `<div class="puzzle-stack ${stack.id === CONNECTED_STACK ? 'puzzle-connected' : 'puzzle-detached'}" data-stack-id="${stack.id}" style="left:${stack.x}px;top:${stack.y}px" role="list" aria-label="${text(stack.id === CONNECTED_STACK ? 'Connected program' : 'Detached blocks, not run', stack.id === CONNECTED_STACK ? 'Bağlı program' : 'Ayrı bloklar, çalıştırılmaz')}">${renderPuzzleCards(stack.blocks, stack.id)}</div>`).join('')}${!program.length ? `<div class="first-block-slot puzzle-empty-slot" style="left:${x}px;top:${y + startHeight}px" aria-hidden="true">${text('Snap a block here', 'Bir bloğu buraya bağla')}</div>` : ''}<span class="puzzle-canvas-note">${text('Only blocks joined to Start will run.', 'Yalnızca Başla’ya bağlı bloklar çalışır.')}</span></div></div></div></section>`;
}
function objectiveHud() { const crystals = state.crystals?.length || 0; const required = level().crystals?.length ?? level().grid.flatMap(row => [...row]).filter(tile => tile === 'C').length; const fragments = state.items?.length || 0; return `<div class="mission-hud">${required ? `<span class="hud-chip">💎 ${crystals} / ${required}</span>` : ''}${level().world >= 5 ? `<span class="hud-chip">🔑 ${(state.keys || []).length}</span>` : ''}${level().world >= 6 ? `<span class="hud-chip">🛰️ ${fragments}</span>` : ''}</div>`; }
function boardHTML() { return `<div class="scene-wrap">${sceneHTML()}<div class="scene-topline">${objectiveHud()}</div></div>`; }
const feedbackText = () => ({ ready: text('Ready, explorer? Build a route for KAŞİF.', 'Hazır mısın kâşif? KAŞİF için bir rota oluştur.'), running: text('KAŞİF is following your algorithm…', 'KAŞİF algoritmanı uyguluyor…'), move: text('Driving to the next square…', 'Sonraki kareye sürüyor…'), press: text('Button pressed! KAŞİF is celebrating.', 'Düğmeye basıldı! KAŞİF kutluyor.'), button: text('Button pressed! KAŞİF is celebrating.', 'Düğmeye basıldı! KAŞİF kutluyor.'), turn: text('KAŞİF is turning to face the route.', 'KAŞİF rotaya doğru dönüyor.'), stopped: text('Paused — press the yellow Start block to start again.', 'Durduruldu — yeniden başlamak için sarı Başla bloğuna bas.'), wall: text('An obstacle! KAŞİF tips back, then gets up. Try another direction.', 'Bir engel var! KAŞİF devrilip kalkıyor. Başka bir yön dene.'), energy: text('Out of energy! KAŞİF is asleep. Reach the battery to recharge.', 'Enerji bitti! KAŞİF uykuya daldı. Şarj olmak için pile ulaş.'), collect: text('There is no crystal here. Drive onto a crystal, then collect it.', 'Burada kristal yok. Kristalin üzerine sür, sonra kristali topla.'), door: text('The door is locked. Find its key first.', 'Kapı kilitli. Önce anahtarını bul.'), items: text('This door needs another key or item.', 'Bu kapı başka bir anahtar veya eşya istiyor.'), sequence: text('Follow the mission order to continue.', 'Devam etmek için görev sırasını izle.'), crystal: text('Crystal collected! KAŞİF is glowing with joy.', 'Kristal toplandı! KAŞİF sevinçle parlıyor.'), battery: text('Recharge complete — keep driving!', 'Şarj tamamlandı — sürmeye devam!'), key: text('Key collected. A matching door can open now.', 'Anahtar toplandı. Eşleşen kapı artık açılabilir.'), component: text('Rocket component secured!', 'Roket parçası alındı!'), fragment: text('Launch-code fragment collected.', 'Fırlatma kodu parçası toplandı.'), goal: text('Destination reached. KAŞİF is checking the final objectives.', 'Hedefe ulaşıldı. KAŞİF son hedefleri kontrol ediyor.'), launchReady: text('KEŞFET-1 is ready. Add LAUNCH to finish.', 'KEŞFET-1 hazır. Bitirmek için FIRLAT ekle.'), launch: text('Liftoff! KAŞİF is launching KEŞFET-1.', 'Fırlatma! KAŞİF KEŞFET-1’i uzaya gönderiyor.'), incomplete: text('Almost there — follow the mission objectives.', 'Az kaldı — görev hedeflerini takip et.'), needThree: text('Almost! Get all 3 stars to finish this mission.', 'Az kaldı! Bu görevi bitirmek için 3 yıldızın hepsini topla.'), success: text('Mission complete — KAŞİF is proud of you!', 'Görev tamamlandı — KAŞİF seninle gurur duyuyor!'), demo: text('Watch the example, then try your own route.', 'Örneği izle, sonra kendi rotanı dene.'), limit: text('Your program is full — remove a command to add another.', 'Programın dolu — yeni komut için birini sil.'), invalid: text('Try changing that command and run again.', 'Bu komutu değiştirip yeniden çalıştır.'), loop: text('Put at least one block inside each Repeat (a Repeat cannot go inside another).', 'Her Tekrarla’nın içine en az bir blok koy (bir Tekrarla başka bir Tekrarla’nın içine giremez).') }[feedback] || feedback);
function renderGame() {
  const mission = level();
  return `<main class="play-page puzzle-mode play-chapter-${activeChapter} play-world-${mission.world}${twoDimensional() ? ' two-d-mission' : ''}${firstMission() ? ' first-mission' : ''}${openingMission() ? ' opening-mission' : ''}"><header class="play-header"><div class="play-brand">${brandMarkup()}</div><div class="play-tools"><button data-action="sound" aria-label="${text(sound ? 'Turn sound off' : 'Turn sound on', sound ? 'Sesi kapat' : 'Sesi aç')}" aria-pressed="${sound}">${soundIcon()}</button></div></header><div class="play-layout">${workspace()}<section class="play-stage" aria-label="${text('Adventure board', 'Macera tahtası')}">${boardHTML()}<p id="robot-feedback" class="mission-feedback puzzle-feedback" role="status" hidden></p></section></div>${hintOpen ? `<aside class="puzzle-hint"><button class="puzzle-hint-close" data-action="hint" aria-label="${text('Close hint', 'İpucunu kapat')}">×</button><h2>${text('A route to try', 'Deneyebileceğin bir rota')}</h2><p>${esc(targetRouteLabel())}</p><button class="secondary" data-action="demo" ${disabled()}>${icon('play')}${text('Show me', 'Bana göster')}</button></aside>` : ''}</main>`;
}
function render({ preserveCanvas = true } = {}) {
  const oldCanvas = app.querySelector('.puzzle-canvas');
  const canvasScroll = preserveCanvas && oldCanvas?.dataset.mission === `${activeChapter}:${level().id}`
    ? { top: oldCanvas.scrollTop, left: oldCanvas.scrollLeft } : null;
  disposeGuide(); disposePuzzle(); disposeRoad();
  activeBoard().setReducedMotion(reducedRobotMotion);
  document.documentElement.lang = lang;
  document.documentElement.dataset.rtl = 'false';
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.sceneryMotion = reducedRobotMotion ? 'off' : 'on';
  document.documentElement.dataset.view = view;
  app.innerHTML = renderGame();
  const sceneHost = document.querySelector('.scene-host');
  if (sceneHost) activeBoard().attach(sceneHost, { mode: view, level: level(), state, theme, lang });
  updateBoard();
  disposeRoad = alignMissionRoad(app);
  updateRunAvailability();
  if (canvasScroll) app.querySelector('.puzzle-canvas')?.scrollTo(canvasScroll);
  disposeGuide = mountFirstMissionGuide(app, firstDirection());
  queueMicrotask(updateCoach);
  queueMicrotask(paintRoutePreview);
  disposePuzzle = mountPuzzleInteractions(app, {
    getWorkspace: () => puzzleWorkspace,
    enabled: () => !running,
    renderGhost: source => renderPuzzleCards(source.kind === 'palette' ? (source.type === LOOP ? newLoop() : [{ type: source.type }]) : (blocks => blocks.slice(source.index, source.index + carriedLength(blocks, source.index)))(puzzleStackBlocks(puzzleWorkspace, source.stackId)), source.stackId || CONNECTED_STACK, source.index || 0),
    onDrop: (source, destination) => {
      const next = movePuzzleStack(puzzleWorkspace, source, destination, { maxBlocks: MAX_BLOCKS, allowedTypes: editorActions() });
      if (next !== puzzleWorkspace) { syncPuzzle(next); editProgram(); }
    }
  });
}
function updateRunAvailability() {
  const ready = activeBoard().status === 'ready';
  document.querySelectorAll('[data-action="run"]').forEach(button => { button.disabled = !ready || !program.length; });
  document.querySelectorAll('[data-action="demo"], [data-action="menu-demo"]').forEach(button => { button.disabled = !ready || running; });
}
function updateBoard(animate = false, direction) {
  const repeatStatus = document.querySelector('#repeat-status');
  if (repeatStatus && running) repeatStatus.textContent = `${activeIteration} / ${repeatCount}`;
  const board = document.querySelector('.game-scene');
  if (!board) return;
  activeBoard().setState(state, animate, direction);
  const scene = text('2D adventure board', '2D macera tahtası');
  board.setAttribute('aria-label', text(`${scene}. KAŞİF at row ${state.row + 1}, column ${state.col + 1}; energy ${state.energy ?? 'unlimited'}`, `${scene}. KAŞİF ${state.row + 1}. satır, ${state.col + 1}. sütunda; enerji ${state.energy ?? 'sınırsız'}`));
  document.querySelectorAll('.program-item').forEach(el => el.classList.toggle('executing', el.dataset.puzzleStack === CONNECTED_STACK && el.dataset.key === String(activeBlock)));
  // On the quiz, the chosen card lights the block being run.
  document.querySelectorAll('.quiz-option.is-chosen .quiz-block').forEach((el, n) => el.classList.toggle('executing', running && n === activeBlock));
  const message = document.querySelector('#robot-feedback');
  if (message) { message.hidden = !state.error && !['incomplete','invalid','limit','launchReady'].includes(feedback); message.textContent = message.hidden ? '' : feedbackText(); }
  const hud = document.querySelector('.scene-topline');
  if (hud && view === 'game') hud.querySelector('.mission-hud')?.replaceWith(document.createRange().createContextualFragment(objectiveHud()));
}
function cancelRun() { clearVictory(); runId++; running = false; motionBudget.setRunning(false); activeBlock = -1; stepCursor = 0; audio.cancel(); activeBoard().cancelAnimation?.(state); }
function openLevel(index) {
  if (!Number.isInteger(index) || index < 0 || index >= DEMO_MISSIONS.length) return;
  cancelRun(); closeDialog(); demoIndex = index; levelIndex = DEMO_MISSIONS[index]; guideDismissed = false; resetPuzzle(); repeatCount = 1; state = initialState(level()); hintOpen = false; assisted = false; feedback = 'ready'; render({ preserveCanvas: false });
  tellSite('mission', { index, total: DEMO_MISSIONS.length });
}
function resetRobot({ preserveProgram = false } = {}) {
  cancelRun();
  if (openingMission() && !preserveProgram) {
    resetPuzzle(); repeatCount = 1; hintOpen = false; guideDismissed = false;
  }
  state = initialState(level()); feedback = 'ready'; render({ preserveCanvas: preserveProgram || !openingMission() }); audio.play('reset');
}
function editProgram(resetScroll = false) {
  const scrollTop = document.querySelector('#program-area')?.scrollTop ?? 0;
  const scrollLeft = document.querySelector('#program-area')?.scrollLeft ?? 0;
  assisted = false; state = initialState(level()); feedback = 'ready'; activeBlock = -1; stepCursor = 0;
  activeBoard().cancelAnimation?.(state); render({ preserveCanvas: !resetScroll });
  document.querySelector('#program-area')?.scrollTo(resetScroll ? { top: 0, left: 0 } : { top: scrollTop, left: scrollLeft });
  audio.play('block');
}
function addBlock(type) {
  if (running || !editorActions().includes(type)) return;
  if (puzzleBlockCount(puzzleWorkspace) >= MAX_BLOCKS) { feedback = 'limit'; updateBoard(); return; }
  const intoEmptyLoop = type !== LOOP && program.at(-1)?.type === LOOP_END && (loopOpen || program.at(-2)?.type === LOOP);
  if (type === LOOP) loopOpen = true;
  syncPuzzle(movePuzzleStack(puzzleWorkspace, { kind: 'palette', type }, { kind: 'connect', stackId: CONNECTED_STACK, index: intoEmptyLoop ? program.length - 1 : program.length }, { maxBlocks: MAX_BLOCKS, allowedTypes: editorActions() }));
  editProgram();
  const area = document.querySelector('#program-area');
  const card = area?.querySelector('.puzzle-connected .puzzle-card:last-child');
  if (area && card) area.scrollTop = scrollTopForBlock(card.getBoundingClientRect(), area.getBoundingClientRect(), area.scrollTop);
}
// timeline accurate without making the command loop difficult to follow.
const PICKUP_EVENTS = new Set(['crystal', 'battery', 'key', 'component', 'fragment']);
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
function eventCue(event) { return ({ move: 'move', button: 'press', turn: 'move', crystal: 'crystal', battery: 'battery', key: 'key', door: 'unlock', component: 'component', fragment: 'fragment', launch: 'launch', goal: 'success' }[event]); }
function actionDuration(action) {
  if (state.error) return IMPACT_MS;
  if (state.event === 'launch') return LAUNCH_MS;
  const moving = ['up', 'right', 'down', 'left', 'forward'].includes(action);
  if (state.won) return (moving ? MOVE_MS : 0) + WIN_MS;
  if (state.event === 'button') return PRESS_MS;
  if (PICKUP_EVENTS.has(state.event)) return (moving ? MOVE_MS : 0) + PICKUP_MS;
  return moving ? MOVE_MS + 30 : TURN_MS;
}
function playActionSound(action) {
  const moving = ['up', 'right', 'down', 'left', 'forward'].includes(action);
  if (state.error) { audio.play(['wall','door','button','invalid','collect'].includes(state.error) ? 'bump' : 'error'); return; }
  if (moving) audio.play('move');
  const cue = eventCue(state.event);
  if (cue && cue !== 'move') audio.play(cue);
  else if (!moving && state.event === 'turn') audio.play('turn');
}
async function runProgram(demo = false) {
  if (running || !program.length || activeBoard().status !== 'ready') return;
  let instructions;
  let compiled;
  try { compiled = loopProgram(program); instructions = expandProgram(level(), compiled.program, repeatCount); }
  catch (error) { feedback = String(error?.message).startsWith('loop-') ? 'loop' : 'invalid'; updateBoard(); return; }
  if (firstMission()) guideDismissed = true;
  const id = ++runId;
  activeIteration = 1; running = true; motionBudget.setRunning(true); state = initialState(level()); activeBlock = -1; stepCursor = 0;
  feedback = demo ? 'demo' : 'running'; render(); audio.play('run');
  await delay(300);
  for (const action of instructions) {
    if (id !== runId) return;
    activeBlock = compiled.keys.get(String(action.key)) ?? action.key ?? action.index; activeIteration = action.iteration;
    updateBoard();
    const current = document.querySelector('.program-item.executing');
    const shelf = document.querySelector('.program-scroll');
    if (current && shelf) {
      const blockRect = current.getBoundingClientRect(), shelfRect = shelf.getBoundingClientRect();
      const top = scrollTopForBlock(blockRect, shelfRect, shelf.scrollTop);
      if (top !== shelf.scrollTop) shelf.scrollTo({ top, behavior: 'smooth' });
    }
    state = step(level(), state, action.type);
    feedback = state.event === 'ready' ? 'launchReady' : state.event || state.error || feedback;
    updateBoard(true, action.type);
    playActionSound(action.type);
    await delay(actionDuration(action.type));
    if (id !== runId) return;
    if (state.error || state.won) break;
  }
  running = false; motionBudget.setRunning(false); activeBlock = -1;
  const score = state.won && !demo ? scoreRun(level(), state, loopCardCount(program)) : 0;
  const bestBefore = state.won && !demo ? demoStars[demoIndex] || 0 : 0;
  if (state.won && !demo && score < 3 && bestBefore < 3 && needsThreeStars()) {
    // A learning mission: KAŞİF made it, but the mission only counts with all three stars.
    feedback = 'needThree';
    render(); announce(feedbackText()); showTryForThree(score, state);
  } else if (state.won && !demo) {
    feedback = 'success';
    const previousStars = demoStars[demoIndex] || 0;
    demoStars[demoIndex] = Math.max(previousStars, score);
    tellSite('complete', { index: demoIndex, stars: demoStars[demoIndex], total: DEMO_MISSIONS.length });
    render(); showSuccess(score, previousStars);
  } else if (state.won && demo) {
    feedback = 'demo'; render(); announce(text('Demo complete — now try your own route.', 'Demo tamamlandı — şimdi kendi rotanı dene.'));
  } else {
    if (!state.error && state.event !== 'ready') feedback = 'incomplete';
    render(); announce(feedbackText());
  }
}
function closeDialog() { clearVictory(); const dialog = document.querySelector('dialog'); if (dialog) { dialog.close(); dialog.remove(); queueMicrotask(updateCoach); } if (dialogReturnFocus?.isConnected) dialogReturnFocus.focus({ preventScroll: true }); dialogReturnFocus = null; }
function showDialog(content) { closeDialog(); dialogReturnFocus = document.activeElement; const dialog = document.createElement('dialog'); dialog.className = 'game-dialog'; dialog.innerHTML = content; const heading = dialog.querySelector('h2'); if (heading) { heading.id = 'dialog-title'; dialog.setAttribute('aria-labelledby', 'dialog-title'); } document.body.append(dialog); dialog.addEventListener('click', e => { const final = dialog.classList.contains('demo-end-dialog'); if (e.target === dialog && !final) closeDialog(); const action = e.target.closest('[data-dialog]')?.dataset.dialog; if (action === 'close') closeDialog(); if (action === 'back' || action === 'download') { e.preventDefault(); leaveDemo(action); } if (action === 'again') { closeDialog(); assisted = false; resetRobot({ preserveProgram: true }); } }); dialog.addEventListener('cancel', e => { e.preventDefault(); if (!dialog.classList.contains('demo-end-dialog')) closeDialog(); }); dialog.showModal(); updateCoach(); }
// As in the game, the first three missions of the chapter only count with all three stars.
const needsThreeStars = () => requiresThreeStars(levelIndex);
/** KAŞİF reached the goal with fewer than three stars on a learning mission: show why and try again. */
function showTryForThree(score, finalState) {
  const total = level().grid.join('').split('C').length - 1;
  const missedCrystals = (finalState.crystals?.length || 0) < total;
  const target = missionBlockTarget(level()), used = loopCardCount(program);
  const why = missedCrystals
    ? text('KAŞİF reached the goal, but some crystals were left behind. Collect every crystal on the way!', 'KAŞİF hedefe ulaştı ama bazı kristaller geride kaldı. Yoldaki bütün kristalleri topla!')
    : level().loops && target < used
      ? text(`KAŞİF made it, but with ${used} blocks. A Repeat can do the same with only ${target}. Can you find the shorter way?`, `KAŞİF başardı ama ${used} blokla. Bir Tekrarla aynısını sadece ${target} blokla yapabilir. Daha kısa yolu bulabilir misin?`)
      : text(`KAŞİF made it, but with ${used} blocks. It can be done with only ${target}. Can you find the shorter way?`, `KAŞİF başardı ama ${used} blokla. Bu görev sadece ${target} blokla yapılabilir. Daha kısa yolu bulabilir misin?`);
  const starRow = [1, 2, 3].map(n => icon('star', n <= score ? 'earned is-collected' : '')).join('');
  showDialog(`<div class="success-stars" aria-label="${text(`${score} of 3 stars`, `3 yıldızdan ${score}`)}">${starRow}</div><span class="eyebrow">${text('ALMOST THERE!', 'AZ KALDI!')}</span><h2>${text('Get all 3 stars to finish this mission', 'Bu görevi bitirmek için 3 yıldızın hepsini topla')}</h2><div class="three-star-coach"><img src="../assets/level-one-robot.webp" alt=""><p>${why}</p></div><button class="primary dialog-primary" data-dialog="again">${icon('play')}${text('Try again', 'Tekrar dene')}</button>`);
  document.querySelector('dialog[open]')?.classList.add('three-star-dialog');
}
/** The demo's last box: the stars won, then only two ways on: back to the site, or the download. */
function showSuccess(score, previous = 0) {
  const stars = Math.max(score, previous);
  const starRow = [1, 2, 3].map(n => icon('star', n <= stars ? 'earned is-new' : '')).join('');
  showDialog(`<div class="success-stars" aria-label="${text(`${stars} of 3 stars`, `3 yıldızdan ${stars}`)}">${starRow}</div><span class="eyebrow">${text('DEMO COMPLETE', 'DEMO TAMAMLANDI')}</span><h2>${text('Brilliant work, explorer!', 'Harika iş, kâşif!')}</h2><p class="demo-end-text">${text('The full adventure has 45 missions on Earth, Mars and Neptune. Get the app to keep exploring!', 'Maceranın tamamında Dünya, Mars ve Neptün’de 45 görev var. Keşfetmeye devam etmek için uygulamayı indir!')}</p><div class="demo-end-choices"><a class="demo-end-back" href="${SITE_URL}" target="_top" data-dialog="back"><span aria-hidden="true">←</span><span>${text('Back to the site', 'Siteye dön')}</span></a><a class="demo-end-download" href="${DOWNLOAD_URL}" target="_top" data-dialog="download"><span aria-hidden="true">📲</span><span>${text('Download the app', 'Uygulamayı indir')}</span></a></div>`);
  const dialog = document.querySelector('dialog[open]');
  dialog?.classList.add('demo-end-dialog');
  dialog?.querySelector('.demo-end-download')?.focus({ preventScroll: true });
  const stopConfetti = mountVictoryCelebration(dialog, { reducedMotion: reducedRobotMotion });
  audio.play('complete');
  disposeVictory = () => { stopConfetti(); audio.cancel(); };
}
/** Leaves the finished demo. In the website's frame the site scrolls (to its top, or to the
    download section) and the demo starts over behind it; opened on its own, the page goes there. */
function leaveDemo(where) {
  if (!embedded) { location.href = where === 'download' ? DOWNLOAD_URL : SITE_URL; return; }
  tellSite(where);
  demoStars = DEMO_MISSIONS.map(() => 0);
  openLevel(0);
}

// ---- Input: the game's click and key handling, for the play screen only ------------
app.addEventListener('click', e => {
  const target = e.target.closest('button,a');
  if (!target || target.disabled) return;
  if (target.hasAttribute('data-level')) { e.preventDefault(); openLevel(Number(target.dataset.level)); return; }
  if (target.hasAttribute('data-add')) { addBlock(target.dataset.add); return; }
  if (target.hasAttribute('data-connect') && !running) { const next = movePuzzleStack(puzzleWorkspace, { kind: 'stack', stackId: target.dataset.connect, index: 0 }, { kind: 'connect', stackId: CONNECTED_STACK, index: program.length }); if (next !== puzzleWorkspace) { syncPuzzle(next); editProgram(); } return; }
  if (target.hasAttribute('data-direction-count') && !running && directionCountsAvailable(level())) {
    const [key, change] = target.dataset.directionCount.split(':'), delta = Number(change);
    const block = puzzleBlockAtKey(key);
    if (!block || !isDirectionBlock(block.type) || ![-1, 1].includes(delta)) return;
    const next = Math.max(1, Math.min(MAX_DIRECTION_COUNT, directionBlockCount(block) + delta));
    if (next === directionBlockCount(block)) return;
    block.count = next; editProgram();
    const preferred = document.querySelector(`[data-direction-count="${key}:${delta}"]`);
    const focusTarget = preferred?.disabled ? document.querySelector(`[data-direction-count="${key}:${-delta}"]`) : preferred;
    focusTarget?.focus({ preventScroll: true });
    return;
  }
  if (target.hasAttribute('data-loop-done') && !running) { loopOpen = false; audio.play('block'); render(); return; }
  if (target.hasAttribute('data-loop-count') && !running) {
    const [key, change] = target.dataset.loopCount.split(':'), delta = Number(change);
    const block = puzzleBlockAtKey(key);
    if (!block || block.type !== LOOP || ![-1, 1].includes(delta)) return;
    const next = Math.max(LOOP_MIN, Math.min(LOOP_MAX, (block.count ?? LOOP_MIN) + delta));
    if (next === block.count) return;
    block.count = next; audio.play('block'); editProgram();
    document.querySelector(`[data-loop-count="${key}:${delta}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (target.hasAttribute('data-remove') && !running) {
    const key = target.dataset.remove.split('/');
    syncPuzzle(removePuzzleBlock(puzzleWorkspace, key.length === 1 ? CONNECTED_STACK : key[0], Number(key.at(-1))));
    editProgram(); return;
  }
  switch (target.dataset.action) {
    case 'dismiss-guide': guideDismissed = true; render(); break;
    case 'sound': sound = !sound; audio.setEnabled(sound); try { localStorage.setItem('ck-muted', sound ? '0' : '1'); } catch {} render(); audio.play('on'); break;
    case 'run': runProgram(); break;
    case 'stop': cancelRun(); feedback = 'stopped'; render(); break;
    case 'reset': resetRobot(); break;
    case 'clear': cancelRun(); resetPuzzle(); repeatCount = 1; assisted = false; editProgram(true); break;
    case 'hint': hintOpen = !hintOpen; render(); break;
    case 'demo': if (!running && !firstMission()) { assisted = true; repeatCount = 1; resetPuzzle(flattenLoops(missionTargetProgram(level()))); hintOpen = false; runProgram(true); } break;
  }
});
document.addEventListener('keydown', e => {
  if (running || document.querySelector('dialog[open]') || e.ctrlKey || e.altKey || e.metaKey || e.target.closest('select,input,textarea,button,a')) return;
  const direction = { ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', ArrowLeft: 'left' }[e.key];
  if (direction) { e.preventDefault(); addBlock(direction); }
  if (e.code === 'Space') { e.preventDefault(); runProgram(); }
});

// ---- Messages from the website around the demo --------------------------------------
// The site tells the demo its language and whether it is on screen; off screen, every
// animation and KAŞİF's idle timers rest, so the page around it scrolls freely.
addEventListener('message', e => {
  const data = e.data;
  if (!data || data.source !== 'ck-site') return;
  if (data.type === 'lang' && (data.lang === 'tr' || data.lang === 'en') && data.lang !== lang) { lang = data.lang; if (!running) render(); }
  if (data.type === 'visible') document.documentElement.classList.toggle('demo-resting', !data.visible);
});
matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', e => { reducedRobotMotion = e.matches; if (!running) render(); });

state = initialState(level());
render({ preserveCanvas: false });
tellSite('ready', { total: DEMO_MISSIONS.length });
