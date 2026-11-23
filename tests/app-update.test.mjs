import test from 'node:test';
import assert from 'node:assert/strict';
import { downloadOptions, readyBundle, staleBundles, stallGuard } from '../dist/app-update.js';
import { fileManifest, fileHash } from '../scripts/build-update.mjs';

const SITE = 'https://kesfetcode.vercel.app/app-update.json';

test('Fast updates: the site lists every file by hash and tablets fetch only what they lack', () => {
  const entries = [{ name: 'index.html', data: Buffer.from('<p>hi</p>') }, { name: 'assets/a.webp', data: Buffer.from([1, 2, 3]) }];
  const files = fileManifest(entries);
  assert.deepEqual(files[0], { file_name: 'index.html', file_hash: fileHash(entries[0].data), download_url: `/app-update/files/${fileHash(entries[0].data)}` });
  assert.match(files[1].file_hash, /^[0-9a-f]{64}$/);
  // The same bytes always get the same address, so unchanged files stay cached.
  assert.equal(fileManifest([{ name: 'other/name.webp', data: Buffer.from([1, 2, 3]) }])[0].download_url, files[1].download_url);

  const manifest = { version: 'game-abc', url: '/app-update/kesfet-code-game-abc.zip', sha256: 'f'.repeat(64), files };
  const options = downloadOptions(manifest, SITE);
  assert.equal(options.manifest.length, 2);
  assert.equal(options.manifest[0].download_url, `https://kesfetcode.vercel.app/app-update/files/${files[0].file_hash}`);
  assert.equal(options.manifest[0].file_name, 'index.html');
  // The zip stays available as the fallback.
  assert.equal(options.url, 'https://kesfetcode.vercel.app/app-update/kesfet-code-game-abc.zip');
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
