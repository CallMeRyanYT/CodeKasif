// Finds bare function calls (name(...)) in the game's scripts whose name is not
// defined, imported or a browser global: a removed function that is still called
// only fails when a child taps that button. Strings, comments and regex literals
// are blanked first; template literal ${...} code is kept. Run by tests/no-undefined-calls.test.mjs.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const browserGlobals = new Set(['alert', 'requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'fetch', 'queueMicrotask', 'structuredClone', 'addEventListener', 'removeEventListener', 'getComputedStyle', 'matchMedia', 'atob', 'btoa', 'Image', 'Audio', 'URL', 'Blob', 'FileReader', 'AbortController', 'Promise', 'Map', 'Set', 'WeakMap', 'Array', 'Object', 'Number', 'String', 'Boolean', 'Math', 'JSON', 'Date', 'Error', 'Symbol', 'Reflect', 'isFinite', 'isNaN', 'parseInt', 'parseFloat', 'encodeURIComponent', 'decodeURIComponent', 'RegExp', 'Intl', 'PerformanceObserver', 'ResizeObserver', 'MutationObserver', 'IntersectionObserver', 'TextEncoder', 'TextDecoder', 'crypto', 'confirm', 'prompt', 'open', 'scrollTo', 'Uint8Array', 'Float32Array', 'DataView', 'ArrayBuffer', 'Proxy', 'BigInt', 'globalThis', 'import', 'super', 'Function', 'AudioContext', 'OfflineAudioContext', 'PointerEvent', 'Event', 'CustomEvent', 'DOMParser', 'XMLSerializer', 'OffscreenCanvas', 'createImageBitmap', 'Path2D', 'DOMMatrix', 'FormData', 'Response', 'Request', 'Headers', 'WebSocket', 'Worker', 'Notification', 'getSelection', 'print', 'Option', 'Uint16Array', 'Int32Array', 'Uint32Array', 'Int16Array', 'Int8Array', 'Float64Array', 'Uint8ClampedArray']);
const keywords = new Set(['constructor', 'if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'typeof', 'new', 'await', 'async', 'of', 'in', 'do', 'else', 'void', 'delete', 'throw', 'case', 'yield', 'with', 'instanceof']);

function blank(src) {
  // Remove comments and string contents; keep ${...} code inside template literals.
  let out = '', i = 0;
  const stack = [];
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    const inTemplate = stack.at(-1) === '`';
    if (inTemplate) {
      if (c === '\\') { out += '  '; i += 2; continue; }
      if (c === '`') { stack.pop(); out += c; i++; continue; }
      if (c === '$' && n === '{') { stack.push('{'); out += '${'; i += 2; continue; }
      out += c === '\n' ? '\n' : ' '; i++; continue;
    }
    if (c === '/' && n === '/') { while (i < src.length && src[i] !== '\n') { out += ' '; i++; } continue; }
    if (c === '/' && n === '*') { while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) { out += src[i] === '\n' ? '\n' : ' '; i++; } out += '  '; i += 2; continue; }
    // A regex literal: '/' where an expression starts (after an operator, '(' ',' '=' etc. or return).
    if (c === '/') {
      const before = out.replace(/\s+$/, '');
      const prev = before.at(-1) || '';
      if (!prev || '(,=:[!&|?{};+-*%<>~^'.includes(prev) || /\b(return|typeof|case|in|of|void)$/.test(before)) {
        out += '/'; i++;
        let cls = false;
        while (i < src.length && src[i] !== '\n') {
          const d = src[i];
          if (d === '\\') { out += '  '; i += 2; continue; }
          if (d === '[') cls = true; else if (d === ']') cls = false; else if (d === '/' && !cls) break;
          out += ' '; i++;
        }
        out += '/'; i++;
        continue;
      }
    }
    if (c === '"' || c === "'") { const q = c; out += q; i++; while (i < src.length && src[i] !== q) { if (src[i] === '\\') { out += ' '; i++; } out += ' '; i++; } out += q; i++; continue; }
    if (c === '`') { stack.push('`'); out += c; i++; continue; }
    if (c === '{') stack.push('{');
    if (c === '}') { if (stack.at(-1) === '{') stack.pop(); if (stack.at(-1) === '`') { out += c; i++; continue; } }
    out += c; i++;
  }
  return out;
}

/** { file: [names] } of calls to names nothing defines. */
export function undefinedCalls(dir) {
  const found = {};
for (const file of readdirSync(dir).filter(f => f.endsWith('.js'))) {
  const code = blank(readFileSync(join(dir, file), 'utf8'));
  const defined = new Set();
  for (const m of code.matchAll(/\bfunction\s*\*?\s*([A-Za-z_$][\w$]*)/g)) defined.add(m[1]);
  for (const m of code.matchAll(/\bclass\s+([A-Za-z_$][\w$]*)/g)) defined.add(m[1]);
  for (const m of code.matchAll(/\b(?:const|let|var)\s+([^=;]+?)\s*=/g)) for (const n of m[1].matchAll(/[A-Za-z_$][\w$]*/g)) defined.add(n[0]);
  for (const m of code.matchAll(/,\s*([A-Za-z_$][\w$]*)\s*=(?!=)/g)) defined.add(m[1]);
  for (const m of code.matchAll(/import\s*\{([^}]*)\}/g)) for (const part of m[1].split(',')) { const name = part.trim().split(/\s+as\s+/).pop(); if (name) defined.add(name); }
  for (const m of code.matchAll(/import\s+\*\s+as\s+([A-Za-z_$][\w$]*)/g)) defined.add(m[1]);
  for (const m of code.matchAll(/import\s+([A-Za-z_$][\w$]*)\s*(?:,|from)/g)) defined.add(m[1]);
  // Parameters: (a, b) => / function x(a, b) / single param =>
  for (const m of code.matchAll(/\(([^()]*)\)\s*(?:=>|\{)/g)) for (const n of m[1].matchAll(/[A-Za-z_$][\w$]*/g)) defined.add(n[0]);
  for (const m of code.matchAll(/([A-Za-z_$][\w$]*)\s*=>/g)) defined.add(m[1]);
  for (const m of code.matchAll(/catch\s*\(\s*([A-Za-z_$][\w$]*)/g)) defined.add(m[1]);
  const unknown = new Map();
  for (const m of code.matchAll(/(^|[^.\w$])([A-Za-z_$][\w$]*)\s*\(/g)) {
    const name = m[2];
    if (keywords.has(name) || defined.has(name) || browserGlobals.has(name)) continue;
    // Method shorthand in object/class bodies: name(args) { ... }
    const after = code.slice(m.index + m[0].length);
    if (/^[^()]*\)\s*\{/.test(after) && /(^|[\s{,;])$/.test(code.slice(Math.max(0, m.index - 1), m.index + m[1].length))) continue;
    const line = code.slice(0, m.index).split('\n').length;
    if (!unknown.has(name)) unknown.set(name, line);
  }
  if (unknown.size) found[file] = [...unknown.keys()];
}
  return found;
}

if (process.argv[1]?.endsWith('check-calls.mjs')) console.log(undefinedCalls(process.argv[2] || 'dist'));
