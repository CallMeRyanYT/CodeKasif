import { localize } from './i18n.js';
// Over-the-air updates for the Android app. Every launch (and every return to
// the app) checks the website for a newer game; all tablets therefore run the
// same version as soon as they are opened. The browser version ignores this.
import { Capacitor, registerPlugin } from '@capacitor/core';
import { BUILD } from './build-info.js';

export const UPDATE_MANIFEST = 'https://codekasif.vercel.app/app-update.json';
const STATUS_KEY = 'kesfet-update-status';

/** Compares dotted versions numerically: "1.10.0" is newer than "1.9.2". */
export function compareVersions(a = '0', b = '0') {
  const pa = String(a).split(/[.-]/).map(n => parseInt(n, 10) || 0), pb = String(b).split(/[.-]/).map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return Math.sign(d);
  }
  return 0;
}

/** What to do with a manifest: nothing, ask for a new APK, or install the new game files. */
export function updatePlan(manifest, { running = BUILD.version, native = '0' } = {}) {
  if (!manifest?.version || !manifest?.url) return { action: 'none' };
  if (compareVersions(native, manifest.minNativeVersion || '0') < 0) return { action: 'native', url: manifest.apkUrl };
  if (manifest.version === running) return { action: 'none' };
  return { action: 'bundle', version: manifest.version };
}

/** A newer APK that this app could install, while the game keeps updating as usual. */
export function newerApp(manifest, native = '0') {
  if (!native || !manifest?.latestNativeVersion || !manifest?.apkUrl) return null;
  return compareVersions(native, manifest.latestNativeVersion) < 0 ? { url: manifest.apkUrl, version: manifest.latestNativeVersion } : null;
}

/**
 * The options the updater plugin needs. With the site's per-file list the
 * tablet keeps every file it already has and downloads only the changed ones,
 * many at once (fast). Without it, the whole zip (checked by its SHA-256).
 */
export function downloadOptions(manifest, manifestUrl = UPDATE_MANIFEST) {
  const options = { url: new URL(manifest.url, manifestUrl).href, version: manifest.version, checksum: manifest.sha256 };
  if (Array.isArray(manifest.files) && manifest.files.length) {
    options.manifest = manifest.files.map(file => ({ ...file, download_url: new URL(file.download_url, manifestUrl).href }));
  }
  return options;
}

/** A downloaded copy of `version` that can be installed straight away. */
export function readyBundle(bundles = [], version) {
  return bundles.find(bundle => bundle?.version === version && ['pending', 'success'].includes(bundle.status)) || null;
}

/**
 * Unfinished or failed downloads to clear before downloading. A download cut
 * off by a restart leaves a job behind that blocks the same update forever;
 * deleting its bundle cancels that job.
 */
export function staleBundles(bundles = [], currentId = '') {
  return bundles.filter(bundle => bundle?.id && bundle.id !== 'builtin' && bundle.id !== currentId && ['downloading', 'error'].includes(bundle.status));
}

/**
 * Waits for `promise`, but gives up when no progress arrives for `stallMs`.
 * Call `alive()` on every progress event. A stalled download never keeps the
 * update screen up forever; the next start clears it and tries again.
 */
/** Timers called as plain functions: `obj.set = setTimeout; obj.set()` throws "Illegal invocation" in Android's WebView. */
export const browserTimers = { set: (fn, ms) => setTimeout(fn, ms), clear: id => clearTimeout(id) };

// The updater plugin reports progress only when a whole file finishes, and its
// percent is held at 10 for the first tenth of the files and at 70 for the last
// third (capgo DownloadService.calcTotalPercent). A big update (hundreds of files,
// ~20 MB) on a phone or slow Wi-Fi can go well over a minute without a single
// report while it is still downloading, so the guard waits four minutes. The
// "Play now, update later" button shows after 12 seconds, so nobody waits on it.
export const STALL_MS = 4 * 60000;

export function stallGuard(promise, stallMs = STALL_MS, timers = browserTimers) {
  let timer = 0, fail = () => {};
  const stalled = new Promise((_, reject) => { fail = reject; });
  const minutes = Math.round(stallMs / 60000);
  const alive = () => { timers.clear(timer); timer = timers.set(() => fail(new Error(`the download stopped (no progress for ${minutes === 1 ? 'a minute' : `${minutes} minutes`})`)), stallMs); };
  alive();
  promise.catch(() => {});
  return { promise: Promise.race([promise, stalled]).finally(() => timers.clear(timer)), alive };
}

export function readUpdateStatus(storage = globalThis.localStorage) {
  try { return JSON.parse(storage?.getItem(STATUS_KEY) || 'null') || {}; } catch { return {}; }
}
function writeStatus(patch) {
  const next = { ...readUpdateStatus(), ...patch, at: new Date().toISOString() };
  try { localStorage.setItem(STATUS_KEY, JSON.stringify(next)); } catch {}
  return next;
}

async function fetchManifest(url, timeout = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(`${url}?t=${Date.now()}`, { cache: 'no-store', signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally { clearTimeout(timer); }
}

const t = (lang, en, tr) => localize(en, tr, lang());

function overlay(lang, onSkip = () => {}) {
  const el = document.createElement('div');
  el.className = 'app-updating';
  el.setAttribute('role', 'status');
  el.innerHTML = `<div class="app-updating-card"><img src="/assets/mission-guide-robot.webp" alt=""><strong>${t(lang, 'Updating KAŞİF…', 'KAŞİF güncelleniyor…')}</strong><span>${t(lang, 'Loading new adventures. Please wait.', 'Yeni maceralar yükleniyor. Lütfen bekle.')}</span><div class="app-updating-bar"><i></i></div><button type="button" class="app-updating-skip" hidden>${t(lang, 'Play now, update later', 'Şimdi oyna, sonra güncelle')}</button></div>`;
  document.body.append(el);
  // Never trap a class on this screen: after a short wait the game can be played.
  const skip = el.querySelector('.app-updating-skip');
  const reveal = setTimeout(() => { skip.hidden = false; }, 12000);
  skip.addEventListener('click', () => { el.remove(); onSkip(); });
  return { progress: percent => el.querySelector('i').style.width = `${Math.max(4, Math.min(100, percent))}%`, remove: () => { clearTimeout(reveal); el.remove(); } };
}

function banner(kind, message, action, lang) {
  document.querySelector('.app-native-update')?.remove();
  const el = document.createElement('div');
  el.className = `app-native-update is-${kind}`;
  el.setAttribute('role', 'status');
  el.innerHTML = `<span>${message}</span>${action ? `<a href="${action.url}" target="_blank" rel="noopener">${action.label}</a>` : ''}<button type="button" aria-label="${t(lang, 'Close', 'Kapat')}">×</button>`;
  el.querySelector('button').addEventListener('click', () => el.remove());
  document.body.append(el);
}

/**
 * One update check: compare with the site, then reuse, download or install.
 * Everything it touches comes in `deps`, so the tests run it with a fake
 * updater exactly as a tablet would. Never throws; returns the new status.
 */
export async function runUpdateCheck(deps, { launch = false, manual = false } = {}) {
  const { Updater, fetchManifest: getManifest, writeStatus: write, readStatus, running, canInterrupt = () => true, lang = () => 'en', manifestUrl = UPDATE_MANIFEST, online = () => true, state = {}, timers = browserTimers } = deps;
  let screen = null, listener = null;
  try {
    const current = await Updater.current().catch(() => ({}));
    state.native = current?.native || state.native || '';
    write({ running, native: state.native, result: 'checking', error: '' });
    const manifest = await getManifest(manifestUrl);
    const plan = updatePlan(manifest, { running, native: state.native });
    if (plan.action === 'native') {
      deps.banner?.('native', t(lang, 'A new version of the app is ready. Please install it (ask your teacher).', 'Uygulamanın yeni sürümü hazır. Lütfen yükle (öğretmenine sor).'), { url: plan.url, label: t(lang, 'Download', 'İndir') });
      return write({ latest: manifest.version, result: 'needs-new-app' });
    }
    // A newer app exists (a new name or icon, say): say so once per start, and keep going.
    const app = newerApp(manifest, state.native);
    if (app && (launch || manual)) deps.banner?.('native', t(lang, 'A new version of the app is ready. Please install it (ask your teacher).', 'Uygulamanın yeni sürümü hazır. Lütfen yükle (öğretmenine sor).'), { url: app.url, label: t(lang, 'Download', 'İndir') });
    if (plan.action !== 'bundle') return write({ latest: manifest.version, result: 'up-to-date' });

    const bundles = (await Updater.list().catch(() => ({ bundles: [] }))).bundles || [];
    // Reuse a copy that finished downloading earlier (even if never installed).
    const existing = readyBundle(bundles, plan.version);
    // Clear downloads a restart or lost Wi-Fi left unfinished; they would block this one.
    for (const stale of staleBundles(bundles, current?.bundle?.id)) await Updater.delete({ id: stale.id }).catch(() => {});
    let applyNow = launch || manual || canInterrupt();
    let guard = null;
    if (applyNow && !existing && deps.overlay) {
      // "Play now": keep downloading quietly and install at the next start.
      screen = deps.overlay(() => { applyNow = false; screen = null; });
    }
    listener = await Updater.addListener('download', event => { guard?.alive(); screen?.progress(event.percent); }).catch(() => null);
    write({ latest: manifest.version, result: 'downloading' });
    let bundle = existing;
    if (!bundle) {
      try {
        guard = stallGuard(Updater.download(downloadOptions(manifest, manifestUrl)), STALL_MS, timers);
        bundle = await guard.promise;
      } catch (error) {
        // Cancel the stuck job now so the next try starts clean.
        const left = (await Updater.list().catch(() => ({ bundles: [] }))).bundles || [];
        for (const stale of left.filter(b => b.version === plan.version && b.status === 'downloading')) await Updater.delete({ id: stale.id }).catch(() => {});
        throw error;
      }
    }
    screen?.remove(); screen = null;
    write({ result: applyNow ? 'installing' : 'ready-next-start' });
    if (applyNow) await Updater.set({ id: bundle.id });
    else await Updater.next({ id: bundle.id });
    return readStatus();
  } catch (error) {
    screen?.remove();
    const message = String(error?.message || error || 'unknown error');
    // Never fail silently: the teacher sees why, and the next launch tries again.
    if (launch || manual) deps.banner?.('error', t(lang, `Update failed: ${message}`, `Güncelleme başarısız: ${message}`));
    return write({ result: online() ? 'error' : 'offline', error: message });
  } finally {
    listener?.remove?.();
  }
}

let controls = null;
/** The running updater, for the version panel: its status and a manual check. */
export const appUpdater = () => controls;

/**
 * Starts the updater. `canInterrupt` says whether reloading right now is safe
 * (for example, not in the middle of a child's mission).
 */
export function startAppUpdates({ lang = () => 'en', canInterrupt = () => true, manifestUrl = UPDATE_MANIFEST } = {}) {
  if (!Capacitor.isNativePlatform()) return () => {};
  const Updater = registerPlugin('CapacitorUpdater');
  // Confirms this game version started correctly; otherwise the plugin rolls back.
  Updater.notifyAppReady().catch(error => writeStatus({ result: 'error', error: `notifyAppReady: ${error?.message || error}` }));
  const state = { native: '' };
  let busy = false;
  const deps = { Updater, fetchManifest, overlay: onSkip => overlay(lang, onSkip), banner: (kind, message, action) => banner(kind, message, action, lang), writeStatus, readStatus: readUpdateStatus, running: BUILD.version, canInterrupt, lang, manifestUrl, online: () => navigator.onLine, state };
  const check = async (options = {}) => {
    if (busy) return readUpdateStatus();
    busy = true;
    try { return await runUpdateCheck(deps, options); } finally { busy = false; }
  };
  const native = () => state.native;

  controls = { check: () => check({ manual: true }), status: readUpdateStatus, native, running: BUILD.version };
  check({ launch: true });
  const resume = () => { if (document.visibilityState === 'visible') check(); };
  document.addEventListener('visibilitychange', resume);
  return () => document.removeEventListener('visibilitychange', resume);
}

/** Short form of a game version for people: "game-dd6884be7c25" → "dd6884". */
export const shortGame = version => String(version || 'dev').replace(/^game-/, '').slice(0, 6);
export function versionLabel(native, game) { return `${native ? `v${native}` : 'web'} · ${shortGame(game)}`; }

/** A small version label in the bottom-left corner of the menu screens. */
export function mountVersionLabel(doc = document) {
  const label = doc.createElement('div');
  label.className = 'app-version-label';
  label.setAttribute('aria-hidden', 'true');
  doc.body.append(label);
  const paint = native => { label.textContent = versionLabel(native, BUILD.version); };
  paint('');
  if (Capacitor.isNativePlatform()) registerPlugin('CapacitorUpdater').current().then(current => paint(current?.native || ''), () => {});
  return label;
}
