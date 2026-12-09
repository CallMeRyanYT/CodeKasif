// Generates the dust textures for the Mars map effects (map-fx.css):
//   node scripts/make-fx-textures.mjs
// Everything is drawn from seeded fractal noise in the map's sand colours, so the
// files are ours, reproducible, and need no image library (PNG via node:zlib).
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const OUT = 'dist/assets/fx';

// --- PNG -------------------------------------------------------------------
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = buf => { let c = -1; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0); out.write(type, 4, 'ascii'); data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
/** RGBA bytes → PNG, with the Paeth filter (small files for soft, noisy art). */
function png(width, height, rgba) {
  const stride = width * 4, raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 4;
    for (let x = 0; x < stride; x++) {
      const i = y * stride + x, a = x >= 4 ? rgba[i - 4] : 0, b = y ? rgba[i - stride] : 0, c = x >= 4 && y ? rgba[i - stride - 4] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      raw[y * (stride + 1) + 1 + x] = (rgba[i] - (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255;
    }
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// --- Noise -----------------------------------------------------------------
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
/** Gradient noise that repeats every `px` lattice cells across (so textures tile sideways). */
function noise2(seed) {
  const r = rng(seed), grads = Array.from({ length: 4096 }, () => { const a = r() * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; });
  const hash = (x, y) => grads[((x * 73856093) ^ (y * 19349663)) & 4095];
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y, px) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const w = v => px ? ((v % px) + px) % px : v;
    const dot = (ix, iy, dx, dy) => { const g = hash(w(ix), iy); return g[0] * dx + g[1] * dy; };
    const u = fade(fx), v = fade(fy);
    const a = dot(x0, y0, fx, fy) + u * (dot(x0 + 1, y0, fx - 1, fy) - dot(x0, y0, fx, fy));
    const b = dot(x0, y0 + 1, fx, fy - 1) + u * (dot(x0 + 1, y0 + 1, fx - 1, fy - 1) - dot(x0, y0 + 1, fx, fy - 1));
    return a + v * (b - a);
  };
}
/** Fractal noise in 0..1; `px` lattice cells across at the base octave (doubles each octave). */
function fbm(n, x, y, octaves = 5, px = 0) {
  let sum = 0, amp = .5, f = 1, norm = 0;
  for (let o = 0; o < octaves; o++) { sum += amp * n(x * f, y * f, px ? px * f : 0); norm += amp; amp *= .5; f *= 2; }
  return Math.min(1, Math.max(0, .5 + sum / norm * .9));
}
const smooth = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
// The map's sand: deep rust in the shade, pale apricot where the dust catches the light.
const SHADE = [176, 92, 52], LIGHT = [255, 214, 172];
const sand = t => SHADE.map((c, i) => mix(c, LIGHT[i], t));

function paint(width, height, fn) {
  const px = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const [r, g, b, a] = fn(x / width, y / height, x, y), i = (y * width + x) * 4;
    px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = Math.round(Math.min(1, Math.max(0, a)) * 255);
  }
  return px;
}
const save = (name, w, h, px) => { const file = `${OUT}/${name}`; writeFileSync(file, png(w, h, px)); console.log(file, w, 'x', h); };

// 1. Dust ribbon: a wind-combed sheet of dust, tiling sideways (gusts and haze).
{
  const n = noise2(11), m = noise2(12), W = 512, H = 128;
  save('mars-dust-ribbon.png', W, H, paint(W, H, (u, v) => {
    const streak = fbm(n, u * 6, v * 5, 5, 6);
    const body = fbm(m, u * 3, v * 2, 3, 3);
    // Soft all round: the sheet thins out at both ends and at top and bottom.
    const band = Math.sin(Math.PI * v) ** 1.6, ends = Math.sin(Math.PI * u) ** .9;
    const a = smooth(.36, .7, streak * .7 + body * .45) * band * ends;
    return [...sand(.35 + streak * .65), a];
  }));
}
// 2. Haze: big soft patches of airborne dust for the slow drifting layers, tiling sideways.
{
  const n = noise2(21), W = 512, H = 256;
  save('mars-haze.png', W, H, paint(W, H, (u, v) => {
    const c = fbm(n, u * 4, v * 2.5, 5, 4);
    const a = smooth(.48, .86, c) * Math.sin(Math.PI * v) ** 1.3 * .7;
    return [...sand(.55 + c * .45), a];
  }));
}
// 3. Dust devil: eight frames of a twisting funnel. The dust streaks wind around the
//    column; each frame turns them a little, so stepping through spins the devil.
{
  const n = noise2(31), m = noise2(32), FW = 128, H = 320, FRAMES = 8, W = FW * FRAMES;
  save('mars-dust-devil.png', W, H, paint(W, H, (_, v, x) => {
    const frame = Math.floor(x / FW), u = (x % FW) / FW;
    const half = mix(.46, .07, v ** .85);                       // wide mouth on top, thin foot
    const sway = Math.sin(v * 5.5 + 1) * .05 * (1 - v);         // a gentle S-bend
    const d = Math.abs(u - .5 - sway) / half;                   // 0 on the axis, 1 at the edge
    if (d > 1.6) return [0, 0, 0, 0];
    const around = Math.asin(Math.max(-1, Math.min(1, (u - .5 - sway) / half))) / Math.PI + .5; // position around the column
    const spin = around + frame / FRAMES + v * 2.2;             // streaks spiral up the column
    const streak = fbm(n, spin * 4, v * 9, 4, 4);
    const wisp = fbm(m, u * 6 + frame * .2, v * 7, 4);
    const edge = 1 - smooth(.55, 1.05, d + (wisp - .5) * .55);
    const top = smooth(0, .12, v), foot = 1 - smooth(.9, 1, v) * .6;
    const shade = .3 + streak * .7 - d * .25;                   // lit centre, darker rim
    return [...sand(Math.max(0, shade)), edge * top * foot * (.35 + streak * .65) * .95];
  }));
}
// 4. Dust puff: a billowing cloud for the foot of a devil and kicked-up dust.
{
  const n = noise2(41), W = 256, H = 144;
  save('mars-dust-puff.png', W, H, paint(W, H, (u, v) => {
    const dx = (u - .5) / .5, dy = (v - .62) / .42, r = Math.hypot(dx, dy);
    const c = fbm(n, u * 5, v * 4, 5);
    const a = (1 - smooth(.35, 1, r + (c - .5) * .6)) * .9;
    return [...sand(.4 + c * .6 - Math.max(0, dy) * .2), a];
  }));
}

// ---------------------------------------------------------------------------
// Earth and Neptune
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lerp3 = (a, b, t) => a.map((c, i) => mix(c, b[i], t));
const ellipse = (x, y, cx, cy, rx, ry, deg) => {
  const a = deg * Math.PI / 180, dx = x - cx, dy = y - cy;
  const u = dx * Math.cos(a) + dy * Math.sin(a), v = -dx * Math.sin(a) + dy * Math.cos(a);
  return Math.hypot(u / rx, v / ry);                    // < 1 inside
};
const segment = (x, y, ax, ay, bx, by) => {
  const vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(x - ax - vx * t, y - ay - vy * t);
};

// 5. Butterflies, seen from above: four species in rows (monarch, blue, lemon, rose).
//    Wings have a lit inner colour, darker veins, a dark rim with pale spots and a
//    soft edge; the map's CSS flaps each half (left and right wing) on its own.
{
  const SPECIES = [
    ['#ffb547', '#f06a12', '#2b1607', '#fff4dc'],
    ['#8ff0ff', '#2f8dff', '#0f1d48', '#e6fbff'],
    ['#fff6a0', '#ffd21f', '#4a3a06', '#fffbe6'],
    ['#ffd0ec', '#ff6fb8', '#4a0d2d', '#fff0fa']
  ];
  const FW = 128, FH = 96, n = noise2(51);
  save('butterfly.png', FW, FH * SPECIES.length, paint(FW, FH * SPECIES.length, (_, __, px, py) => {
    const row = Math.floor(py / FH), [inner, outer, rim, spot] = SPECIES[row].map(hex);
    const x = (px + .5) / FW * 2 - 1, y = ((py % FH) + .5) / FH * 2 - 1, ax = Math.abs(x);
    // Body and antennae.
    const body = ellipse(x, y, 0, .06, .085, .6, 0);
    const antenna = Math.min(segment(ax, y, .02, -.42, .2, -.86), segment(ax, y, .2, -.86, .24, -.84));
    if (body < 1 || antenna < .018) {
      const a = body < 1 ? 1 - smooth(.75, 1, body) : 1 - smooth(.01, .018, antenna);
      return [...lerp3(hex('#24180f'), hex('#7a6048'), Math.max(0, .5 - x * 5)), a];
    }
    const fore = ellipse(ax, y, .5, -.26, .52, .36, -28), hind = ellipse(ax, y, .36, .36, .34, .3, 24);
    const d = Math.min(fore, hind);
    if (d > 1.05) return [0, 0, 0, 0];
    const angle = Math.atan2(y - .05, ax);              // veins fan out from the body
    const vein = Math.pow(Math.abs(Math.sin(angle * 7 + ax * 2)), 18) * smooth(.15, .5, ax);
    const grain = fbm(n, ax * 6, y * 6 + row * 9, 3);
    let colour = lerp3(inner, outer, smooth(.15, .95, d) * .8 + grain * .2);
    colour = lerp3(colour, rim, vein * .55);
    // Dark rim with a row of pale spots.
    // Only the outer edge is dark (not where the wing meets the body); spots only near the tips.
    const outward = smooth(.3, .7, ax);
    const rimBand = smooth(.8, .9, d) * outward;
    const spotAt = (1 - smooth(.025, .045, Math.abs(d - .92) * (1 + Math.abs(Math.sin(angle * 5)) * 3))) * smooth(.55, .85, ax) * .7;
    colour = lerp3(colour, rim, rimBand);
    colour = lerp3(colour, spot, spotAt);
    colour = lerp3(colour, [255, 255, 255], Math.max(0, 1 - ellipse(ax, y, .42, -.32, .16, .1, -28)) * .35);   // sheen
    const shade = 1 - .25 * smooth(.2, 1, (y + 1) / 2) * (hind < fore ? 1 : .4);   // hind wings sit lower
    return [...colour.map(c => c * shade), 1 - smooth(.97, 1.05, d)];
  }));
}
// 6. Mist puff: a white, cauliflower-edged cloud, cool-shaded underneath (waterfall
//    mist, spray, Neptune's steam and mist rings).
{
  const n = noise2(61), W = 256, H = 176;
  save('mist-puff.png', W, H, paint(W, H, (u, v) => {
    const dx = (u - .5) / .5, dy = (v - .55) / .45, r = Math.hypot(dx, dy * 1.05);
    const c = fbm(n, u * 5, v * 4, 5);
    const a = (1 - smooth(.3, 1, r + (c - .5) * .7)) * (.55 + c * .45);
    return [...lerp3([206, 226, 240], [255, 255, 255], Math.min(1, .35 + c * .5 - dy * .3)), a];
  }));
}
// 7. Sparkle: a sun glint on water or ice, a bright core with four long rays and
//    two short ones.
{
  const S = 96;
  save('sparkle.png', S, S, paint(S, S, (u, v) => {
    const x = (u - .5) * 2, y = (v - .5) * 2, r = Math.hypot(x, y);
    const ray = (a, b, len) => Math.exp(-Math.abs(a) * 38) * Math.max(0, 1 - Math.abs(b) / len) ** 2;
    const d1 = (x + y) / Math.SQRT2, d2 = (x - y) / Math.SQRT2;
    const i = Math.min(1, Math.exp(-r * 9) * 1.6 + ray(y, x, 1) + ray(x, y, 1) + .55 * (ray(d1, d2, .55) + ray(d2, d1, .55)) + Math.exp(-r * 3.5) * .25);
    return [...lerp3([200, 240, 255], [255, 255, 255], Math.min(1, i * 1.4)), i * (1 - smooth(.9, 1, r))];
  }));
}
// 8. Snow: two seamless tiles of soft flakes, near (big, few) and far (small, many).
for (const [name, size, count, rMin, rMax, alpha, seed] of [['snow-near.png', 256, 26, 1.4, 3.2, .95, 71], ['snow-far.png', 256, 60, .7, 1.6, .7, 72]]) {
  const r = rng(seed), flakes = Array.from({ length: count }, () => [r() * size, r() * size, rMin + r() * (rMax - rMin), alpha * (.6 + r() * .4)]);
  save(name, size, size, paint(size, size, (_, __, x, y) => {
    let a = 0;
    for (const [fx, fy, fr, fa] of flakes) {
      const dx = Math.min(Math.abs(x - fx), size - Math.abs(x - fx)), dy = Math.min(Math.abs(y - fy), size - Math.abs(y - fy));
      a = Math.max(a, fa * (1 - smooth(fr * .35, fr, Math.hypot(dx, dy))));
    }
    return [240, 248, 255, a];
  }));
}
// 9. Aurora: a curtain of light with fine vertical rays, bright green at its lower
//    hem fading to violet above, soft at both ends. Tiles sideways.
{
  const n = noise2(81), m = noise2(82), W = 512, H = 256;
  save('aurora.png', W, H, paint(W, H, (u, v) => {
    const hem = .72 + (fbm(m, u * 3, 0, 3, 3) - .5) * .35;       // the curtain's wavy lower edge
    const rays = fbm(n, u * 40, v * .6, 3, 40);
    const above = (hem - v) / hem;                                 // 0 at the hem, 1 at the top
    if (above < -.08) return [0, 0, 0, 0];
    const body = (above < 0 ? 1 - smooth(-.08, 0, above) * 0 - smooth(0, -.08, above) : Math.exp(-above * 2.2));
    const a = body * (.35 + .65 * smooth(.35, .75, rays)) * smooth(0, .12, u) * smooth(1, .88, u) * .9;
    const colour = lerp3(hex('#7dffc0'), hex('#9a7dff'), smooth(.15, .9, above));
    return [...colour, a];
  }));
}
// 10. Sunbeam: a soft shaft of light, uneven along its length.
{
  const n = noise2(91), W = 64, H = 512;
  save('sunbeam.png', W, H, paint(W, H, (u, v) => {
    const across = Math.sin(Math.PI * u) ** 2.2;
    const a = across * (1 - smooth(.15, 1, v)) * smooth(0, .08, v) * (.6 + .4 * fbm(n, u * 2, v * 6, 3)) * .8;
    return [255, 246, 200, a];
  }));
}
