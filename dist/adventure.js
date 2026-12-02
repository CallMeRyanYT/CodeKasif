import { CHAPTERS, LEVELS, WORLDS } from './levels.js';
import { brandMarkup } from './brand.js';
import { chapterMissionCount } from './chapter-config.js';
import { hasCertificate } from './certificate.js';
import { MARS_MAZES } from './mars-missions.js';
import { ICE_MAZES } from './ice-missions.js';
import { PLANETS, PLANET_FACTS } from './planet-facts.js';

// A quiet KAŞİF in the top-left corner of every world map (no mission sits there on
// any of the three maps) shows a space fact about the world's planet. Each tap shows
// the next one. He does not speak: the text is enough on a map children browse.
let mapFactTurn = Math.floor(Math.random() * 15);
const factFor = (chapter, lang, turn) => {
  const list = PLANET_FACTS[PLANETS[chapter]] || [];
  return list.length ? list[((turn % list.length) + list.length) % list.length][lang === 'tr' ? 1 : 0] : '';
};
export function mapFactMarkup(chapter, lang) {
  if (!PLANETS[chapter]) return '';
  const label = lang === 'tr' ? 'Biliyor muydun?' : 'Did you know?';
  const hint = lang === 'tr' ? 'Yeni bilgi için dokun' : 'Tap for another fact';
  return `<button class="map-fact" data-action="map-fact" data-chapter="${chapter}" data-fact-lang="${lang}" aria-live="polite" aria-label="${label} ${escape(factFor(chapter, lang, mapFactTurn))} · ${hint}"><img class="map-fact-robot" src="/assets/level-one-robot.webp" alt="" draggable="false"><span class="map-fact-bubble"><b>${label}</b><span class="map-fact-text">${escape(factFor(chapter, lang, mapFactTurn))}</span><small>${hint} ›</small></span></button>`;
}
/** Tap on the map robot: the next fact, in place (no re-render of the map). */
export function nextMapFact(button) {
  if (!button) return;
  mapFactTurn += 1;
  const lang = button.dataset.factLang, fact = factFor(Number(button.dataset.chapter), lang, mapFactTurn);
  const text = button.querySelector('.map-fact-text');
  if (text) text.textContent = fact;
  button.setAttribute('aria-label', `${lang === 'tr' ? 'Biliyor muydun?' : 'Did you know?'} ${fact}`);
  button.classList.remove('is-new'); void button.offsetWidth; button.classList.add('is-new');
}

// World 2's fifteen missions follow a rover trail across the desert of the wide
// Mars map (mars-map.webp, 3:2): from the base dome (bottom left) over the bridge
// to the rocket pad (top right). x and y are % of the picture.
export const MARS_ROUTE = [[19.5,68.4],[28,67.4],[36.5,63.5],[42.3,56.6],[39.1,48.8],[33.9,42],[39.1,35.2],[46.9,32.2],[54.7,36.1],[61.8,42],[69,46.9],[72.9,40],[69,32.2],[78.1,25.4],[91.1,17.1]];
/** A smooth trail through the route points, as an SVG path in a 100×100 box. */
export function trailPath(points) {
  let d = `M${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [points[i - 1] || points[i], points[i], points[i + 1], points[i + 2] || points[i + 1]];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1.map(n => n.toFixed(1)).join(' ')} ${c2.map(n => n.toFixed(1)).join(' ')} ${p2.join(' ')}`;
  }
  return d;
}
const missionNames = (mission, chapter) => (chapter === 1 && MARS_MAZES[mission.id]?.names) || (chapter === 2 && ICE_MAZES[mission.id]?.names) || mission.names;

// World 3's fifteen missions follow the painted snow road of the wide ice map
// (ice-map.webp, 3:2): from the dome (bottom left) over the ice bridge, round the
// lake terrace, back along the long road and up to the orb station (top right).
export const ICE_ROUTE = [[17.7,77.1],[25.5,74],[32.6,70.3],[39.1,71.1],[59.4,76.2],[73.3,76.8],[84.7,70.3],[79,61.2],[74.1,54.9],[60.2,50.3],[48.1,45.6],[57.8,39.8],[66.5,34.6],[74.1,26.4],[83.7,18.2]];

// HTML-safe text. (Without this, the browser's old URL-encoding escape() was used
// by mistake and names showed up as "Wake%20Up%2C...".)
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Explorer's fifteen missions follow the road on the wide floating-island map
// (journey-map.webp, 3:2): from the meadow (left), over both bridges, to the
// KEŞFET-1 launch pad beside the rocket (top right). x and y are % of the picture.
export const EXPLORER_ROUTE = [[13,67.4],[19,64.2],[24.8,60.3],[28,52.6],[33.9,49.5],[40,50.6],[46.4,50.9],[52.5,49],[57.2,43.3],[63.3,41],[69.5,38.4],[75.3,35.3],[80.1,29.8],[85.8,26.1],[82.4,20]];

function buildingSigns(chapter, map = false) {
  // Neptune's island (world 3) has no sign to tidy.
  if (chapter === 2 && !map) return '';
  const sign = map ? [81,1268,100,-6,15]
    : [[224,308,84,-1,13],[203,374,88,-2,13],[175,348,111,1,14]][chapter];
  const [x,y,width,angle,size] = sign;
  const finish = `lab-finish-${map?'map':'card'}-${chapter}`;
  return `<svg class="${map?'map-building-signs':'building-signs'}" viewBox="0 0 ${map?'1024 1536':'512 1024'}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${finish}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${chapter===1?'#efdfc9':'#f0f0e9'}" stop-opacity=".72"/><stop offset="1" stop-color="${chapter===1?'#ba9c7e':'#b8c5c5'}" stop-opacity=".48"/></linearGradient></defs><g transform="translate(${x} ${y}) rotate(${angle}) skewX(-5)"><path d="M-5 ${-size-3} Q${width/2} ${-size+1} ${width+5} ${-size-3} L${width+5} 4 Q${width/2} 7 -5 4Z" fill="url(#${finish})"/><path d="M-5 4 Q${width/2} 7 ${width+5} 4" fill="none" stroke="#55696b" stroke-opacity=".2" stroke-width=".6"/><text x="0" y="0" textLength="${width}" lengthAdjust="spacingAndGlyphs" font-family="Arial,sans-serif" font-weight="700" font-size="${size}"><tspan fill="#293d40">Keşfet</tspan><tspan fill="#d36517"> lab</tspan></text></g></svg>`;
}

// Drifting weather over each map: Earth's cloud wisps, Mars dust, Neptune's icy fog.
// Two big soft layers per map, painted once from CSS gradients and only slid sideways
// (GPU transform), so tablets never repaint the map the way falling snow did.
const weather = chapter => `<div class="map-weather weather-${['earth', 'mars', 'neptune'][chapter]}" aria-hidden="true"><i class="wx wx-a"></i><i class="wx wx-b"></i></div>`;
function livingScenery(chapter=0, card=false) {
  if(card)return `<canvas class="chapter-animation" data-illustration="chapter" data-chapter="${chapter}" data-src="/assets/chapter-islands.webp" aria-hidden="true"></canvas>`;
  // Chapter 2 is Mars: no terrestrial wildlife or flowing-water effects.
  if (chapter === 1) return weather(1);
  // The ice map is still: falling snow kept tablets redrawing the whole map.
  if (chapter === 2) return weather(2);
  // The wide Explorer map: its rivers and waterfalls flow, and birds fly over it.
  return weather(0) + `<canvas class="water-texture" data-illustration="water" data-water="wide" data-src="/assets/journey-map.webp" data-mask="/assets/journey-map-water-mask.png" aria-hidden="true"></canvas><canvas class="bird-layer" data-illustration="birds" aria-hidden="true"></canvas>`;
}

export function adventureMenu({ page, chapter, world, lang, progress, sound, theme, unlockAll, motion = true }) {
  const t = (en, tr) => lang === 'tr' ? tr : en;
  const l = pair => escape(pair[lang === 'tr' ? 1 : 0]);
  const missionCount = chapterMissionCount(chapter);
  const stars = progress.stars.slice(0, missionCount).reduce((sum, n) => sum + n, 0);
  const maxStars = missionCount * 3;
  const crystals = progress.stars.slice(0, missionCount).filter(n => n > 0).length;
  const worldCount = Math.ceil(missionCount / 5);
  const names = [t('EXPLORER', 'KAŞİF'), t('INVENTOR', 'MUCİT'), t('CODE MASTER', 'KOD USTASI')];
  const brand = `<div class="adventure-brand">${brandMarkup()}</div>`;
  const controls = `<div class="adventure-tools"><button data-action="sound" aria-label="${t(sound ? 'Turn sound off' : 'Turn sound on', sound ? 'Sesi kapat' : 'Sesi aç')}" aria-pressed="${sound}"><span class="sound-note ${sound?'':'is-muted'}" aria-hidden="true">♫</span></button><div class="adventure-languages"><button data-lang="en" aria-pressed="${lang === 'en'}">EN</button><button data-lang="tr" aria-pressed="${lang === 'tr'}">TR</button></div></div>`;
  let content, hud = '';
  if (page === 'home') {
    content = `<div class="original-robot-scene" aria-hidden="true"><canvas data-illustration="robot"></canvas></div><section class="home-content">${brand}<p class="adventure-tagline">${t('Small steps. Extraordinary discoveries.', 'Küçük adımlar. Büyük keşifler.')}</p><h1 class="sr-only">${t('CodeKAŞİF coding adventure', 'CodeKAŞİF kodlama macerası')}</h1><button class="space-button start-adventure" data-action="chapters"><span>▶</span>${t('PLAY', 'OYUNA BAŞLA')}</button><button class="space-button blue" data-action="reset-progress">↶ ${t('RESET PROGRESS', 'İLERLEMEYİ SIFIRLA')}</button><button class="story-link" data-action="story">▶ ${t('Watch the story', 'Hikâyeyi izle')}</button><p class="home-quote">${t('Code a better tomorrow.', 'Daha iyi bir gelecek için kodla.')}</p></section>`;
  } else if (page === 'chapters') {
    content = `<h1 class="sr-only">${t('Choose your level','Seviyeni seç')}</h1><section class="planet-cards">${CHAPTERS.map((c, i) => `<article class="planet-card planet-${i}"><div class="planet-art" aria-hidden="true">${livingScenery(i,true)}${buildingSigns(i)}</div><div class="planet-copy"><span class="planet-number">${i + 1}</span><span class="space-eyebrow">${t('LEVEL', 'SEVİYE')} ${i + 1}</span><h2>${names[i]}</h2><button class="space-button" data-action="choose-path" data-path="${i}">${t('START', 'BAŞLA')} <span>›</span></button></div></article>`).join('')}</section><p class="adventure-motto">${t('“Today’s little ideas build tomorrow’s wonderful world.”', '“Bugünün küçük fikirleri, yarının güzel dünyasını inşa eder.”')}</p>`;
  } else {
    const w = WORLDS[world];
    // Authored against the road, bridges and clearings in the terrain artwork.
    const positions = chapter === 0 ? EXPLORER_ROUTE : chapter === 1 ? MARS_ROUTE : chapter === 2 ? ICE_ROUTE : [[18,93],[31,90],[48,91],[62,89],[64,84],[62,80],[70,76],[71,72],[60,69],[44,67],[37,63],[42,59],[53,56],[57,52],[49,48],[35,45],[28,41],[33,38],[44,34],[37,30],[35,26],[48,24],[56,28],[70,30],[84,27],[81,20],[62,17],[55,14],[78,16],[88,11]];

    const segment = LEVELS.slice(0, missionCount);
    // Stars and crystals, top right where the logo used to be.
    hud = `<div class="map-hud" aria-label="${t(`${stars} of ${maxStars} stars, ${crystals} of ${missionCount} crystals`, `${maxStars} yıldızdan ${stars}, ${missionCount} kristalden ${crystals}`)}"><span class="map-hud-item"><img src="/assets/icons/star.svg" alt=""><b>${stars}</b><small>/${maxStars}</small></span><span class="map-hud-item"><img src="/assets/icons/crystal.svg" alt=""><b>${crystals}</b><small>/${missionCount}</small></span>${chapter <= 2 && hasCertificate(progress.stars) ? `<button class="map-hud-item map-certificate" data-action="certificate" data-chapter="${chapter}" aria-label="${t('Your certificate', 'Sertifikan')}"><img src="/assets/icons/star.svg" alt="">${t('Certificate', 'Sertifika')}</button>` : ''}</div>`;
    content = `<header class="map-heading"><button class="space-back" data-action="chapters">‹ ${t('Back', 'Geri')}</button><div><span class="space-eyebrow">${names[chapter]} · ${t(`${missionCount} MISSIONS · ${worldCount} WORLDS`, `${missionCount} GÖREV · ${worldCount} DÜNYA`)}</span><h1>${t('Your adventure map', 'Macera haritan')}</h1></div></header><div class="map-layout${chapter <= 2 ? ' map-layout-fitted' : ''}"><aside class="map-sidebar" hidden>${brand}<strong class="space-score">★ ${stars} / ${maxStars}</strong><div class="mission-brief"><span class="space-eyebrow">${t('LEVEL', 'SEVİYE')} ${chapter + 1}</span><h2>${names[chapter]}</h2><p>${l(w.story)}</p><ul><li>★ ${t(`${missionCount} missions`, `${missionCount} görev`)}</li><li>♟ ${l(CHAPTERS[chapter].age)}</li><li>⚑ ${t('One big adventure', 'Büyük bir macera')}</li></ul>${chapter ? `<small>${t('Preview: this age path currently shares the Explorer missions, with extra turning commands.', 'Önizleme: bu yaş yolu şu anda ek dönüş komutlarıyla Kâşif görevlerini kullanır.')}</small>` : ''}</div><button class="space-button blue" data-action="story">▣ ${t('Read the story', 'Hikâyeyi oku')}</button></aside><section class="journey-map all-missions chapter-map-${chapter}${chapter === 1 ? ' chapter-map-0 mars-map' : chapter === 2 ? ' chapter-map-0 ice-map' : ''}" aria-label="${t('Mission map', 'Görev haritası')}"><div class="map-scenery" aria-hidden="true"><img src="${['/assets/journey-map.webp','/assets/mars-map.webp','/assets/ice-map.webp'][chapter]}" alt=""></div>${livingScenery(chapter)}${chapter === 0 ? '' : chapter === 1 ? `<svg class="mars-trail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="mars-trail-edge" d="${trailPath(MARS_ROUTE)}"/><path class="mars-trail-road" d="${trailPath(MARS_ROUTE)}"/><path class="mars-trail-tracks" d="${trailPath(MARS_ROUTE)}"/></svg>` : chapter === 2 ? '' : buildingSigns(chapter,true)}<svg class="ridge-stairs" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M84 27 Q88 23 81 20 Q72 18 62 17 L55 14"/></svg>${segment.map((mission, n) => { const index = n; const earned = progress.stars[index]; const open = unlockAll || index === 0 || progress.stars[index - 1] > 0; const finale = chapter <= 2 && n === segment.length - 1; return `<button class="mission-node ${earned ? 'earned' : ''}${finale ? ' node-finale' : ''}" style="--x:${positions[n][0]}%;--y:${positions[n][1]}%" data-level="${index}" ${open ? '' : 'disabled'} aria-label="${t('Mission', 'Görev')} ${mission.id}: ${l(missionNames(mission, chapter))} · ${earned}/3 ${t('stars','yıldız')}"><span class="node-orb">${open ? mission.id : '🔒'}</span><span class="node-stars" aria-hidden="true">${[1,2,3].map(s => `<i class="${s <= earned ? 'lit' : ''}">★</i>`).join('')}</span><span class="node-title">${l(missionNames(mission, chapter))}</span></button>`; }).join('')}${chapter <= 2 ? '<div class="map-traveler" hidden aria-hidden="true"><img src="/assets/level-one-robot.webp" alt="" draggable="false"></div>' : ''}<p class="map-caption">${t('Pick a mission. Build a route. Make a discovery.', 'Bir görev seç. Bir rota oluştur. Yeni şeyler keşfet.')}</p></section></div>${chapter <= 2 ? mapFactMarkup(chapter, lang) : ''}`;
  }
  return `<main class="adventure-shell adventure-${page}"><div class="adventure-top">${page === 'home' ? '' : '<button class="space-back" data-action="home">⌂ '+t('Main menu','Ana menü')+'</button>'}${hud}${controls}</div>${content}</main>`;
}


