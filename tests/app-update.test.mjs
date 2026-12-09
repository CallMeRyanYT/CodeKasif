import test from 'node:test';
import assert from 'node:assert/strict';
import { downloadOptions, readyBundle, staleBundles, stallGuard, STALL_MS } from '../dist/app-update.js';
import { fileManifest, fileHash } from '../scripts/build-update.mjs';

const SITE = 'https://codekasif.vercel.app/app-update.json';

test('Fast updates: the site lists every file by hash and tablets fetch only what they lack', () => {
  const entries = [{ name: 'index.html', data: Buffer.from('<p>hi</p>') }, { name: 'assets/a.webp', data: Buffer.from([1, 2, 3]) }];
  const files = fileManifest(entries);
  assert.deepEqual(files[0], { file_name: 'index.html', file_hash: fileHash(entries[0].data), download_url: `/app-update/files/${fileHash(entries[0].data)}` });
  assert.match(files[1].file_hash, /^[0-9a-f]{64}$/);
  // The same bytes always get the same address, so unchanged files stay cached.
  assert.equal(fileManifest([{ name: 'other/name.webp', data: Buffer.from([1, 2, 3]) }])[0].download_url, files[1].download_url);

  const manifest = { version: 'game-abc', url: '/app-update/code-kasif-game-abc.zip', sha256: 'f'.repeat(64), files };
  const options = downloadOptions(manifest, SITE);
  assert.equal(options.manifest.length, 2);
  assert.equal(options.manifest[0].download_url, `https://codekasif.vercel.app/app-update/files/${files[0].file_hash}`);
  assert.equal(options.manifest[0].file_name, 'index.html');
  // The zip stays available as the fallback.
  assert.equal(options.url, 'https://codekasif.vercel.app/app-update/code-kasif-game-abc.zip');
  assert.equal(downloadOptions({ ...manifest, files: [] }, SITE).manifest, undefined);
});

test('A copy that finished downloading is installed without downloading it again', () => {
  const bundles = [{ id: 'a', version: 'game-old', status: 'success' }, { id: 'b', version: 'game-new', status: 'pending' }];
  assert.equal(readyBundle(bundles, 'game-new').id, 'b', 'downloaded but never installed (cut off by a restart)');
  assert.equal(readyBundle([{ id: 'c', version: 'game-new', status: 'downloading' }], 'game-new'), null);
  assert.equal(readyBundle([], 'game-new'), null);
});

test('Downloads a restart left unfinished are cleared, never the running game', () => {
  const bundles = [
    { id: 'builtin', version: 'builtin', status: 'success' },
    { id: 'run', version: 'game-now', status: 'success' },
    { id: 'stuck', version: 'game-new', status: 'downloading' },
    { id: 'broken', version: 'game-x', status: 'error' },
    { id: 'ready', version: 'game-new', status: 'pending' }
  ];
  assert.deepEqual(staleBundles(bundles, 'run').map(b => b.id), ['stuck', 'broken']);
  assert.deepEqual(staleBundles([{ id: 'run', status: 'downloading' }], 'run'), []);
});

test('A stalled download gives up instead of showing the update screen forever', async () => {
  const pending = [];
  const timers = { set: (fn, ms) => { pending.push({ fn, ms }); return pending.length; }, clear: id => { if (pending[id - 1]) pending[id - 1].fn = null; } };
  const never = new Promise(() => {});
  const guard = stallGuard(never, 60000, timers);
  guard.alive(); // progress arrived: the minute starts again
  const live = pending.filter(t => t.fn);
  assert.equal(live.length, 1);
  assert.equal(live[0].ms, 60000);
  live[0].fn(); // a minute with no progress
  await assert.rejects(guard.promise, /stopped/);

  const ok = stallGuard(Promise.resolve({ id: 'b' }), 60000, timers);
  assert.deepEqual(await ok.promise, { id: 'b' });
});

test('A big update on a slow phone is given four minutes between progress reports', async () => {
  // The plugin reports nothing for the last third of the files, so one minute was too short.
  assert.equal(STALL_MS, 240000);
  const pending = [];
  const timers = { set: (fn, ms) => { pending.push({ fn, ms }); return pending.length; }, clear: () => {} };
  const guard = stallGuard(new Promise(() => {}), undefined, timers);
  assert.equal(pending[0].ms, 240000);
  pending[0].fn();
  await assert.rejects(guard.promise, /no progress for 4 minutes/);
});

// --- The whole update check, run like a tablet runs it --------------------
import { runUpdateCheck, browserTimers, newerApp, UPDATE_MANIFEST } from '../dist/app-update.js';

/** Android's WebView: setTimeout called as a method of another object throws. */
function withWebViewTimers(fn) {
  const realSet = globalThis.setTimeout, realClear = globalThis.clearTimeout;
  globalThis.setTimeout = function (callback, ms) { if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation'); return realSet(callback, ms); };
  globalThis.clearTimeout = function (id) { if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation'); return realClear(id); };
  return Promise.resolve().then(fn).finally(() => { globalThis.setTimeout = realSet; globalThis.clearTimeout = realClear; });
}

function fakeTablet({ bundles = [], download, running = 'game-old', manifestVersion = 'game-new' } = {}) {
  const calls = { delete: [], set: [], next: [], download: 0, banners: [] }, listeners = [];
  const Updater = {
    current: async () => ({ native: '1.0.1', bundle: { id: 'now' } }),
    list: async () => ({ bundles }),
    delete: async ({ id }) => { calls.delete.push(id); },
    addListener: async (name, fn) => { listeners.push(fn); return { remove() {} }; },
    download: options => { calls.download++; calls.options = options; return download ? download(listeners) : Promise.resolve({ id: 'fresh', version: options.version }); },
    set: async ({ id }) => { calls.set.push(id); },
    next: async ({ id }) => { calls.next.push(id); }
  };
  const status = {};
  const deps = {
    Updater, running, state: {},
    fetchManifest: async () => ({ version: manifestVersion, url: '/app-update/x.zip', sha256: 'f'.repeat(64), minNativeVersion: '1.0.1', files: [{ file_name: 'a.js', file_hash: 'a'.repeat(64), download_url: '/app-update/files/' + 'a'.repeat(64) }] }),
    writeStatus: patch => Object.assign(status, patch), readStatus: () => ({ ...status }),
    banner: (kind, message) => calls.banners.push([kind, message]),
    overlay: () => { calls.overlay = (calls.overlay || 0) + 1; return { progress() {}, remove() { calls.overlayRemoved = true; } }; }
  };
  return { deps, calls, status };
}

test('A tablet downloads only changed files and installs them, with WebView-strict timers', () => withWebViewTimers(async () => {
  // A download that finishes sets and clears the real timers, so none is left waiting.
  assert.deepEqual(await stallGuard(Promise.resolve({ id: 'done' })).promise, { id: 'done' }, 'the default timers never cause "Illegal invocation"');
  const { deps, calls, status } = fakeTablet({ download: listeners => new Promise(resolve => { listeners.forEach(fn => fn({ percent: 50 })); resolve({ id: 'fresh', version: 'game-new' }); }) });
  await runUpdateCheck(deps, { launch: true });
  assert.equal(calls.download, 1);
  assert.equal(calls.options.manifest.length, 1, 'file-by-file download');
  assert.deepEqual(calls.set, ['fresh']);
  assert.equal(status.result, 'installing');
  assert.ok(calls.overlay && calls.overlayRemoved);
  assert.deepEqual(calls.banners, []);
}));

test('A newer app (Code KAŞİF) is offered with a banner while the game keeps updating', () => withWebViewTimers(async () => {
  const manifest = { latestNativeVersion: '1.0.4', apkUrl: 'https://github.com/CallMeRyanYT/CodeKasif/releases/latest/download/CodeKasif.apk' };
  assert.deepEqual(newerApp(manifest, '1.0.3'), { url: manifest.apkUrl, version: '1.0.4' });
  assert.equal(newerApp(manifest, '1.0.4'), null);
  assert.equal(newerApp(manifest, ''), null, 'the website is not an app');
  assert.equal(newerApp({ apkUrl: manifest.apkUrl }, '1.0.1'), null);
  const { deps, calls, status } = fakeTablet();
  const plain = deps.fetchManifest;
  deps.fetchManifest = async () => ({ ...(await plain()), ...manifest });
  await runUpdateCheck(deps, { launch: true });
  assert.equal(calls.banners.length, 1);
  assert.equal(calls.banners[0][0], 'native');
  assert.deepEqual(calls.set, ['fresh'], 'the new game files are still installed');
  assert.equal(status.result, 'installing');
  const quiet = fakeTablet();
  quiet.deps.fetchManifest = deps.fetchManifest;
  await runUpdateCheck(quiet.deps, {});
  assert.equal(quiet.calls.banners.length, 0, 'checks while playing never interrupt with a banner');
}));

test('The game, website and app are called Code KAŞİF, and updates come from its new address', () => {
  const read = path => readBytes(new URL(`../${path}`, import.meta.url), 'utf8');
  assert.equal(UPDATE_MANIFEST, 'https://codekasif.vercel.app/app-update.json');
  assert.ok(read('dist/index.html').includes('<title>Code KAŞİF · Coding Adventure</title>'));
  assert.equal(JSON.parse(read('dist/manifest.webmanifest')).short_name, 'Code KAŞİF');
  assert.equal(JSON.parse(read('capacitor.config.json')).appName, 'Code KAŞİF');
  // Since v1.0.7 the app has its own ID: a separate app from the old Keşfet Code one.
  assert.equal(JSON.parse(read('capacitor.config.json')).appId, 'com.codekasif.app');
  for (const file of ['android/app/build.gradle', 'android/app/src/main/res/values/strings.xml', 'android/app/src/main/java/com/codekasif/app/MainActivity.java']) {
    assert.ok(read(file).includes('com.codekasif.app'), file);
    assert.ok(!read(file).includes('kesfetlab'), `${file} has no old ID`);
  }
  assert.ok(read('android/app/src/main/res/values/strings.xml').includes('<string name="app_name">Code KAŞİF</string>'));
  assert.ok(read('scripts/build-update.mjs').includes('/CodeKasif/releases/latest/download/CodeKasif.apk'));
  assert.ok(read('.github/workflows/android-release.yml').includes('cp KesfetCode.apk') === false);
});

test('A copy downloaded before a restart is installed without downloading again', () => withWebViewTimers(async () => {
  const { deps, calls } = fakeTablet({ bundles: [{ id: 'done', version: 'game-new', status: 'pending' }] });
  await runUpdateCheck(deps, { launch: true });
  assert.equal(calls.download, 0);
  assert.deepEqual(calls.set, ['done']);
}));

test('A download a restart cut off is cleared before downloading again', () => withWebViewTimers(async () => {
  const { deps, calls } = fakeTablet({ bundles: [{ id: 'cut-off', version: 'game-new', status: 'downloading' }, { id: 'now', version: 'game-old', status: 'success' }] });
  await runUpdateCheck(deps, { launch: true });
  assert.deepEqual(calls.delete, ['cut-off']);
  assert.equal(calls.download, 1);
  assert.deepEqual(calls.set, ['fresh']);
}));

test('An up-to-date tablet does nothing; a failed download is reported and cleaned up', () => withWebViewTimers(async () => {
  const same = fakeTablet({ running: 'game-new' });
  await runUpdateCheck(same.deps, { launch: true });
  assert.equal(same.status.result, 'up-to-date');
  assert.equal(same.calls.download, 0);

  const failing = fakeTablet({ download: () => Promise.reject(new Error('network gone')) });
  failing.deps.Updater.list = async () => ({ bundles: failing.calls.download ? [{ id: 'half', version: 'game-new', status: 'downloading' }] : [] });
  const result = await runUpdateCheck(failing.deps, { launch: true });
  assert.equal(result.result, 'error');
  assert.match(result.error, /network gone/);
  assert.deepEqual(failing.calls.delete, ['half']);
  assert.equal(failing.calls.banners[0][0], 'error');
  assert.ok(failing.calls.overlayRemoved, 'the update screen never stays up after a failure');
}));

test('Playing on: an update found mid-mission installs at the next start', () => withWebViewTimers(async () => {
  const { deps, calls } = fakeTablet();
  deps.canInterrupt = () => false;
  await runUpdateCheck(deps, {});
  assert.deepEqual(calls.next, ['fresh']);
  assert.deepEqual(calls.set, []);
  assert.equal(calls.overlay, undefined, 'no update screen in the middle of a mission');
}));

// --- Certificate PDF ---------------------------------------------------------
import { jpegPdf, certificateFileName } from '../dist/certificate-pdf.js';
import { certificateText, certificateMarkup } from '../dist/certificate.js';
import { readFileSync as readBytes } from 'node:fs';

test('The certificate PDF is one A4 landscape page whose index points at every object', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 0xff, 0xd9]);
  const pdf = jpegPdf(jpeg, 2000, 1414, 'KASIF certificate Ayşe');
  const text = new TextDecoder('latin1').decode(pdf);
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.endsWith('%%EOF\n'));
  assert.match(text, /\/MediaBox \[0 0 842 595\]/, 'A4 landscape');
  assert.match(text, /\/Width 2000 \/Height 1414 .*\/Filter \/DCTDecode \/Length 10 >>/);
  // Every entry of the cross-reference table points exactly at "N 0 obj".
  const startxref = Number(text.match(/startxref\n(\d+)/)[1]);
  assert.equal(text.slice(startxref, startxref + 4), 'xref');
  const offsets = [...text.slice(startxref).matchAll(/^(\d{10}) 00000 n $/gm)].map(m => Number(m[1]));
  assert.equal(offsets.length, 6);
  offsets.forEach((offset, i) => assert.equal(text.slice(offset, offset + `${i + 1} 0 obj`.length), `${i + 1} 0 obj`));
  // The image bytes sit inside the stream unchanged.
  const at = text.indexOf('stream\n', text.indexOf('/DCTDecode')) + 7;
  assert.deepEqual([...pdf.slice(at, at + jpeg.length)], [...jpeg]);
  assert.match(text, /\/Title \(KASIF certificate Ay\?e\)/, 'plain-text title');
});

test('Certificate file names are plain and the wording matches on screen and in the PDF', () => {
  assert.equal(certificateFileName('Ayşe Yılmaz', 'tr'), 'KASIF-Sertifika-Ayse-Yilmaz.pdf');
  assert.equal(certificateFileName('Çağrı Öztürk', 'en'), 'KASIF-Certificate-Cagri-Ozturk.pdf');
  assert.equal(certificateFileName('', 'en'), 'KASIF-Certificate.pdf');
  for (const lang of ['en', 'tr']) {
    const words = certificateText({ lang }), html = certificateMarkup({ lang });
    for (const key of ['eyebrow', 'title', 'givenTo', 'reason', 'dateLabel', 'signLabel']) assert.ok(html.includes(words[key]), `${lang} ${key}`);
  }
  for (const icon of ['star', 'star-empty', 'crystal']) assert.match(readBytes(`dist/assets/icons/${icon}.svg`, 'utf8'), /width="64" height="64"/, `${icon}.svg has a size, so it draws on a canvas`);
});

// --- Home screen motion ------------------------------------------------------
import { MAP_WATER_WIDE, HOME_STARS, starShine, homeBlinking, waterAmount } from '../dist/illustration-motion.js';
import { existsSync as fileExists } from 'node:fs';

test('The island map has flowing water inside the picture, and home stars twinkle at their own pace', () => {
  // The streaks are masked by the painting's own water colours, not a separate mask file.
  assert.ok(!fileExists('dist/assets/journey-map-water-mask.png'), 'the old hand-made mask is gone');
  const river = MAP_WATER_WIDE.find(r => !r.fall), fall = MAP_WATER_WIDE.find(r => r.fall && !r.far), far = MAP_WATER_WIDE.find(r => r.far);
  assert.equal(waterAmount(river, 60, 183, 216), 1, 'bright river blue is water');
  assert.equal(waterAmount(river, 70, 120, 60), 0, 'grass is dry');
  assert.equal(waterAmount(river, 120, 110, 105), 0, 'rock is dry');
  assert.equal(waterAmount(fall, 230, 245, 250), 1, 'white foam on a fall is water');
  assert.equal(waterAmount(river, 235, 240, 238), 0, 'a white cloud is not river');
  assert.equal(waterAmount(far, 159, 199, 246), 1, 'the distant fall');
  assert.equal(waterAmount(far, 169, 193, 228), 0, 'the hazy sky beside it');
  for (const f of MAP_WATER_WIDE.filter(r => r.fall && !r.far)) assert.ok(f.speed >= 200, 'falls rush down');
  for (const { r: [x0, y0, x1, y1] } of MAP_WATER_WIDE) assert.ok(x0 >= 0 && y0 >= 0 && x1 <= 1536 && y1 <= 1024 && x0 < x1 && y0 < y1);
  // Water areas never overlap, so no strip is painted twice.
  MAP_WATER_WIDE.forEach((a, i) => MAP_WATER_WIDE.slice(i + 1).forEach(b => {
    const overlap = a.r[0] < b.r[2] && b.r[0] < a.r[2] && a.r[1] < b.r[3] && b.r[1] < a.r[3];
    assert.ok(!overlap, `${a.r} and ${b.r}`);
  }));
  assert.ok(HOME_STARS.length >= 20);
  for (const [x, y] of HOME_STARS) assert.ok(y < 530, 'stars are in the sky, not on the floor or the robot');
  const shines = HOME_STARS.map((_, i) => starShine(i, 3.7));
  assert.ok(shines.every(s => s >= 0 && s <= 1));
  assert.ok(new Set(shines.map(s => s.toFixed(2))).size > 5, 'not all stars shine together');
  assert.equal(homeBlinking(0.05), true); assert.equal(homeBlinking(2), false);
});
