import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

// A stray "}" makes the browser drop the rule after it without any error.
// On 2026-12-03 that silently switched off the drifting weather on the maps.
test('Every stylesheet has balanced braces', () => {
  const dir = new URL('../dist/', import.meta.url);
  for (const name of readdirSync(dir).filter(file => file.endsWith('.css'))) {
    const css = readFileSync(new URL(name, dir), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/'[^'\n]*'|"[^"\n]*"/g, '""');
    let depth = 0;
    css.split('\n').forEach((line, index) => {
      for (const char of line) {
        if (char === '{') depth++;
        if (char === '}') { depth--; assert.ok(depth >= 0, `${name}:${index + 1} closes a rule that was never opened`); }
      }
    });
    assert.equal(depth, 0, `${name} leaves a rule open`);
  }
});
