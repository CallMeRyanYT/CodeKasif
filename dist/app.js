import { chapterMissionCount, isBoardChapter } from './chapter-config.js';
import { chapterMission, isOpeningMission } from './opening-missions.js';
import { isFirstMission, guideStep, guideMarkup, mountFirstMissionGuide } from './first-mission-guide.js';
import { brandMarkup } from './brand.js';
import { missionCompanionMarkup, missionTip } from './mission-companion.js';
import { missionRoadMarkup, mountMissionRoad } from './mission-road.js';
import { scrollTopForBlock } from './program-layout.js';
import { PUZZLE_GEOMETRY, CONNECTED_STACK, createPuzzleWorkspace, puzzleBlockCount, puzzleStackBlocks, puzzleStacks, movePuzzleStack, removePuzzleBlock, mountPuzzleInteractions } from './puzzle-workspace.js';
import { AmbientMusic } from './ambient.js';
import { mountIllustrations } from './illustration-motion.js';
import { mountTabletSupport } from './tablet.js';
import { mountMotionBudget } from './motion-budget.js';
import { startAppUpdates, appUpdater, mountVersionLabel } from './app-update.js';
import { certificateMarkup, readCertificateName, saveCertificateName } from './certificate.js';
import { LOOP, LOOP_END, LOOP_MIN, LOOP_MAX, loopProgram, flattenLoops, loopCardCount, loopDepthAt, matchingLoopEnd, newLoop, carriedLength } from './loop-blocks.js';
import { storyScene, pendingBeat, readSeen, markSeen, resetSeen, STORY_BOOK } from './story.js';
import { playScene } from './story-player.js';
import { REACTIONS, SCENES, LINES, voicePath } from './story-script.js';
import { CompanionVoice, tipVoicePath } from './companion-voice.js';
import { startBlinking } from './talking-robot.js';
import { Coach } from './coach.js';
import { mountMapTravel, resetPositions } from './map-travel.js';
let disposeIllustrations = () => {};
let disposeGuide = () => {}, guideDismissed = false;
let disposeRoad = () => {};
let reducedRobotMotion = false;
import { icon } from './icons.js';
import { adventureMenu } from './adventure.js';
import { WORLDS } from './levels.js';
import { SoundEffects } from './sounds.js';
import { mountVictoryCelebration } from './victory-celebration.js';
import { Factory3D } from './factory3d.js';
import { Classroom2D } from './classroom2d.js';
import { MOVE_MS, TURN_MS, PICKUP_MS, WIN_MS, LAUNCH_MS, PRESS_MS, IMPACT_MS } from './robot-motion.js';
import { LEVELS, CHAPTERS, MAX_BLOCKS, MAX_DIRECTION_COUNT, isDirectionBlock, directionBlockCount, directionCountsAvailable, programBlockCount, missionTargetProgram, missionBlockTarget, initialState, step, expandProgram, availableActions, normalizeProgress, isUnlocked, completeLevel, scoreRun } from './engine.js';

const app = document.querySelector('#app');
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
let storageAvailable = true;
const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { storageAvailable = false; } };
let lang = read('kesfet-code-language', null);
if (!['en', 'tr'].includes(lang)) { try { lang = localStorage.getItem('kesfet-language') === 'tr' ? 'tr' : 'en'; } catch { lang = 'en'; } }
// Always dark: the game is played in the dark space theme only.
let theme = 'dark';

let sound = read('kesfet-code-sound', true) !== false;
const audio = new SoundEffects({ enabled: sound });
const music = new AmbientMusic();
// Audio starts on the first user gesture when the saved sound setting is on.
app.addEventListener('click',e=>{if(sound && !music.enabled && !e.target.closest('[data-action="sound"]'))music.setEnabled(true);},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)music.stop();else if(music.enabled)music.start();});
// Temporary QA switch: keep this true while the campaign is being tested.
// Set it to false for the release build so chapter and mission locks follow progress.
const DEBUG_UNLOCK_ALL = true;
const canOpenLevel = (index, chapter = activeChapter) => DEBUG_UNLOCK_ALL || isUnlocked(progressOf(chapter), index);
let demoPending = false;
const factory = new Factory3D(status => queueMicrotask(() => {
  if (status === 'ready' && demoPending && view === 'game' && !running) {
    demoPending = false;
    runProgram(true);
  }
  if (status === 'unavailable' && running && !twoDimensional()) { cancelRun(); feedback = 'stopped'; render(); }
  updateRunAvailability();
}));
let progress = normalizeProgress(read('kesfet-code-progress-v2', read('kesfet-code-progress', null)));
// World 2 (Mars) keeps its own stars, so the two worlds never mix.
const MARS_PROGRESS_KEY = 'kesfet-code-progress-mars-v1';
let marsProgress = normalizeProgress(read(MARS_PROGRESS_KEY, null));
// World 3 (ice) too: a fresh save, since the old 3D chapter shared the Explorer's.
const ICE_PROGRESS_KEY = 'kesfet-code-progress-ice-v1';
let iceProgress = normalizeProgress(read(ICE_PROGRESS_KEY, null));
const progressOf = chapter => chapter === 1 ? marsProgress : chapter === 2 ? iceProgress : progress;
function saveProgressOf(chapter, value) {
  if (chapter === 1) { marsProgress = value; save(MARS_PROGRESS_KEY, value); }
  else if (chapter === 2) { iceProgress = value; save(ICE_PROGRESS_KEY, value); }
  else { progress = value; save('kesfet-code-progress-v2', value); }
}
let view = 'menu', levelIndex = 0, selectedChapter = 0, activeChapter = 0, program = [], state = initialState(LEVELS[0]);
let repeatCount = 1, activeIteration = 0;
// A quiz mission (Mars 15): which of the block sets is right? The choice is run on the board.
let quizFor = '', quizChoice = -1, quizMisses = [];
// After a Repeat is added at the end, tapped blocks go inside it until the child taps ✓ on its bottom.
let loopOpen = false;
let puzzleWorkspace = createPuzzleWorkspace(), disposePuzzle = () => {};
// Looping decoration rests while a child is touching the screen or a program runs.
const motionBudget = mountMotionBudget();
let running = false, runId = 0, activeBlock = -1, stepCursor = 0, hintOpen = false, assisted = false, feedback = 'ready';
let dialogReturnFocus = null;
let disposeVictory = () => {};
function clearVictory() { disposeVictory(); disposeVictory = () => {}; }
let menuPage = 'home', mapWorld = 0;
const text = (en, tr) => lang === 'en' ? en : tr;
const localized = pair => pair?.[lang === 'en' ? 0 : 1] ?? '';
// Story: milestone cutscenes wait for the success dialog to close; smaller
// story beats are spoken by KAŞİF when the next mission opens.
let pendingStory = null, pendingLine = null, storyPlaying = false;
const companion = new CompanionVoice({ enabled: () => sound });
// Shows what to tap next on the menus, the map and the success dialog.
const coach = new Coach();
let mapTraveling = false, disposeTravel = () => {};
// Route preview on every Explorer mission: one pointy arrow per step, numbered,
// one colour per run in the same direction (Right ×3 is one colour, then Down ×4
// another), and a red ✖ where KAŞİF would bump.
const BLOCK_COLOURS = ['#ff8a1f', '#16b4cc', '#8b5cf6', '#ec4f8c', '#2fb35f', '#3b82f6', '#e8a800'];
const STEP = { up: [-1, 0], right: [0, 1], down: [1, 0], left: [0, -1] };
function paintFootprints() {
  const board = app.querySelector('.classroom-board');
  board?.querySelectorAll('.footstep').forEach(mark => mark.remove());
  // Only where a new idea is introduced: the first mission.
  if (!board || !(firstMission() || marsTurnMission()) || running || state.won || !program.length) return;
  let actions;
  try { actions = expandProgram(level(), loopProgram(program).program, 1); } catch { return; }
  const tileAt = (row, col) => board.querySelector(`.classroom-tile[data-cell="${row},${col}"]`);
  let sim = initialState(level()), n = 0, run = -1, lastType = null;
  for (const action of actions) {
    const before = sim;
    sim = step(level(), sim, action.type);
    if (action.type !== lastType) { run += 1; lastType = action.type; }
    const colour = BLOCK_COLOURS[run % BLOCK_COLOURS.length];
    if (sim.error) {
      const delta = STEP[action.type] || STEP[before.heading];
      const bump = delta && tileAt(before.row + delta[0], before.col + delta[1]);
      if (bump) { const mark = document.createElement('span'); mark.className = 'footstep is-bump'; mark.textContent = '✖'; mark.style.animationDelay = `${(n + 1) * 70}ms`; bump.append(mark); }
      break;
    }
    if (sim.row === before.row && sim.col === before.col) continue;
    // The crystal stays visible: no arrow is drawn on the goal tile.
    const tile = sim.won ? null : tileAt(sim.row, sim.col);
    if (tile) {
      const mark = document.createElement('span');
      mark.className = 'footstep'; mark.dataset.dir = STEP[action.type] ? action.type : sim.heading;
      mark.style.setProperty('--step-colour', colour); mark.style.animationDelay = `${++n * 70}ms`;
      mark.innerHTML = `<b>${n}</b>`;
      tile.append(mark);
    }
    if (sim.won) break;
  }
}
// Mars mission 1 teaches turning: the hand points at the next block KAŞİF needs
// (turn him to face the road, then Forward), then at Start. It is the one place
// that shows the way, because it is the lesson.
const marsTurnMission = () => view === 'game' && activeChapter === 1 && level().id === 1;
const startTarget = () => app.querySelector('.puzzle-start .icon') ? '.puzzle-start .icon' : '.puzzle-start';
function marsTurnLesson() {
  if (!marsTurnMission() || running || state.won) return null;
  const answer = level().solution;
  if (program.some((block, index) => block.type !== answer[index]?.type)) return null;
  const next = answer[program.length];
  if (!next) return [startTarget(), text('Press Start!', 'Başla’ya bas!'), 'mars-turn-start'];
  const first = !program.some(block => block.type === next.type);
  const say = {
    turnLeft: text('Turn KAŞİF to the road: tap Turn left', 'KAŞİF’i yola çevir: Sola dön’e dokun'),
    turnRight: text('The road turns: tap Turn right', 'Yol dönüyor: Sağa dön’e dokun'),
    forward: first ? text('Now tap Forward', 'Şimdi İlerle’ye dokun') : text('Forward again', 'Yine İlerle')
  }[next.type];
  return [`.palette-block.${next.type}`, say, `mars-turn-${program.length}`];
}
// World 3 mission 1 teaches Repeat and + : once a block is placed, the hand points at + until
// it repeats enough, then at Start. (The tip never says which block to use.)
function repeatLesson() {
  if (view !== 'game' || activeChapter !== 2 || level().id !== 1 || running || state.won) return null;
  const loopAt = program.findIndex(block => block.type === LOOP);
  if (loopAt < 0) return program.length ? null : ['.palette-block.loop', text('Tap Repeat', 'Tekrarla’ya dokun'), 'mars-loop-add'];
  const end = matchingLoopEnd(program, loopAt), count = program[loopAt].count ?? LOOP_MIN;
  if (end === loopAt + 1) return [`[data-puzzle-index="${end}"][data-puzzle-stack="${CONNECTED_STACK}"]`, text('Now put a block inside', 'Şimdi içine bir blok koy'), 'mars-loop-fill'];
  if (count < level().solution.length) return [`[data-loop-count="${loopAt}:1"]`, text(`Tap + (${count})`, `+’ya dokun (${count})`), `mars-loop-plus-${count}`];
  // Aim at Start's ▶ (left), so the hand does not cover the Repeat's number below.
  return [app.querySelector('.puzzle-start .icon') ? '.puzzle-start .icon' : '.puzzle-start', text('Press Start!', 'Başla’ya bas!'), 'mars-loop-start'];
}
function updateCoach() {
  const dialog = document.querySelector('dialog[open]');
  if (storyPlaying || mapTraveling || document.querySelector('.story-stage')) { coach.hide(); return; }
  if (dialog) {
    // After the very first mission, send the child to the map to watch KAŞİF walk on.
    const home = dialog.querySelector('.success-home');
    if (home && activeChapter === 0 && levelIndex === 0) return coach.show(home, text('Tap to see your map!', 'Haritanı görmek için dokun!'), 'home-after-first', { placement: 'below' });
    const certificate = dialog.querySelector('.success-certificate');
    if (certificate) return coach.show(certificate, text('Tap to get your certificate!', 'Sertifikanı almak için dokun!'), 'certificate', { placement: 'below' });
    if (dialog.querySelector('[data-certificate]')) { coach.hide(); return; }
    const next = dialog.querySelector('.success-next');
    if (next) coach.show(next, next.dataset.dialog === 'menu' ? text('Back to the map', 'Haritaya dön') : text('Tap to continue', 'Devam etmek için dokun'), 'continue', { placement: 'below' });
    else coach.hide();
    return;
  }
  if (view !== 'menu') {
    const lesson = repeatLesson() || marsTurnLesson();
    if (lesson) return coach.show(app.querySelector(lesson[0]), lesson[1], lesson[2]);
    coach.hide(); return;
  }
  const fresh = completedCount(0) === 0;
  if (menuPage === 'home' && fresh) return coach.show(app.querySelector('.start-adventure'), text('Tap PLAY!', 'OYUNA BAŞLA’ya dokun!'), 'home');
  if (menuPage === 'chapters' && fresh) return coach.show(app.querySelector('[data-action="choose-path"][data-path="0"]'), text('Start here!', 'Buradan başla!'), 'chapters');
  if (menuPage === 'map' && isBoardChapter(selectedChapter) && completedCount(selectedChapter) < chapterMissionCount(selectedChapter)) {
    const next = resumeLevel(selectedChapter);
    return coach.show(app.querySelector(`.mission-node[data-level="${next}"]`), text(`Tap mission ${next + 1}`, `${next + 1}. göreve dokun`), `map-${next}`);
  }
  coach.hide();
}
const completedCount = chapter => progressOf(chapter).stars.slice(0, chapterMissionCount(chapter)).filter(stars => stars > 0).length;
const pick = list => list[Math.floor(Math.random() * list.length)];
const spoken = id => { const line = LINES[id]; return line && { text: lang === 'tr' ? line.tr : line.en, src: voicePath(id, lang), mood: line.mood, act: line.act }; };
const react = kind => { if (view === 'game' && isBoardChapter(activeChapter)) companion.react(spoken(pick(REACTIONS[kind])), { urgent: kind === 'bump' }); };
function speakMissionOpening() {
  if (view !== 'game' || !isBoardChapter(activeChapter)) return;
  const entries = [];
  // World 3 introduces Repeat: KAŞİF tells about his new trick before the tip.
  if (activeChapter === 2 && level().id === 1) entries.push(spoken('ice-hello'));
  if (pendingLine) {
    const id = storyScene(pendingLine)?.steps.find(step => step.line)?.line;
    if (id) entries.push(spoken(id));
    markSeen(pendingLine); pendingLine = null;
  }
  const tip = missionTip(level(), activeChapter, lang);
  entries.push({ text: tip, src: tipVoicePath(tip, lang), mood: 'happy' });
  companion.say(entries);
}
async function playStory(id) {
  const scene = storyScene(id);
  if (!scene || storyPlaying) return;
  companion.stop();
  storyPlaying = true;
  coach.hide();
  try { await playScene(scene, { lang, voice: sound, reducedMotion: reducedRobotMotion }); markSeen(id); }
  finally { storyPlaying = false; updateCoach(); }
}
function afterStory(next) {
  const id = pendingStory;
  pendingStory = null;
  if (!id) { next(); return; }
  closeDialog();
  playStory(id).then(next);
}
const level = () => chapterMission(LEVELS[levelIndex], activeChapter);
const firstMission = () => isFirstMission(activeChapter, level().id);
const openingMission = () => isOpeningMission(activeChapter, level().id);
const classroom = new Classroom2D();
const twoDimensional = () => view === 'game' && isBoardChapter(activeChapter);
const activeBoard = () => twoDimensional() ? classroom : factory;
// Mission 1's direction comes from its route (Code.org puzzle 2 goes right).
const firstDirection = () => level().solution.find(action => ['up', 'right', 'down', 'left'].includes(action.type))?.type || 'up';
const editorActions = () => firstMission() ? [firstDirection()] : openingMission() ? ['up', 'down', 'left', 'right'] : [...availableActions(level(), state), ...(level().loops ? [LOOP] : [])];
const currentGuideStep = () => guideStep({ chapter: activeChapter, missionId: level().id, blockCount: loopCardCount(program), running, won: state.won, dismissed: guideDismissed, target: missionBlockTarget(level()) });
const labels = { loop: ['Repeat', 'Tekrarla'], up: ['Forward', 'İleri'], right: ['Robot’s right', 'Robotun sağı'], down: ['Backward', 'Geri'], left: ['Robot’s left', 'Robotun solu'], forward: ['Forward', 'İlerle'], turnRight: ['Turn right', 'Sağa dön'], turnLeft: ['Turn left', 'Sola dön'], collect: ['Collect crystal', 'Kristali topla'], press: ['Press button', 'Düğmeye bas'], launch: ['Launch', 'Fırlat'] };
const disabled = () => running ? 'disabled' : '';
const compassLabels = { up: ['Up', 'Yukarı'], down: ['Down', 'Aşağı'], left: ['Left', 'Sol'], right: ['Right', 'Sağ'] };
const actionLabel = action => localized((isBoardChapter(activeChapter) ? compassLabels[action] : null) || labels[action] || [action, action]);
const resumeLevel = (chapter = activeChapter) => {
  const count = chapterMissionCount(chapter);
  const next = progressOf(chapter).stars.slice(0, count).findIndex(stars => !stars);
  return next < 0 ? count - 1 : next;
};
const announce = message => { const live = document.querySelector('#live-status'); if (live) live.textContent = message; };
const esc = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

function soundIcon() { return `<span class="sound-note ${sound?'':'is-muted'}" aria-hidden="true">♫</span>`; }
function header() { return `<header class="site-header"><a class="brand" href="#" data-action="menu"><img src="/assets/kesfet-lab.webp" alt="Keşfet Lab"><span><strong>Keşfet <span>Code</span></strong><small>Made by Keşfet Lab</small></span></a><nav aria-label="${text('Main navigation', 'Ana menü')}"><button class="nav-link ${view === 'menu' ? 'active' : ''}" data-action="menu">${icon('grid')}${text('Mission control', 'Görev merkezi')}</button><button class="nav-link" data-action="help">${icon('help')}${text('How to play', 'Nasıl oynanır')}</button></nav><div class="header-tools"><button class="icon-button" data-action="sound" aria-label="${text(sound ? 'Turn sound off' : 'Turn sound on', sound ? 'Sesi kapat' : 'Sesi aç')}" aria-pressed="${sound}">${soundIcon()}</button><div class="language-switch" aria-label="${text('Language', 'Dil')}"><button data-lang="en" class="${lang === 'en' ? 'selected' : ''}" aria-pressed="${lang === 'en'}">EN</button><button data-lang="tr" class="${lang === 'tr' ? 'selected' : ''}" aria-pressed="${lang === 'tr'}">TR</button></div></div></header>`; }
function footer() { return `<footer><span>${icon('code')} ${text('Experiment. Discover. Create.', 'Dene. Keşfet. Üret.')}</span><span>Made by <b>Keşfet Lab</b></span></footer>`; }
function sceneHTML(menu = false) { if (twoDimensional()) return `<div class="scene-host game-scene classroom-scene" role="group" aria-label="${text('2D adventure puzzle', '2D macera bulmacası')}"></div>`; return `<div class="scene-host ${menu ? 'lobby-scene' : 'game-scene'}" role="group" aria-label="${text(menu ? 'Your 3D robot in the factory' : '3D factory puzzle', menu ? 'Fabrikadaki 3D robotun' : '3D fabrika bulmacası')}"><div class="scene-loading" role="status"><span>${text('Getting your robot ready…', 'Robotun hazırlanıyor…')}</span><button class="secondary" data-action="retry-3d" hidden>${text('Try again', 'Yeniden dene')}</button></div></div>`; }
function cameraTools() { if (twoDimensional()) return ''; return `<div class="camera-tools" role="group" aria-label="${text('Camera controls', 'Kamera kontrolleri')}"><button class="icon-button" data-action="camera" aria-label="${text('Reset camera', 'Kamerayı sıfırla')}" title="${text('Reset camera', 'Kamerayı sıfırla')}">${icon('box')}</button><button class="icon-button" data-action="top-view" aria-label="${text('View from above', 'Üstten görünüm')}" title="${text('View from above', 'Üstten görünüm')}">${icon('grid')}</button><span></span><button class="icon-button zoom-control" data-action="zoom-in" aria-label="${text('Zoom in', 'Yakınlaştır')}">+</button><button class="icon-button zoom-control" data-action="zoom-out" aria-label="${text('Zoom out', 'Uzaklaştır')}">−</button></div>`; }

function renderMenu() {
  return adventureMenu({ page: menuPage, chapter: selectedChapter, world: mapWorld, lang, progress: progressOf(selectedChapter), sound, theme, unlockAll: DEBUG_UNLOCK_ALL, motion: !reducedRobotMotion });
}
// The whole story as one video. Until the video file exists, the screen shows
// a placeholder with a play button and the story told in a few sentences.
const STORY_VIDEO = '/assets/story/story.mp4';
function showStory() {
  companion.stop();
  const story = text(
    'KAŞİF is a little robot built at KEŞFET LAB, and he dreams of flying all the way to Mars! But the rocket has no power. On the way across forests, rivers and crystal caves, there are 15 energy crystals to find: one in every mission. Teach KAŞİF to code, collect all 15 crystals, fill up the rocket and blast off to Mars!',
    'KAŞİF, KEŞFET LAB’da yapılmış küçük bir robot ve Mars’a uçmayı hayal ediyor! Ama roketin hiç enerjisi yok. Ormanlardan, nehirlerden ve kristal mağaralardan geçen yolda bulunacak 15 enerji kristali var: her görevde bir tane. KAŞİF’e kodlamayı öğret, 15 kristalin hepsini topla, roketi doldur ve Mars’a uç!'
  );
  showDialog(`<button class="dialog-close icon-button" data-dialog="close" aria-label="${text('Close', 'Kapat')}">${icon('close')}</button><h2>${text('KAŞİF’s story', 'KAŞİF’in hikâyesi')}</h2><div class="story-video" data-story-video><video playsinline preload="none" src="${STORY_VIDEO}" hidden></video><div class="story-video-poster"><span class="story-video-goal"><b>15</b> ${text('crystals', 'kristal')} → ${text('Mars', 'Mars')}</span><button type="button" class="story-video-play" data-dialog="play-story-video" aria-label="${text('Play the story', 'Hikâyeyi oynat')}"><span aria-hidden="true">▶</span></button><p class="story-video-soon" hidden>${text('The story video is coming soon!', 'Hikâye videosu çok yakında!')}</p></div></div><p class="story-video-text">${story}</p>`);
  const dialog = document.querySelector('dialog[open]');
  dialog?.classList.add('story-dialog');
}
function openChapters() { view = 'menu'; menuPage = 'chapters'; render(); window.scrollTo({ top: 0, behavior: 'instant' }); }
// A new adventure starts with the explorer's name, which goes on the certificate.
// Asked once per start of the app when no name is saved; it can be skipped.
let nameAsked = false;
function askNameFirst(next) {
  if (nameAsked || readCertificateName()) return false;
  nameAsked = true;
  showDialog(`<span class="eyebrow">${text('NEW ADVENTURE', 'YENİ MACERA')}</span><h2>${text('What’s your name, explorer?', 'Adın ne, kâşif?')}</h2><p>${text('KAŞİF will write it on your certificate.', 'KAŞİF adını sertifikana yazacak.')}</p><form class="name-form"><input type="text" maxlength="40" autocomplete="off" spellcheck="false" data-explorer-name placeholder="${text('Your name', 'Adın')}" aria-label="${text('Your name', 'Adın')}"><button type="submit" class="primary dialog-primary">${text('Let’s go!', 'Haydi başlayalım!')}</button><button type="button" class="text-button" data-name-skip>${text('Skip', 'Atla')}</button></form>`);
  const dialog = document.querySelector('dialog[open]');
  dialog?.classList.add('name-dialog');
  const input = dialog?.querySelector('[data-explorer-name]');
  const go = () => { closeDialog(); next(); };
  dialog?.querySelector('.name-form').addEventListener('submit', event => { event.preventDefault(); saveCertificateName(input.value); go(); });
  dialog?.querySelector('[data-name-skip]').addEventListener('click', go);
  setTimeout(() => input?.focus(), 60);
  return true;
}
/** The Explorer certificate for finishing mission 15 (the rocket launch). */
function showCertificate(chapter = 0) {
  const missions = chapterMissionCount(chapter), stars = progressOf(chapter).stars.slice(0, missions);
  const data = { name: readCertificateName(), stars: stars.reduce((sum, n) => sum + n, 0), maxStars: missions * 3, crystals: stars.filter(n => n > 0).length, missions, lang, world: chapter };
  showDialog(`<button class="dialog-close icon-button" data-dialog="close" aria-label="${text('Close', 'Kapat')}">${icon('close')}</button>${certificateMarkup(data)}<div class="certificate-actions"><button class="certificate-pdf" data-certificate-pdf><svg class="certificate-pdf-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>${text('Save as PDF', 'PDF olarak kaydet')}</button><button class="certificate-done" data-dialog="menu">${text('Back to the map', 'Haritaya dön')}</button></div>`);
  const dialog = document.querySelector('dialog[open]');
  dialog?.classList.add('certificate-dialog');
  const input = dialog?.querySelector('[data-certificate-name]');
  input?.addEventListener('input', () => saveCertificateName(input.value));
  input?.addEventListener('change', () => { input.value = saveCertificateName(input.value); });
  dialog?.querySelector('[data-certificate-pdf]')?.addEventListener('click', event => saveCertificatePdf(event.currentTarget, () => ({ ...data, name: saveCertificateName(input?.value || '') })));
  mountVictoryCelebration(dialog, { reducedMotion: reducedRobotMotion });
  audio.play('complete');
}
/** Makes the certificate PDF and downloads it (website) or opens the share menu (tablet). */
async function saveCertificatePdf(button, read) {
  const label = button.innerHTML;
  const show = message => { button.textContent = message; };
  button.disabled = true; show(text('Making the PDF…', 'PDF hazırlanıyor…'));
  try {
    const [{ certificatePdf, certificateFileName }, { saveFile }] = await Promise.all([import('./certificate-pdf.js'), import('./save-file.js')]);
    const data = read();
    const bytes = await certificatePdf(data);
    const { result } = await saveFile(bytes, certificateFileName(data.name, lang, data.world), { title: text('KAŞİF certificate', 'KAŞİF sertifikası') });
    show(result === 'needs-new-app' ? text('Install the newest app (v1.0.3) to save PDFs', 'PDF kaydetmek için en yeni uygulamayı (v1.0.3) yükle')
      : result === 'downloaded' ? text('Saved! Check your downloads', 'Kaydedildi! İndirilenlere bak')
      : text('Saved!', 'Kaydedildi!'));
  } catch (error) {
    show(text('Could not save the PDF', 'PDF kaydedilemedi'));
    console.error('Certificate PDF failed', error);
  } finally {
    setTimeout(() => { button.disabled = false; button.innerHTML = label; }, 4000);
  }
}
function playStoryVideo() {
  const box = document.querySelector('[data-story-video]');
  const video = box?.querySelector('video');
  if (!video) return;
  const soon = () => { box.querySelector('.story-video-soon').hidden = false; video.hidden = true; box.querySelector('.story-video-poster').hidden = false; };
  video.addEventListener('error', soon, { once: true });
  video.hidden = false; video.controls = true;
  box.querySelector('.story-video-poster').hidden = true;
  video.play().catch(soon);
}
function showResetProgress() {
  showDialog(`<h2>${text('Start a new adventure?', 'Yeni bir maceraya başla?')}</h2><p>${text('This clears your saved stars and mission results on this browser. You can still choose any chapter.', 'Bu tarayıcıdaki kayıtlı yıldızların ve görev sonuçların silinir. Yine her seviyeyi seçebilirsin.')}</p><button class="primary dialog-primary" data-dialog="reset-progress">${text('Reset my progress', 'İlerlememi sıfırla')}</button><button class="text-button" data-dialog="close">${text('Keep my adventure', 'Maceramı koru')}</button>`);
}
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
  return `<div class="puzzle-card program-item loop" data-puzzle-stack="${stackId}" data-puzzle-index="${index}" data-key="${key}" draggable="${!running}" role="listitem" aria-label="${esc(text(`${label} ${count} times`, `${count} kez ${label}`))}"><span class="block-number">${index + 1}</span><span class="puzzle-command">${icon(LOOP)}<span class="command-text">${esc(label)}</span></span><div class="loop-count" role="group" aria-label="${esc(text('How many times', 'Kaç kez'))}"><button data-loop-count="${key}:-1" aria-label="${esc(text('Fewer times', 'Daha az'))}" ${running || count <= LOOP_MIN ? 'disabled' : ''}>−</button><output>${count}</output><button data-loop-count="${key}:1" aria-label="${esc(text('More times', 'Daha çok'))}" ${running || count >= LOOP_MAX ? 'disabled' : ''}>+</button></div><button class="block-delete" data-remove="${key}" aria-label="${text('Remove block', 'Bloğu sil')} ${key}" ${disabled()}>×</button></div>`;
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
      return `<div class="puzzle-card program-item loop-end${open ? ' is-open' : ''}" data-puzzle-stack="${stackId}" data-puzzle-index="${index}" data-key="${key}" role="listitem" aria-label="${esc(text('End of Repeat', 'Tekrarla sonu'))}"><span class="loop-end-arrow" aria-hidden="true">${icon(LOOP)}</span>${open ? `<button class="loop-done" data-loop-done aria-label="${esc(text('Done: new blocks go below the Repeat', 'Tamam: yeni bloklar Tekrarla’nın altına gelir'))}" ${disabled()}>✓</button>` : ''}</div>`;
    }
    const counted = isDirectionBlock(block.type) && directionCountsAvailable(level());
    const count = counted ? directionBlockCount(block) : 1;
    return `<div class="puzzle-card program-item ${block.type}${counted ? ' has-direction-count' : ''}${depth > 0 ? ' in-loop' : ''}" data-puzzle-stack="${stackId}" data-puzzle-index="${index}" data-key="${key}" draggable="${!running}" role="listitem" aria-label="${esc(actionLabel(block.type))}"><span class="block-number">${index + 1}</span><span class="puzzle-command">${icon(block.type)}<span class="command-text">${esc(actionLabel(block.type))}${counted ? `<small>${count} ${text(count === 1 ? 'time' : 'times', 'kez')}</small>` : ''}</span></span>${counted ? directionCountControls(block, key) : ''}<button class="block-delete" data-remove="${key}" aria-label="${text('Remove block', 'Bloğu sil')} ${key}" ${disabled()}>×</button></div>`;
  }).join('');
}
const quizKey = () => `${activeChapter}:${levelIndex}`;
function quizState() { if (quizFor !== quizKey()) { quizFor = quizKey(); quizChoice = -1; quizMisses = []; } }
function quizPanel() {
  quizState();
  const options = level().quiz.options;
  const card = (blocks, i) => `<button class="quiz-option${i === quizChoice ? ' is-chosen' : ''}${quizMisses.includes(i) ? ' is-wrong' : ''}" role="radio" aria-checked="${i === quizChoice}" data-quiz-choice="${i}" ${disabled()}><span class="quiz-dot" aria-hidden="true"></span><span class="quiz-blocks">${blocks.map((block, n) => `<span class="quiz-block ${block.type}${running && i === quizChoice && n === activeBlock ? ' executing' : ''}">${icon(block.type)}<span>${actionLabel(block.type)}</span></span>`).join('')}</span></button>`;
  return `<section class="puzzle-editor quiz-editor" aria-labelledby="quiz-title"><div class="puzzle-heading"><h2 id="quiz-title">${text('Which block set is right?', 'Hangi blok seti doğru cevap?')}</h2><button class="quiz-submit" data-action="run" ${quizChoice < 0 || running ? 'disabled' : ''}>${icon('play')}<span>${text('Submit', 'Gönder')}</span></button></div><div class="quiz-options" role="radiogroup" aria-labelledby="quiz-title">${options.map(card).join('')}</div></section>`;
}
function workspace() {
  const stacks = puzzleStacks(puzzleWorkspace), { x, y, height, width, startHeight } = PUZZLE_GEOMETRY;
  const planeHeight = Math.max(360, ...stacks.map(stack => stack.y + (stack.blocks.length + 1) * height));
  const planeWidth = Math.max(340, ...stacks.map(stack => stack.x + width + 30));
  return `<section class="puzzle-editor" aria-labelledby="program-title"><div class="puzzle-heading"><h2 id="program-title">${text('PROGRAM', 'PROGRAM')}</h2>${programBudgetMarkup()}</div>${guideMarkup(currentGuideStep(), lang, firstDirection())}<div class="puzzle-body">${toolbox()}<div class="puzzle-canvas program-scroll" id="program-area" data-mission="${activeChapter}:${level().id}" role="region" aria-label="${text('Puzzle programming workspace. Connect blocks below Start to run them.', 'Bulmaca kodlama alanı. Çalıştırmak için blokları Başla altına bağla.')}" tabindex="0"><div class="puzzle-plane" style="min-width:${planeWidth}px;min-height:max(100%,${planeHeight}px)"><button class="puzzle-start start-block" style="left:${x}px;top:${y}px" data-connector="start" data-action="${running ? 'stop' : 'run'}" aria-label="${text(running ? 'Stop program' : 'Start program', running ? 'Programı durdur' : 'Programı başlat')}">${icon(running ? 'pause' : 'play')}<span>${text(running ? 'Stop' : 'Start', running ? 'Durdur' : 'Başla')}</span><span class="puzzle-fixed" aria-hidden="true">⌖</span></button>${stacks.map(stack => `<div class="puzzle-stack ${stack.id === CONNECTED_STACK ? 'puzzle-connected' : 'puzzle-detached'}" data-stack-id="${stack.id}" style="left:${stack.x}px;top:${stack.y}px" role="list" aria-label="${text(stack.id === CONNECTED_STACK ? 'Connected program' : 'Detached blocks, not run', stack.id === CONNECTED_STACK ? 'Bağlı program' : 'Ayrı bloklar, çalıştırılmaz')}">${stack.id !== CONNECTED_STACK ? `<button class="puzzle-connect" data-connect="${stack.id}" aria-label="${text('Connect this stack below Start', 'Bu grubu Başla altına bağla')}" title="${text('Connect to program', 'Programa bağla')}" ${disabled()}>↗</button>` : ''}${renderPuzzleCards(stack.blocks, stack.id)}</div>`).join('')}${!program.length ? `<div class="first-block-slot puzzle-empty-slot" style="left:${x}px;top:${y + startHeight}px" aria-hidden="true">${text('Snap a block here', 'Bir bloğu buraya bağla')}</div>` : ''}<span class="puzzle-canvas-note">${text('Only blocks joined to Start will run.', 'Yalnızca Başla’ya bağlı bloklar çalışır.')}</span></div></div></div></section>`;
}
function objectiveHud() { const crystals = state.crystals?.length || 0; const required = level().crystals?.length ?? level().grid.flatMap(row => [...row]).filter(tile => tile === 'C').length; const fragments = state.items?.length || 0; return `<div class="mission-hud">${required ? `<span class="hud-chip">💎 ${crystals} / ${required}</span>` : ''}${level().world >= 5 ? `<span class="hud-chip">🔑 ${(state.keys || []).length}</span>` : ''}${level().world >= 6 ? `<span class="hud-chip">🛰️ ${fragments}</span>` : ''}</div>`; }
function boardHTML() { return `<div class="scene-wrap">${sceneHTML()}<div class="scene-topline">${objectiveHud()}</div><div class="scene-bottomline"><span>${text('Drag to look around', 'Etrafa bakmak için sürükle')}</span>${cameraTools()}</div></div>`; }
const feedbackText = () => ({ ready: text('Ready, explorer? Build a route for KAŞİF.', 'Hazır mısın kâşif? KAŞİF için bir rota oluştur.'), running: text('KAŞİF is following your algorithm…', 'KAŞİF algoritmanı uyguluyor…'), move: text('Driving to the next square…', 'Sonraki kareye sürüyor…'), press: text('Button pressed! KAŞİF is celebrating.', 'Düğmeye basıldı! KAŞİF kutluyor.'), button: text('Button pressed! KAŞİF is celebrating.', 'Düğmeye basıldı! KAŞİF kutluyor.'), turn: text('KAŞİF is turning to face the route.', 'KAŞİF rotaya doğru dönüyor.'), stopped: text('Paused — press the yellow Start block to start again.', 'Durduruldu — yeniden başlamak için sarı Başla bloğuna bas.'), wall: text('An obstacle! KAŞİF tips back, then gets up. Try another direction.', 'Bir engel var! KAŞİF devrilip kalkıyor. Başka bir yön dene.'), energy: text('Out of energy! KAŞİF is asleep. Reach the battery to recharge.', 'Enerji bitti! KAŞİF uykuya daldı. Şarj olmak için pile ulaş.'), collect: text('There is no crystal here. Drive onto a crystal, then collect it.', 'Burada kristal yok. Kristalin üzerine sür, sonra kristali topla.'), door: text('The door is locked. Find its key first.', 'Kapı kilitli. Önce anahtarını bul.'), items: text('This door needs another key or item.', 'Bu kapı başka bir anahtar veya eşya istiyor.'), sequence: text('Follow the mission order to continue.', 'Devam etmek için görev sırasını izle.'), crystal: text('Crystal collected! KAŞİF is glowing with joy.', 'Kristal toplandı! KAŞİF sevinçle parlıyor.'), battery: text('Recharge complete — keep driving!', 'Şarj tamamlandı — sürmeye devam!'), key: text('Key collected. A matching door can open now.', 'Anahtar toplandı. Eşleşen kapı artık açılabilir.'), component: text('Rocket component secured!', 'Roket parçası alındı!'), fragment: text('Launch-code fragment collected.', 'Fırlatma kodu parçası toplandı.'), goal: text('Destination reached. KAŞİF is checking the final objectives.', 'Hedefe ulaşıldı. KAŞİF son hedefleri kontrol ediyor.'), launchReady: text('KEŞFET-1 is ready. Add LAUNCH to finish.', 'KEŞFET-1 hazır. Bitirmek için FIRLAT ekle.'), launch: text('Liftoff! KAŞİF is launching KEŞFET-1.', 'Fırlatma! KAŞİF KEŞFET-1’i uzaya gönderiyor.'), incomplete: text('Almost there — follow the mission objectives.', 'Az kaldı — görev hedeflerini takip et.'), success: text('Mission complete — KAŞİF is proud of you!', 'Görev tamamlandı — KAŞİF seninle gurur duyuyor!'), demo: text('Watch the example, then try your own route.', 'Örneği izle, sonra kendi rotanı dene.'), limit: text('Your program is full — remove a command to add another.', 'Programın dolu — yeni komut için birini sil.'), invalid: text('Try changing that command and run again.', 'Bu komutu değiştirip yeniden çalıştır.'), loop: text('Put at least one block inside each Repeat (a Repeat cannot go inside another).', 'Her Tekrarla’nın içine en az bir blok koy (bir Tekrarla başka bir Tekrarla’nın içine giremez).') }[feedback] || feedback);
function missionObjective(mission) {
  if (openingMission()) return localized(mission.objective);
  if (mission.id === 1) return text('Move Forward once to reach the charging pad.', 'Şarj alanına ulaşmak için bir kez İleri git.');
  const tiles=mission.grid.join('');
  return [text('Guide KAŞİF to the exit.', 'KAŞİF’i çıkışa götür.'),
    tiles.includes('C') ? text('Stand on each crystal and use Collect crystal.', 'Her kristalin üzerinde dur ve Kristali topla kullan.') : '',
    tiles.includes('B') ? text('Recharge at a battery along the way.', 'Yolda bir pille enerjini doldur.') : '',
    tiles.includes('K') ? text('Store the matching keys before opening doors.', 'Kapıları açmadan önce uygun anahtarları sakla.') : '',
    mission.world === 6 ? (mission.id === 30 ? text('Follow the crystal, key, door, and battery sequence, then launch at the rocket.', 'Kristal, anahtar, kapı ve pil sırasını takip et, sonra roketten fırlat.') : text('Collect the required rocket parts and code fragments before reaching the exit.', 'Çıkışa ulaşmadan önce gerekli roket parçalarını ve kod parçalarını topla.')) : ''
  ].filter(Boolean).join(' ');
}

function renderGame() {
  const mission = level();
  return `<main class="play-page puzzle-mode play-chapter-${activeChapter} play-world-${mission.world}${twoDimensional() ? ' two-d-mission' : ''}${firstMission() ? ' first-mission' : ''}${openingMission() ? ' opening-mission' : ''}"><header class="play-header"><div class="play-brand">${brandMarkup()}</div>${missionRoadMarkup({ currentMission: mission.id, stars: progressOf(activeChapter).stars, lang, total: chapterMissionCount(activeChapter), chapter: activeChapter })}<div class="play-tools"><button class="level-home" data-action="menu" aria-label="${text('Home: mission board', 'Ana sayfa: görev haritası')}" title="${text('Back to mission board', 'Görev haritasına dön')}">${icon('home')}<span>${text('Home', 'Ana sayfa')}</span></button>${mission.quiz ? '' : `<button data-action="${firstMission() ? 'guide' : 'hint'}" aria-expanded="${firstMission() ? !!currentGuideStep() : hintOpen}">${icon('help')}<span>${text('Hint', 'İpucu')}</span></button>`}<button data-action="sound" aria-label="${text(sound ? 'Turn sound off' : 'Turn sound on', sound ? 'Sesi kapat' : 'Sesi aç')}" aria-pressed="${sound}">${soundIcon()}</button><button data-lang="${lang === 'en' ? 'tr' : 'en'}" aria-label="${text('Switch to Turkish', 'İngilizceye geç')}">${lang === 'en' ? 'TR' : 'EN'}</button></div></header><div class="play-layout"><div class="play-road">${missionRoadMarkup({ currentMission: mission.id, stars: progressOf(activeChapter).stars, lang, total: chapterMissionCount(activeChapter), chapter: activeChapter })}</div>${mission.quiz ? quizPanel() : workspace()}<section class="play-stage" aria-label="${text('Adventure board', 'Macera tahtası')}">${boardHTML()}<p id="robot-feedback" class="mission-feedback puzzle-feedback" role="status" hidden></p></section>${missionCompanionMarkup(mission, activeChapter, lang)}</div>${hintOpen ? `<aside class="puzzle-hint"><button class="puzzle-hint-close" data-action="hint" aria-label="${text('Close hint', 'İpucunu kapat')}">×</button><h2>${text('A route to try', 'Deneyebileceğin bir rota')}</h2><p>${esc(targetRouteLabel())}</p><button class="secondary" data-action="demo" ${disabled()}>${icon('play')}${text('Show me', 'Bana göster')}</button></aside>` : ''}</main>`;
}
function render({ preserveCanvas = true } = {}) {
  const oldCanvas = app.querySelector('.puzzle-canvas');
  const canvasScroll = preserveCanvas && view === 'game' && oldCanvas?.dataset.mission === `${activeChapter}:${level().id}`
    ? { top: oldCanvas.scrollTop, left: oldCanvas.scrollLeft } : null;
  music.setTheme(view === 'game' ? ['forest','mars','ice'][activeChapter] : menuPage === 'map' ? ['forest','mars','ice'][selectedChapter] : 'menu');
  disposeGuide(); disposeIllustrations(); disposePuzzle(); disposeRoad();
  activeBoard().setReducedMotion(reducedRobotMotion);
  if (!twoDimensional()) classroom.detach();
  document.documentElement.lang = lang;
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.sceneryMotion = reducedRobotMotion ? 'off' : 'on';
  document.documentElement.dataset.view = view;
  factory.renderer?.domElement.remove();
  app.innerHTML = view === 'menu' ? renderMenu() : renderGame();
  const sceneHost = document.querySelector('.scene-host');
  if (sceneHost) activeBoard().attach(sceneHost, { mode: view, level: level(), state, theme, lang });
  if (view === 'game') updateBoard();
  disposeIllustrations = mountIllustrations(app);
  // The mission bar is drawn twice (top row in portrait, above the board in landscape); set up both.
  disposeRoad = (stops => () => stops.forEach(stop => stop()))([...app.querySelectorAll('.mission-road')].map(mountMissionRoad));
  updateRunAvailability();
  if (canvasScroll) app.querySelector('.puzzle-canvas')?.scrollTo(canvasScroll);
  disposeGuide = mountFirstMissionGuide(app, firstDirection());
  disposeTravel(); disposeTravel = () => {}; mapTraveling = false;
  if (view === 'menu' && menuPage === 'map' && isBoardChapter(selectedChapter)) {
    // KAŞİF walks to the next mission, greening finished ones; the tap hint waits for him.
    mapTraveling = true;
    disposeTravel = mountMapTravel(app, { chapter: selectedChapter, target: resumeLevel(selectedChapter), reducedMotion: reducedRobotMotion, onDone: () => { mapTraveling = false; updateCoach(); } });
  }
  queueMicrotask(updateCoach);
  queueMicrotask(paintFootprints);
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
  const scene = text(twoDimensional() ? '2D adventure board' : '3D factory', twoDimensional() ? '2D macera tahtası' : '3D fabrika');
  board.setAttribute('aria-label', text(`${scene}. KAŞİF at row ${state.row + 1}, column ${state.col + 1}; energy ${state.energy ?? 'unlimited'}`, `${scene}. KAŞİF ${state.row + 1}. satır, ${state.col + 1}. sütunda; enerji ${state.energy ?? 'sınırsız'}`));
  document.querySelectorAll('.program-item').forEach(el => el.classList.toggle('executing', el.dataset.puzzleStack === CONNECTED_STACK && el.dataset.key === String(activeBlock)));
  // On the quiz, the chosen card lights the block being run.
  document.querySelectorAll('.quiz-option.is-chosen .quiz-block').forEach((el, n) => el.classList.toggle('executing', running && n === activeBlock));
  const message = document.querySelector('#robot-feedback');
  if (message) { message.hidden = !state.error && !['incomplete','invalid','limit','launchReady'].includes(feedback); message.textContent = message.hidden ? '' : feedbackText(); }
  const hud = document.querySelector('.scene-topline');
  if (hud && view === 'game') hud.querySelector('.mission-hud')?.replaceWith(document.createRange().createContextualFragment(objectiveHud()));
}
function cancelRun() { clearVictory(); runId++; running = false; motionBudget.setRunning(false); demoPending = false; activeBlock = -1; stepCursor = 0; audio.cancel(); activeBoard().cancelAnimation?.(state); }
function openLevel(index, chapter = activeChapter) { if (!Number.isInteger(index) || index < 0 || index >= chapterMissionCount(chapter) || !canOpenLevel(index, chapter)) return; cancelRun(); closeDialog(); view = 'game'; levelIndex = index; activeChapter = chapter; guideDismissed = false; resetPuzzle(); repeatCount = 1; state = initialState(level()); hintOpen = false; assisted = false; feedback = 'ready'; render({ preserveCanvas: false }); window.scrollTo({ top: 0, behavior: 'instant' }); setTimeout(speakMissionOpening, 500); }
function openAdventureMap(chapter = activeChapter, world = Math.floor(levelIndex / 5)) {
  companion.stop(); cancelRun(); closeDialog(); selectedChapter = activeChapter = chapter; mapWorld = world;
  menuPage = 'map'; view = 'menu'; render();
  const firstMission = document.querySelector('[data-level="0"]');
  // Wait for the new layout, then show the beginning of the road. On small
  // screens the information below the map must not scroll mission 1 out of view.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    // The Explorer map scrolls to KAŞİF himself (map-travel.js).
    if (!firstMission?.isConnected || chapter === 0) return;
    const firstTop = firstMission.getBoundingClientRect().top + window.scrollY;
    const bottom = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: Math.max(0, Math.min(bottom, firstTop - window.innerHeight * .55)), behavior: 'instant' });
  }));
}
function openMenu() { openAdventureMap(); }
function openHome() { companion.stop(); cancelRun(); closeDialog(); view = 'menu'; menuPage = 'home'; render(); window.scrollTo({ top: 0, behavior: 'instant' }); }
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
const PICKUP_EVENTS = new Set(['crystal', 'battery', 'key', 'component', 'fragment']);
// The runner uses one readable branch below; this keeps each event's visual
// timeline accurate without making the command loop difficult to follow.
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
    if (state.event === 'crystal' && !demo) react('crystal');
    await delay(actionDuration(action.type));
    if (id !== runId) return;
    if (state.error || state.won) break;
  }
  running = false; motionBudget.setRunning(false); activeBlock = -1;
  if (state.won && !demo) {
    feedback = 'success';
    const score = level().quiz ? Math.max(1, 3 - quizMisses.length) : scoreRun(level(), state, loopCardCount(program));
    const before = completedCount(activeChapter), previousStars = progressOf(activeChapter).stars[levelIndex] || 0;
    // While every mission is open for testing, a mission played out of order still counts.
    saveProgressOf(activeChapter, completeLevel(progressOf(activeChapter), levelIndex, score, state.crystals?.length || 0, { force: DEBUG_UNLOCK_ALL }));
    const beat = activeChapter === 0 ? pendingBeat({ before, after: completedCount(activeChapter), total: chapterMissionCount(activeChapter), seen: readSeen() }) : null;
    // No cutscenes: the story is one video on the home screen. A mission beat is told in the next mission.
    if (beat?.startsWith('mission-')) pendingLine = beat; else if (beat) markSeen(beat);
    companion.stop();
    render(); showSuccess(score, previousStars);
  } else if (state.won && demo) {
    feedback = 'demo'; render(); announce(text('Demo complete — now try your own route.', 'Demo tamamlandı — şimdi kendi rotanı dene.'));
  } else {
    if (!state.error && state.event !== 'ready') feedback = 'incomplete';
    if (!demo && level().quiz && !quizMisses.includes(quizChoice)) quizMisses.push(quizChoice);
    render(); announce(feedbackText());
    if (!demo && id === runId && (state.error || feedback === 'incomplete')) react(state.error ? 'bump' : 'stuck');
  }
}
function showOpeningMissionHelp() {
  if (running) { cancelRun(); feedback = 'stopped'; render(); }
  const counted = directionCountsAvailable(level());
  const secondHeading = counted ? text('Choose how many steps', 'Adım sayısını seç') : text('Connect one block for each step', 'Her adım için bir blok bağla');
  const secondMessage = counted
    ? text('Arrows match your screen. Use + and − on each direction block to choose how many tiles KAŞİF should move. The robot stays facing you.', 'Oklar ekrana göredir. Her yön bloğundaki + ve − ile KAŞİF’in kaç kare ilerleyeceğini seç. Robot sana bakmaya devam eder.')
    : text('Arrows match your screen. Each block moves KAŞİF one tile. Snap more blocks below one another to build the route.', 'Oklar ekrana göredir. Her blok KAŞİF’i bir kare ilerletir. Rotayı oluşturmak için blokları alt alta birleştir.');
  showDialog(`<button class="dialog-close icon-button" data-dialog="close" aria-label="${text('Close', 'Kapat')}">${icon('close')}</button><span class="eyebrow">KEŞFET LAB</span><h2>${text('Follow the path', 'Yolu takip et')}</h2><div class="help-step"><span class="step-badge">1</span><div><h3>${text('Choose a direction', 'Bir yön seç')}</h3><p>${text('Drag an arrow block below Start and snap it into place, or click it to add it. Only the blocks connected to Start will run.', 'Bir ok bloğunu Başla altına sürükleyip birleştir veya eklemek için bloğa tıkla. Yalnızca Başla’ya bağlı bloklar çalışır.')}</p></div></div><div class="help-step"><span class="step-badge">2</span><div><h3>${secondHeading}</h3><p>${secondMessage} ${esc(missionObjective(level()))}</p></div></div><div class="help-step"><span class="step-badge">3</span><div><h3>${text('Press Start', 'Başla bloğuna bas')}</h3><p>${text('Press the yellow Start block to run your connected program and reach the goal.', 'Bağlı programını çalıştırıp hedefe ulaşmak için sarı Başla bloğuna bas.')}</p></div></div><button class="primary dialog-primary" data-dialog="close">${text('Let’s build', 'Haydi kodlayalım')}${icon('arrow')}</button>`);
}
function showFirstMissionGuide() {
  if (!firstMission() || running) return;
  guideDismissed = false; render();
}
function runDemo() {
  if (firstMission()) { showFirstMissionGuide(); return; }
  if (running) return;
  assisted = true;
  repeatCount = 1; resetPuzzle(flattenLoops(missionTargetProgram(level())));
  hintOpen = false;
  if (activeBoard().status === 'ready') runProgram(true);
  else demoPending = true;
}
function closeDialog() { clearVictory(); const dialog = document.querySelector('dialog'); if (dialog) { dialog.close(); dialog.remove(); queueMicrotask(updateCoach); } if (dialogReturnFocus?.isConnected) dialogReturnFocus.focus({ preventScroll: true }); dialogReturnFocus = null; }
function showDialog(content) { closeDialog(); dialogReturnFocus = document.activeElement; const dialog = document.createElement('dialog'); dialog.className = 'game-dialog'; dialog.innerHTML = content; const heading = dialog.querySelector('h2'); if (heading) { heading.id = 'dialog-title'; dialog.setAttribute('aria-labelledby', 'dialog-title'); } document.body.append(dialog); dialog.addEventListener('click', e => { if (e.target === dialog) afterStory(closeDialog); const action = e.target.closest('[data-dialog]')?.dataset.dialog; if (action === 'play-story-video') { playStoryVideo(); return; } if (action === 'certificate') { showCertificate(activeChapter); return; } if (action === 'reset-progress') { progress = normalizeProgress(null); marsProgress = normalizeProgress(null); save(MARS_PROGRESS_KEY, marsProgress); iceProgress = normalizeProgress(null); save(ICE_PROGRESS_KEY, iceProgress); resetSeen(); resetPositions(); saveCertificateName(''); nameAsked = false; save('kesfet-code-progress-v2', progress); closeDialog(); render(); } const scene = e.target.closest('[data-story-scene]')?.dataset.storyScene; if (scene) { closeDialog(); playStory(scene); return; } if (action === 'close') afterStory(closeDialog); if (action === 'next') afterStory(() => openLevel(levelIndex + 1)); if (action === 'menu') afterStory(openMenu); if (action === 'home') openHome(); if (action === 'again') afterStory(() => { closeDialog(); assisted = false; resetRobot({ preserveProgram: true }); }); }); dialog.addEventListener('cancel', e => { e.preventDefault(); afterStory(closeDialog); }); dialog.showModal(); updateCoach(); }
function showSuccess(score, previous = 0) {
  const final = levelIndex === chapterMissionCount(activeChapter) - 1;
  // Stars already earned on this mission stay marked as collected; only new ones are won again.
  const fresh = Math.max(0, score - previous);
  const starRow = [1, 2, 3].map(n => icon('star', n <= previous ? 'earned is-collected' : n <= score ? 'earned is-new' : '')).join('');
  const starNote = previous && !fresh ? text('You already collected these stars', 'Bu yıldızları zaten topladın')
    : previous ? text(`+${fresh} new star${fresh === 1 ? '' : 's'}!`, `+${fresh} yeni yıldız!`) : '';
  // Totals for the chapter: every finished mission's goal is one energy crystal.
  const missionCount = chapterMissionCount(activeChapter), totalStars = progressOf(activeChapter).stars.slice(0, missionCount).reduce((sum, n) => sum + n, 0);
  const gem = '<img class="glossy-icon" src="/assets/icons/crystal.svg" alt="">';
  const totals = `<div class="success-totals" aria-label="${text(`${totalStars} of ${missionCount * 3} stars, ${completedCount(activeChapter)} of ${missionCount} crystals`, `${missionCount * 3} yıldızdan ${totalStars}, ${missionCount} kristalden ${completedCount(activeChapter)}`)}"><span class="success-total-stars"><img class="glossy-icon" src="/assets/icons/star.svg" alt=""><b>${totalStars}<small>/${missionCount * 3}</small></b></span><span class="success-total-crystals">${gem}<b>${completedCount(activeChapter)}<small>/${missionCount}</small></b></span></div>`;
  showDialog(`<button class="success-home" data-dialog="menu" aria-label="${text('Back to mission map','Görev haritasına dön')}" title="${text('Back to mission map','Görev haritasına dön')}">${icon('home')}</button>${totals}<div class="success-stars" aria-label="${text(`${Math.max(score, previous)} of 3 stars`, `3 yıldızdan ${Math.max(score, previous)}`)}">${starRow}</div>${starNote ? `<p class="success-star-note${fresh ? ' is-new' : ''}">${starNote}</p>` : ''}<span class="eyebrow">${text('MISSION COMPLETE','GÖREV TAMAMLANDI')}</span><h2>${final && activeChapter !== 0 ? text('KEŞFET-1 is ready for space!','KEŞFET-1 uzaya hazır!') : final ? text('Chapter complete, explorer!','Bölüm tamamlandı, kâşif!') : text('Brilliant work, explorer','Harika iş, kâşif')}</h2>${final && isBoardChapter(activeChapter) ? `<button class="success-certificate" data-dialog="certificate"><img src="/assets/icons/star.svg" alt="">${text('Get your certificate!', 'Sertifikanı al!')}</button>` : ''}<div class="success-controls"><button class="success-replay" data-dialog="again" aria-label="${text('Try again','Yeniden dene')}" title="${text('Try again','Yeniden dene')}">${icon('reset')}</button><button class="success-next" data-dialog="${final?'menu':'next'}" aria-label="${final?text('Back to mission map','Görev haritasına dön'):text('Next mission','Sonraki görev')}" title="${final?text('Back to mission map','Görev haritasına dön'):text('Next mission','Sonraki görev')}">${icon('arrow')}</button></div>`);
  const stopConfetti = mountVictoryCelebration(document.querySelector('dialog[open]'), {
    reducedMotion: reducedRobotMotion
  });
  audio.play('complete');
  disposeVictory = () => { stopConfetti(); audio.cancel(); };
}
// Android app only: versions and the last update result, so a teacher can see why a tablet is behind.
function appendUpdatePanel() {
  const updater = appUpdater(), dialog = document.querySelector('dialog[open]');
  if (!updater || !dialog) return;
  const results = { 'up-to-date': text('Up to date', 'Güncel'), checking: text('Checking…', 'Kontrol ediliyor…'), downloading: text('Downloading…', 'İndiriliyor…'), installing: text('Installing…', 'Yükleniyor…'), 'ready-next-start': text('Installs next time the app opens', 'Uygulama bir sonraki açılışta güncellenecek'), 'needs-new-app': text('Install the new app version', 'Yeni uygulama sürümünü yükle'), offline: text('No internet', 'İnternet yok'), error: text('Update failed', 'Güncelleme başarısız') };
  const paint = status => {
    const when = status.at ? new Date(status.at).toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-GB', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }) : '—';
    panel.innerHTML = `<h3>${text('App & updates', 'Uygulama ve güncellemeler')}</h3><p>${text('App', 'Uygulama')} ${esc(updater.native() || '?')} · ${text('Game', 'Oyun')} ${esc(updater.running)}</p><p>${esc(results[status.result] || '—')}${status.error ? ` — ${esc(status.error)}` : ''} <small>(${esc(when)})</small></p><button type="button" class="secondary update-now">${text('Check for updates', 'Güncellemeleri denetle')}</button>`;
    panel.querySelector('.update-now').addEventListener('click', async event => { event.currentTarget.disabled = true; paint({ ...updater.status(), result: 'checking' }); paint(await updater.check()); });
  };
  const panel = document.createElement('section');
  panel.className = 'app-version-panel';
  dialog.append(panel);
  paint(updater.status());
}
function showHelp() { if (view === 'game' && firstMission()) { showFirstMissionGuide(); return; } if (twoDimensional()) { showOpeningMissionHelp(); return; } if (running) { cancelRun(); feedback = 'stopped'; render(); } showDialog(`<button class="dialog-close icon-button" data-dialog="close" aria-label="${text('Close', 'Kapat')}">${icon('close')}</button><span class="eyebrow">KEṢFET CODE</span><h2>${text('Little blocks, big adventures', 'Küçük bloklar, büyük maceralar')}</h2><div class="help-step"><span class="step-badge">1</span><div><h3>${text('Build a route', 'Bir rota yap')}</h3><p>${text('Choose Forward, Backward, Robot’s right or Robot’s left. Each direction is relative to where KAŞİF is facing, and the robot faces its new travel direction. Older paths also have turns without movement.', 'İleri, Geri, Robotun sağı veya Robotun solu seç. Yönler KAŞİF’in baktığı yöne göredir; robot yeni hareket yönüne döner. Büyük yaş yollarında yerinde dönüş de vardır.')}</p></div></div><div class="help-step"><span class="step-badge">2</span><div><h3>${text('Plan the objective order', 'Hedef sırasını planla')}</h3><p>${text('Stand on a crystal and add Collect crystal. Later missions add batteries, keys, doors, rocket parts, and launch fragments.', 'Kristalin üstüne gel ve Kristali topla bloğunu ekle. Sonraki görevler piller, anahtarlar, kapılar, roket parçaları ve fırlatma parçaları ekler.')}</p></div></div><div class="help-step"><span class="step-badge">3</span><div><h3>${text('Run and learn', 'Çalıştır ve öğren')}</h3><p>${text('Press the yellow Start block to watch KAŞİF follow your arrows. A battery refills energy, a wall causes a safe bump, and the robot celebrates every crystal.', 'KAŞİF’in oklarını takip etmesini görmek için sarı Başla bloğuna bas. Pil enerjiyi doldurur, duvar güvenli bir çarpma gösterir ve robot her kristali kutlar.')}</p></div></div><div class="help-note">${icon('star')}${text('Chapter 2 teaches loops, repetition, and optimization; Chapter 3 adds conditions, sensors, and functions.', 'Seviye 2 döngüleri, tekrarları ve optimizasyonu; Seviye 3 koşulları, sensörleri ve fonksiyonları öğretir.')}</div><button class="primary dialog-primary" data-dialog="close">${text('Let’s build', 'Haydi kodlayalım')}${icon('arrow')}</button>`); appendUpdatePanel(); }

app.addEventListener('click', e => { const chapter = e.target.closest('[data-action="chapter-select"]'); if (chapter && !e.target.closest('button')) { selectedChapter = Number(chapter.dataset.chapter); render(); return; } const target = e.target.closest('button,a'); if (!target || target.disabled) return; if (target.hasAttribute('data-world')) { mapWorld = Number(target.dataset.world); render(); return; } if (target.dataset.action === 'choose-path') { const path = Number(target.dataset.path); openAdventureMap(path, 0); return; } if (target.hasAttribute('data-lang')) { lang = target.dataset.lang; save('kesfet-code-language', lang); companion.stop(); render(); return; } if (target.hasAttribute('data-level')) { e.preventDefault(); openLevel(Number(target.dataset.level)); return; } if (target.dataset.action === 'chapter1') { selectedChapter = 0; activeChapter = 0; openLevel(resumeLevel(), 0); return; } if (target.dataset.action === 'chapter-start') { const chapter = Number(target.dataset.chapter); selectedChapter = chapter; activeChapter = chapter; openLevel(resumeLevel(chapter), chapter); return; } if (target.hasAttribute('data-add')) { addBlock(target.dataset.add); return; } if (target.hasAttribute('data-connect') && !running) { const next = movePuzzleStack(puzzleWorkspace, { kind: 'stack', stackId: target.dataset.connect, index: 0 }, { kind: 'connect', stackId: CONNECTED_STACK, index: program.length }); if (next !== puzzleWorkspace) { syncPuzzle(next); editProgram(); } return; }
if(target.hasAttribute('data-direction-count') && !running && directionCountsAvailable(level())) {
  const [key, change] = target.dataset.directionCount.split(':'), delta = Number(change);
  const block = puzzleBlockAtKey(key);
  if (!block || !isDirectionBlock(block.type) || ![-1,1].includes(delta)) return;
  const next = Math.max(1, Math.min(MAX_DIRECTION_COUNT, directionBlockCount(block) + delta));
  if (next === directionBlockCount(block)) return;
  block.count = next; editProgram();
  const preferred = document.querySelector(`[data-direction-count="${key}:${delta}"]`);
  const focusTarget = preferred?.disabled ? document.querySelector(`[data-direction-count="${key}:${-delta}"]`) : preferred;
  focusTarget?.focus({ preventScroll: true });
  return;
}
if(target.hasAttribute('data-quiz-choice') && !running && level().quiz) {
  quizState(); quizChoice = Number(target.dataset.quizChoice);
  resetPuzzle(level().quiz.options[quizChoice] || []);
  cancelRun(); state = initialState(level()); feedback = 'ready'; activeBoard().cancelAnimation?.(state);
  audio.play('block'); render(); return;
}
if(target.hasAttribute('data-loop-done') && !running) { loopOpen = false; audio.play('block'); render(); return; }
if(target.hasAttribute('data-loop-count') && !running) {
  const [key, change] = target.dataset.loopCount.split(':'), delta = Number(change);
  const block = puzzleBlockAtKey(key);
  if (!block || block.type !== LOOP || ![-1, 1].includes(delta)) return;
  const next = Math.max(LOOP_MIN, Math.min(LOOP_MAX, (block.count ?? LOOP_MIN) + delta));
  if (next === block.count) return;
  block.count = next; audio.play('block'); editProgram();
  document.querySelector(`[data-loop-count="${key}:${delta}"]`)?.focus({ preventScroll: true });
  return;
}
if(target.hasAttribute('data-remove') && !running) {
  const key = target.dataset.remove.split('/');
  syncPuzzle(removePuzzleBlock(puzzleWorkspace, key.length === 1 ? CONNECTED_STACK : key[0], Number(key.at(-1))));
  editProgram(); return;
}
switch (target.dataset.action) { case 'guide': showFirstMissionGuide(); break; case 'dismiss-guide': guideDismissed = true; render(); break;  case 'robot-motion': reducedRobotMotion = !reducedRobotMotion; render(); break; case 'home': openHome(); break; case 'chapters': cancelRun(); if (target.classList.contains('start-adventure') && askNameFirst(openChapters)) break; openChapters(); break; case 'story': showStory(); break; case 'certificate': showCertificate(Number(target.dataset.chapter ?? selectedChapter)); break; case 'reset-progress': showResetProgress(); break; case 'menu': e.preventDefault(); openMenu(); break; case 'help': showHelp(); break; case 'sound': sound = !sound; audio.setEnabled(sound); music.setEnabled(sound); save('kesfet-code-sound', sound); if (!sound) companion.stop(); render(); audio.play('on'); break; case 'run': runProgram(); break; case 'stop': cancelRun(); feedback = 'stopped'; render(); break; case 'reset': resetRobot(); break; case 'clear': if (!running) { resetPuzzle(); repeatCount = 1; assisted = false; editProgram(true); } break; case 'hint': hintOpen = !hintOpen; render(); break; case 'demo': runDemo(); break; case 'menu-demo': activeChapter = 0; openLevel(0, 0); runDemo(); break; case 'camera': factory.camera.zoom = 1; factory.resetCamera(); factory.resize(); break; case 'top-view': factory.resetCamera(true); break; case 'zoom-in': factory.zoom(.15); break; case 'zoom-out': factory.zoom(-.15); break; case 'retry-3d': factory.retry(); break; } });
app.addEventListener('keydown', e => { if (view !== 'menu' || !['Enter', ' '].includes(e.key)) return; const chapter = e.target.closest('[data-action="chapter-select"]'); if (!chapter) return; e.preventDefault(); selectedChapter = Number(chapter.dataset.chapter); render(); });
document.addEventListener('keydown', e => { if (view !== 'game' || running || document.querySelector('dialog[open]') || e.ctrlKey || e.altKey || e.metaKey || e.target.closest('select,input,textarea,button,a')) return; const direction = { ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', ArrowLeft: 'left' }[e.key]; if (direction) { e.preventDefault(); addBlock(direction); } if (e.code === 'Space') { e.preventDefault(); runProgram(); } });
window.addEventListener('storage', e => { if (e.key === 'kesfet-code-progress-v2') { progress = normalizeProgress(read(e.key, null)); if (view === 'menu') render(); } if (e.key === MARS_PROGRESS_KEY) { marsProgress = normalizeProgress(read(e.key, null)); if (view === 'menu') render(); } if (e.key === ICE_PROGRESS_KEY) { iceProgress = normalizeProgress(read(e.key, null)); if (view === 'menu') render(); } });
render();
mountTabletSupport({ lang: () => document.documentElement.lang === 'tr' ? 'tr' : 'en' });
startBlinking();
// Never reload over a child's running program; menus are safe to refresh.
startAppUpdates({ lang: () => lang, canInterrupt: () => view === 'menu' && !running });
mountVersionLabel();
