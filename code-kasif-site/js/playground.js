/* The playable demo in the "Try it" section.

   The demo is the game itself (demo/index.html runs the game's own modules and
   stylesheets) inside a frame. This script only looks after the frame: it loads it
   when the visitor gets near, gives it a tablet-like size on every screen, keeps its
   language in step with the site and lets it rest while it is off screen. */
(function () {
  'use strict';
  var CK = window.CK;
  var root = document.getElementById('playground');
  var stage = document.getElementById('demoStage');
  var frame = document.getElementById('demoFrame');
  if (!CK || !root || !stage || !frame) return;

  var loaded = false, ready = false, onScreen = false;

  function tell(message) {
    if (!loaded || !frame.contentWindow) return;
    message.source = 'ck-site';
    try { frame.contentWindow.postMessage(message, '*'); } catch (e) { /* the frame is still loading */ }
  }

  /* The game is made for tablets and computers, so the frame always has a tablet's
     size. Wide screens show it at full size; narrower ones show a landscape tablet
     scaled down; phones show the game's portrait layout scaled down. */
  function size() {
    var width = stage.clientWidth;
    if (!width) return;
    var w, h;
    if (width >= 900) {
      w = width;
      h = Math.round(Math.max(540, Math.min(width * 0.644, window.innerHeight - 120)));
    } else if (width >= 600) { w = 900; h = 600; }
    else { w = 640; h = 880; }
    var scale = width / w;
    frame.style.width = w + 'px';
    frame.style.height = h + 'px';
    frame.style.transform = scale === 1 ? '' : 'scale(' + scale + ')';
    stage.style.height = Math.round(h * scale) + 'px';
  }

  // Starting the game costs the browser a few hundred milliseconds of work, so it waits
  // until the page itself has finished loading and the browser has a quiet moment.
  var pageLoaded = document.readyState === 'complete', wanted = false;
  function load() {
    if (loaded) return;
    if (!pageLoaded) { wanted = true; return; }
    loaded = true;
    var go = function () { frame.src = frame.getAttribute('data-src') + '?lang=' + CK.lang; };
    if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 2000 }); else setTimeout(go, 300);
  }
  window.addEventListener('load', function () { pageLoaded = true; if (wanted) load(); });

  window.addEventListener('message', function (event) {
    var data = event.data;
    if (!data || data.source !== 'ck-demo' || event.source !== frame.contentWindow) return;
    if (data.type === 'ready') {
      ready = true;
      root.classList.add('is-ready');
      tell({ type: 'lang', lang: CK.lang });
      tell({ type: 'visible', visible: onScreen && !document.hidden });
    }
    // The demo is one mission. Its last box offers two ways on: back to the site (the top
    // of the page) or the download section with the QR code and install guide.
    if (data.type === 'back' || data.type === 'download') {
      var target = document.getElementById(data.type === 'download' ? 'download' : 'top');
      var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (target) target.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
      if (history.replaceState) history.replaceState(null, '', data.type === 'download' ? '#download' : location.pathname + location.search);
    }
  });

  CK.onLang(function () { if (ready) tell({ type: 'lang', lang: CK.lang }); });
  document.addEventListener('visibilitychange', function () { if (ready) tell({ type: 'visible', visible: onScreen && !document.hidden }); });

  var resizeTimer = 0;
  window.addEventListener('resize', function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(size, 120); });
  size();

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) { if (entries[0].isIntersecting) load(); }, { rootMargin: '700px 0px' }).observe(stage);
    new IntersectionObserver(function (entries) {
      onScreen = entries[0].isIntersecting;
      if (ready) tell({ type: 'visible', visible: onScreen && !document.hidden });
    }, { rootMargin: '-68px 0px 0px 0px' }).observe(stage);
  } else { onScreen = true; load(); }
})();
