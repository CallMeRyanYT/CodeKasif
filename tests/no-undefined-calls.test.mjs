import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { undefinedCalls } from '../scripts/check-calls.mjs';

// Callbacks handed in through destructured options (their defaults hide them from the scan).
const KNOWN = { 'puzzle-workspace.js': ['renderGhost', 'getWorkspace', 'onDrop'], 'tablet.js': ['lang'] };

test('No game script calls a function that does not exist (a removed one would break a button)', () => {
  const found = undefinedCalls('dist');
  for (const [file, names] of Object.entries(found)) {
    const unexpected = names.filter(name => !(KNOWN[file] || []).includes(name));
    assert.deepEqual(unexpected, [], `${file} calls ${unexpected.join(', ')}, which nothing defines or imports`);
  }
});

test('The check catches a call to a deleted function, even inside a long handler', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kesfet-calls-'));
  try {
    writeFileSync(join(dir, 'app.js'), "const esc = v => String(v).replace(/[&<>\"']/g, c => c);\nfunction closeDialog() {}\ndialog.addEventListener('click', e => { if (e.target === dialog) afterStory(closeDialog); });\n");
    assert.deepEqual(undefinedCalls(dir), { 'app.js': ['afterStory'] });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
