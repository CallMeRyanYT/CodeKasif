/* Code KAŞİF website — language, theme, navigation, hero, worlds, age paths,
   and the install checklist. No dependencies. */
(function () {
  'use strict';
  var CK = window.CK = window.CK || {};
  var root = document.documentElement;
  var $ = function (sel, el) { return (el || document).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };

  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  };
  CK.store = store;
  CK.reducedMotion = function () {
    return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  };

  /* ================= Language ================= */
  var strings = CK.strings;
  var langListeners = [];
  CK.lang = root.getAttribute('lang') === 'tr' ? 'tr' : 'en';

  // English for static copy is whatever index.html shipped with.
  $$('[data-i18n]').forEach(function (el) {
    var key = el.getAttribute('data-i18n');
    if (!(key in strings.en)) strings.en[key] = el.innerHTML;
  });
  $$('[data-i18n-attr]').forEach(function (el) {
    el.getAttribute('data-i18n-attr').split(';').forEach(function (pair) {
      var parts = pair.split(':');
      if (parts.length === 2 && !(parts[1] in strings.en)) strings.en[parts[1]] = el.getAttribute(parts[0]) || '';
    });
  });

  CK.t = function (key, vars) {
    var text = strings[CK.lang][key];
    if (text === undefined) text = strings.en[key];
    if (text === undefined) return key;
    if (vars) Object.keys(vars).forEach(function (name) { text = text.split('{' + name + '}').join(vars[name]); });
    return text;
  };
  CK.pick = function (pair) { return pair[CK.lang === 'tr' ? 1 : 0]; };
  CK.onLang = function (fn) { langListeners.push(fn); };

  function applyStatic() {
    $$('[data-i18n]').forEach(function (el) { el.innerHTML = CK.t(el.getAttribute('data-i18n')); });
    $$('[data-i18n-attr]').forEach(function (el) {
      el.getAttribute('data-i18n-attr').split(';').forEach(function (pair) {
        var parts = pair.split(':');
        if (parts.length === 2) el.setAttribute(parts[0], CK.t(parts[1]));
      });
    });
    $$('.lang-switch [data-lang]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-lang') === CK.lang));
    });
  }

  CK.setLang = function (lang) {
    CK.lang = lang === 'tr' ? 'tr' : 'en';
    root.setAttribute('lang', CK.lang);
    store.set('ck-lang', CK.lang);
    applyStatic();
    langListeners.forEach(function (fn) { fn(CK.lang); });
  };

  $$('.lang-switch [data-lang]').forEach(function (btn) {
    btn.addEventListener('click', function () { CK.setLang(btn.getAttribute('data-lang')); });
  });

  /* ================= Shared helpers ================= */
  CK.icon = function (id, cls) {
    return '<svg class="icon' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#' + id + '"/></svg>';
  };
  /** A tactile code block, used by the playground, the age paths and the hero. */
  CK.blockHTML = function (type, extraClass, badge) {
    var def = CK.blocks[type] || CK.blocks.up;
    return '<span class="cb ' + def.cls + (extraClass ? ' ' + extraClass : '') + '">' + CK.icon(def.icon) +
      '<span class="cb-label">' + CK.t('block.' + type) + '</span>' +
      (badge ? '<em class="cb-badge">' + badge + '</em>' : '') + '</span>';
  };

  /** Swap in the CSS/SVG fallback when an image is missing. */
  CK.watchImg = function (img) {
    var host = img.parentElement;
    function fail() { host.classList.add('img-missing'); }
    function ok() { host.classList.remove('img-missing'); }
    img.addEventListener('error', fail);
    img.addEventListener('load', ok);
    if (img.complete && img.naturalWidth === 0) fail();
  };
  $$('img[data-fallback]').forEach(CK.watchImg);

  /* ================= Theme ================= */
  var themeBtn = $('#themeToggle');
  function syncTheme() {
    var dark = root.getAttribute('data-theme') === 'dark';
    themeBtn.setAttribute('aria-label', CK.t(dark ? 'nav.themeLight' : 'nav.themeDark'));
    themeBtn.setAttribute('aria-pressed', String(dark));
  }
  themeBtn.addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    store.set('ck-theme', next);
    syncTheme();
  });

  /* ================= Navbar ================= */
  var nav = $('#nav'), burger = $('#navBurger'), navLinks = $('#navLinks');
  function setMenu(open) {
    nav.classList.toggle('nav-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', CK.t(open ? 'nav.menuClose' : 'nav.menu'));
  }
  burger.addEventListener('click', function () { setMenu(!nav.classList.contains('nav-open')); });
  navLinks.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
  window.addEventListener('scroll', function () {
    nav.classList.toggle('nav-scrolled', window.scrollY > 8);
  }, { passive: true });

  if ('IntersectionObserver' in window) {
    var linkFor = {};
    $$('a', navLinks).forEach(function (a) { linkFor[a.getAttribute('href').slice(1)] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var link = linkFor[entry.target.id];
        $$('a', navLinks).forEach(function (a) { a.removeAttribute('aria-current'); });
        if (link) link.setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main > section[id]').forEach(function (s) { spy.observe(s); });
  }

  /* ================= Starfields ================= */
  function seeded(seed) { // small deterministic generator so stars do not jump between visits
    return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  }
  $$('.starfield').forEach(function (field, n) {
    // Three still layers of stars; each layer fades as a whole, so the browser animates
    // three pictures instead of a hundred separate dots.
    var rand = seeded(41 + n * 97), count = field.classList.contains('starfield-soft') ? 36 : 60, layers = ['', '', ''];
    for (var i = 0; i < count; i++) {
      var size = rand() < 0.12 ? 4 : rand() < 0.4 ? 3 : 2;
      layers[i % 3] += '<i style="left:' + (rand() * 100).toFixed(2) + '%;top:' + (rand() * 100).toFixed(2) + '%;width:' + size +
        'px;height:' + size + 'px;opacity:' + (0.55 + rand() * 0.45).toFixed(2) + '"></i>';
    }
    field.innerHTML = layers.map(function (stars) { return '<div class="star-layer">' + stars + '</div>'; }).join('');
  });

  /* ================= Hero: KAŞİF greets visitors ================= */
  var kasif = $('#kasif'), kasifLine = $('#kasifLine'), speech = $('#kasifSpeech');
  var sayLive = document.createElement('span');
  sayLive.className = 'sr-only';
  sayLive.setAttribute('aria-live', 'polite');
  speech.appendChild(sayLive);
  var lineIndex = 0, talkTimer = null, mouthTimer = null, cycleTimer = null, happyTimer = null;

  function say(index, announce) {
    var lines = CK.greetings[CK.lang];
    lineIndex = (index + lines.length) % lines.length;
    kasifLine.textContent = lines[lineIndex];
    if (announce) sayLive.textContent = lines[lineIndex];
    speech.classList.remove('pop');
    void speech.offsetWidth; // restart the pop animation
    speech.classList.add('pop');
    kasif.classList.add('is-talking');
    clearTimeout(talkTimer); clearInterval(mouthTimer);
    // The mouth is part of an SVG, which the browser cannot animate on the GPU: a CSS animation
    // there redraws on every screen refresh. Eight class flips a second look the same.
    if (!CK.reducedMotion()) mouthTimer = setInterval(function () { kasif.classList.toggle('mouth-open'); }, 120);
    talkTimer = setTimeout(function () { clearInterval(mouthTimer); kasif.classList.remove('is-talking', 'mouth-open'); }, 1500);
  }
  var heroSeen = true;
  function startCycle() {
    clearInterval(cycleTimer);
    cycleTimer = setInterval(function () { if (!document.hidden && heroSeen) say(lineIndex + 1, false); }, 6000);
  }
  // A blink now and then: one short class change instead of an animation that never rests.
  (function blink() {
    if (!document.hidden && heroSeen && !CK.reducedMotion()) {
      kasif.classList.add('is-blinking');
      setTimeout(function () { kasif.classList.remove('is-blinking'); }, 140);
    }
    setTimeout(blink, 3200 + Math.random() * 2600);
  })();
  kasif.addEventListener('click', function () {
    say(lineIndex + 1, true);
    kasif.classList.add('is-happy');
    clearTimeout(happyTimer);
    happyTimer = setTimeout(function () { kasif.classList.remove('is-happy'); }, 1700);
    startCycle();
  });
  kasifLine.textContent = CK.greetings[CK.lang][0];
  startCycle();

  /* ================= Rest what is off screen ================= */
  // Animations in a part of the page nobody is looking at still cost frames, so each
  // section pauses its own (styles.css: .is-away) until it scrolls back into view.
  if ('IntersectionObserver' in window) {
    var rest = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        entry.target.classList.toggle('is-away', !entry.isIntersecting);
        if (entry.target.id === 'top') heroSeen = entry.isIntersecting;
      });
    }, { rootMargin: '-' + (nav.offsetHeight + 40) + 'px 0px 80px 0px' }); // what sits under the sticky bar counts as away
    $$('main > section, footer').forEach(function (part) { rest.observe(part); });
  }

  /* ================= Worlds journey ================= */
  var worldTabs = $('#worldTabs'), worldIndex = 0;
  var worldEls = {
    panel: $('#worldPanel'), img: $('#worldImg'), no: $('#worldNo'), missions: $('#worldMissions'),
    place: $('#worldPlace'), name: $('#worldName'), desc: $('#worldDesc'), skills: $('#worldSkills'),
    mech: $('#worldMech'), quote: $('#worldQuote'), who: $('#worldQuoteWho'), done: $('#journeyDone'),
    prev: $('#worldPrev'), next: $('#worldNext')
  };

  CK.worlds.forEach(function (world, i) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'station' + (i % 2 === 0 ? ' low' : '') + ' tone-' + world.tone;
    btn.id = 'worldTab' + i;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-controls', 'worldPanel');
    btn.setAttribute('data-world', String(i));
    btn.innerHTML = '<span class="station-thumb"><img src="' + world.img.replace('.webp', '-thumb.webp') + '" alt="" width="168" height="168" decoding="async" loading="lazy"><b>' + (i + 1) + '</b></span>' +
      '<span class="station-name"></span><span class="station-range"></span>';
    worldTabs.appendChild(btn);
    CK.watchImg($('img', btn));
    btn.addEventListener('click', function () { selectWorld(i, false); });
  });
  worldTabs.addEventListener('keydown', function (e) {
    var step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (e.key === 'Home') { e.preventDefault(); selectWorld(0, true); return; }
    if (e.key === 'End') { e.preventDefault(); selectWorld(CK.worlds.length - 1, true); return; }
    if (!step) return;
    e.preventDefault();
    selectWorld((worldIndex + step + CK.worlds.length) % CK.worlds.length, true);
  });
  worldEls.prev.addEventListener('click', function () { selectWorld((worldIndex + CK.worlds.length - 1) % CK.worlds.length, false); });
  worldEls.next.addEventListener('click', function () { selectWorld((worldIndex + 1) % CK.worlds.length, false); });

  function renderWorld() {
    var world = CK.worlds[worldIndex];
    $$('.station', worldTabs).forEach(function (btn, i) {
      var selected = i === worldIndex, w = CK.worlds[i];
      btn.setAttribute('aria-selected', String(selected));
      btn.tabIndex = selected ? 0 : -1;
      btn.classList.toggle('is-done', i < worldIndex);
      $('.station-name', btn).textContent = CK.pick(w.name);
      $('.station-range', btn).textContent = CK.pick(w.place);
    });
    worldEls.panel.setAttribute('aria-labelledby', 'worldTab' + worldIndex);
    worldEls.panel.className = 'world-card tone-' + world.tone;
    if (worldEls.img.getAttribute('src') !== world.img) worldEls.img.setAttribute('src', world.img);
    worldEls.no.textContent = String(worldIndex + 1);
    worldEls.place.textContent = CK.t('worlds.world', { n: worldIndex + 1 }) + ' · ' + CK.pick(world.place);
    worldEls.name.textContent = CK.pick(world.name);
    worldEls.desc.textContent = CK.pick(world.desc);
    worldEls.missions.innerHTML = CK.icon('i-star') + '<span class="mission-label">' + CK.t('worlds.missions', { n: world.count }) + '</span>';
    worldEls.skills.innerHTML = world.skills.map(function (s) {
      return '<li>' + CK.icon('i-check') + '<span>' + CK.pick(s) + '</span></li>';
    }).join('');
    worldEls.mech.innerHTML = world.mech.map(function (m) {
      return '<li>' + CK.icon(CK.mechIcons[m[0]]) + '<span>' + CK.pick(m[1]) + '</span></li>';
    }).join('');
    worldEls.quote.textContent = '“' + CK.pick(world.quote) + '”';
    worldEls.who.textContent = world.transmission ? CK.t('worlds.transmission') : 'KAŞİF';
    worldEls.quote.parentElement.parentElement.classList.toggle('is-transmission', !!world.transmission);
    worldEls.done.style.strokeDashoffset = String(100 - (worldIndex / (CK.worlds.length - 1)) * 100);
  }
  function selectWorld(i, focusTab) {
    worldIndex = i;
    renderWorld();
    worldEls.panel.classList.remove('swap');
    void worldEls.panel.offsetWidth;
    worldEls.panel.classList.add('swap');
    if (focusTab) $('#worldTab' + i).focus();
  }

  /* ================= Age paths ================= */
  var pathTabs = $('#pathTabs'), pathIndex = 0;
  var pathEls = {
    panel: $('#pathPanel'), level: $('#pathLevel'), name: $('#pathName'), desc: $('#pathDesc'),
    learn: $('#pathLearn'), note: $('#pathNote'), palette: $('#pathPalette'), stack: $('#pathStack')
  };
  CK.paths.forEach(function (path, i) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'path-tab pt-' + path.color;
    btn.id = 'pathTab' + i;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-controls', 'pathPanel');
    btn.innerHTML = '<span class="pt-level"></span><strong class="pt-name"></strong><span class="pt-age"></span>';
    pathTabs.appendChild(btn);
    btn.addEventListener('click', function () { selectPath(i, false); });
  });
  pathTabs.addEventListener('keydown', function (e) {
    var step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    selectPath((pathIndex + step + CK.paths.length) % CK.paths.length, true);
  });

  function renderPath() {
    var path = CK.paths[pathIndex];
    $$('.path-tab', pathTabs).forEach(function (btn, i) {
      var selected = i === pathIndex, p = CK.paths[i];
      btn.setAttribute('aria-selected', String(selected));
      btn.tabIndex = selected ? 0 : -1;
      $('.pt-level', btn).textContent = CK.t('paths.level', { n: i + 1 });
      $('.pt-name', btn).textContent = CK.pick(p.gameName);
      $('.pt-age', btn).textContent = CK.t('paths.ages', { a: p.ages });
    });
    pathEls.panel.setAttribute('aria-labelledby', 'pathTab' + pathIndex);
    pathEls.panel.className = 'path-panel pp-' + path.color;
    pathEls.level.textContent = CK.t('paths.level', { n: pathIndex + 1 }) + ' · ' + CK.t('paths.ages', { a: path.ages }) + (path.world ? ' · ' + CK.pick(path.world) : '');
    pathEls.name.textContent = CK.pick(path.name);
    pathEls.desc.textContent = CK.pick(path.desc);
    pathEls.learn.innerHTML = path.learn.map(function (s) {
      return '<li>' + CK.icon('i-check') + '<span>' + CK.pick(s) + '</span></li>';
    }).join('');
    pathEls.note.hidden = !path.note;
    pathEls.note.textContent = path.note ? CK.pick(path.note) : '';
    pathEls.palette.innerHTML = path.blocks.map(function (b) {
      var state = b[1] || '';
      var badge = state === 'new' ? CK.t('block.new') : state === 'soon' ? CK.t('block.soon') : '';
      return CK.blockHTML(b[0], state ? 'is-' + state : '', badge);
    }).join('');
    pathEls.stack.innerHTML = '<span class="cb cb-start">' + CK.icon('i-play') + '<span class="cb-label">' + CK.t('block.start') + '</span></span>' +
      path.stack.map(function (b) { return CK.blockHTML(b[0], b[1] || ''); }).join('');
  }
  function selectPath(i, focusTab) {
    pathIndex = i;
    renderPath();
    pathEls.panel.classList.remove('swap');
    void pathEls.panel.offsetWidth;
    pathEls.panel.classList.add('swap');
    if (focusTab) $('#pathTab' + i).focus();
  }

  /* ================= Install checklist ================= */
  var stepBoxes = $$('#installSteps input[type="checkbox"]');
  var saved = (store.get('ck-install') || '').split(',');
  function syncSteps() {
    var done = 0;
    stepBoxes.forEach(function (box) {
      box.closest('.step').classList.toggle('is-done', box.checked);
      if (box.checked) done++;
    });
    $('#guideCount').textContent = done + '/' + stepBoxes.length;
    $('#guideBar').style.width = (done / stepBoxes.length * 100) + '%';
    $('#guideDone').hidden = done !== stepBoxes.length;
  }
  stepBoxes.forEach(function (box) {
    box.checked = saved.indexOf(box.getAttribute('data-step')) >= 0;
    box.addEventListener('change', function () {
      store.set('ck-install', stepBoxes.filter(function (b) { return b.checked; }).map(function (b) { return b.getAttribute('data-step'); }).join(','));
      syncSteps();
    });
  });

  /* ================= Start ================= */
  $('#year').textContent = String(new Date().getFullYear());
  CK.onLang(function () {
    syncTheme();
    setMenu(nav.classList.contains('nav-open'));
    say(lineIndex, false);
    renderWorld();
    renderPath();
  });
  applyStatic();
  syncTheme();
  setMenu(false);
  renderWorld();
  renderPath();
  syncSteps();
})();
