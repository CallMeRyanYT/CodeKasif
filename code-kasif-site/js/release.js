/* Code KAŞİF website — live GitHub Release details, QR code and copy link.
   The page ships with the last known release baked in, so the download card is
   complete straight away and stays correct if GitHub rate-limits the request. */
(function () {
  'use strict';
  var CK = window.CK;
  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  var FALLBACK = { tag: 'v1.0.7', date: '2026-12-09T08:34:24Z', size: 25360026, downloads: null, url: CK.links.releases };
  var CACHE_KEY = 'ck-release', CACHE_MS = 30 * 60 * 1000, TIMEOUT_MS = 7000;
  var current = { data: FALLBACK, state: 'checking' };

  function locale() { return CK.lang === 'tr' ? 'tr-TR' : 'en-GB'; }
  function formatSize(bytes) {
    var mb = bytes / 1048576;
    try { return mb.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' MB'; }
    catch (e) { return mb.toFixed(1) + ' MB'; }
  }
  function formatDate(iso) {
    var date = new Date(iso);
    if (isNaN(date.getTime())) return '—';
    try { return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', year: 'numeric' }).format(date); }
    catch (e) { return date.toISOString().slice(0, 10); }
  }
  function formatCount(n) {
    try { return n.toLocaleString(locale()); } catch (e) { return String(n); }
  }
  function setAll(name, text) {
    $$('[data-release="' + name + '"]').forEach(function (el) { el.textContent = text; });
  }

  function render() {
    var data = current.data;
    setAll('version', data.tag);
    setAll('size', formatSize(data.size));
    setAll('date', formatDate(data.date));
    var hasCount = typeof data.downloads === 'number';
    $('#dlCountWrap').hidden = !hasCount;
    if (hasCount) setAll('downloads', formatCount(data.downloads));
    $('#dlNotes').setAttribute('href', data.url || CK.links.releases);
    var status = $('#dlStatus');
    status.setAttribute('data-state', current.state);
    $('#dlStatusText').textContent = CK.t(current.state === 'live' ? 'dl.live' : current.state === 'checking' ? 'dl.checking' : 'dl.cached');
  }

  /** Reduce the GitHub API answer to the five facts the page shows. */
  function parseRelease(json) {
    if (!json || typeof json.tag_name !== 'string' || !Array.isArray(json.assets)) return null;
    var apks = json.assets.filter(function (a) { return a && typeof a.name === 'string' && /\.apk$/i.test(a.name); });
    if (!apks.length) return null;
    var main = apks.filter(function (a) { return a.name === 'CodeKasif.apk'; })[0] || apks[0];
    var downloads = apks.reduce(function (sum, a) { return sum + (Number(a.download_count) || 0); }, 0);
    var url = typeof json.html_url === 'string' && json.html_url.indexOf('https://github.com/') === 0 ? json.html_url : CK.links.releases;
    return {
      tag: json.tag_name.slice(0, 24),
      date: json.published_at || main.updated_at || FALLBACK.date,
      size: Number(main.size) || FALLBACK.size,
      downloads: downloads,
      url: url
    };
  }

  function readCache() {
    try {
      var cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (cached && cached.data && typeof cached.data.tag === 'string' && typeof cached.t === 'number') return cached;
    } catch (e) { /* ignore a broken cache */ }
    return null;
  }

  function load() {
    var cached = readCache();
    if (cached && Date.now() - cached.t < CACHE_MS) {
      current = { data: cached.data, state: 'live' };
      render();
      return;
    }
    if (cached) current.data = cached.data; // older than 30 minutes, still better than the baked-in copy
    render();

    if (!window.fetch) { current.state = 'fallback'; render(); return; }
    var controller = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (controller) controller.abort(); }, TIMEOUT_MS);
    fetch(CK.links.api, { headers: { Accept: 'application/vnd.github+json' }, signal: controller ? controller.signal : undefined })
      .then(function (res) {
        if (!res.ok) throw new Error('GitHub answered ' + res.status); // 403 when rate-limited
        return res.json();
      })
      .then(function (json) {
        var data = parseRelease(json);
        if (!data) throw new Error('No APK in the latest release');
        current = { data: data, state: 'live' };
        try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), data: data })); } catch (e) { /* private mode */ }
      })
      .catch(function () { current.state = 'fallback'; })
      .then(function () { clearTimeout(timer); render(); });
  }

  /* ---------- QR code for the direct APK link ---------- */
  function drawQr() {
    var box = $('#qrBox');
    if (typeof window.qrcode !== 'function') {
      box.classList.add('qr-missing');
      box.textContent = '';
      var link = document.createElement('a');
      link.href = CK.links.apk;
      link.textContent = CK.links.apk;
      box.appendChild(document.createTextNode(CK.t('dl.qrFail')));
      box.appendChild(link);
      return;
    }
    var qr = window.qrcode(0, 'M');
    qr.addData(CK.links.apk);
    qr.make();
    var count = qr.getModuleCount(), quiet = 3, size = count + quiet * 2, path = '';
    for (var r = 0; r < count; r++) {
      for (var c = 0; c < count; c++) {
        if (qr.isDark(r, c)) path += 'M' + (c + quiet) + ' ' + (r + quiet) + 'h1v1h-1z';
      }
    }
    box.innerHTML = '<svg viewBox="0 0 ' + size + ' ' + size + '" shape-rendering="crispEdges" aria-hidden="true">' +
      '<rect width="' + size + '" height="' + size + '" fill="#ffffff"/><path d="' + path + '" fill="#061a3b"/></svg>';
  }

  /* ---------- Copy link ---------- */
  var copyDone = $('#copyDone'), copyTimer = null;
  $('#copyLink').addEventListener('click', function () {
    function shown(text) {
      copyDone.textContent = text;
      clearTimeout(copyTimer);
      copyTimer = setTimeout(function () { copyDone.textContent = ''; }, 6000);
    }
    function failed() { shown(CK.t('dl.copyFail') + CK.links.apk); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(CK.links.apk).then(function () { shown(CK.t('dl.copied')); }, failed);
    } else { failed(); }
  });

  $$('[data-apk-link]').forEach(function (a) { a.setAttribute('href', CK.links.apk); });
  CK.onLang(function () { render(); copyDone.textContent = ''; });
  CK.release = { parse: parseRelease };
  drawQr();
  load();
})();
