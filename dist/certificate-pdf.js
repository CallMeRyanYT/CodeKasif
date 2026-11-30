// The certificate as a PDF: drawn on a canvas in the same navy-and-gold design,
// then placed on one A4 landscape page. No library, so it works offline.
import { certificateText, certificateDate } from './certificate.js';

/** A one-page A4 landscape PDF showing a JPEG across the whole page. */
export function jpegPdf(jpeg, width, height, title = 'Certificate') {
  const enc = new TextEncoder();
  const pageW = 842, pageH = 595; // A4 landscape in points
  const content = enc.encode(`q ${pageW} 0 0 ${pageH} 0 0 cm /Im0 Do Q`);
  const safeTitle = String(title).replace(/[^\x20-\x7e]/g, '?').replace(/[()\\]/g, '');
  const objects = [
    enc.encode('<< /Type /Catalog /Pages 2 0 R >>'),
    enc.encode('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'),
    enc.encode(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`),
    [enc.encode(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`), jpeg, enc.encode('\nendstream')],
    [enc.encode(`<< /Length ${content.length} >>\nstream\n`), content, enc.encode('\nendstream')],
    enc.encode(`<< /Title (${safeTitle}) /Producer (Kesfet Code) >>`)
  ];
  const parts = [enc.encode('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')];
  let length = parts[0].length;
  const offsets = [];
  objects.forEach((body, i) => {
    offsets.push(length);
    const chunk = [enc.encode(`${i + 1} 0 obj\n`), ...(Array.isArray(body) ? body : [body]), enc.encode('\nendobj\n')];
    for (const c of chunk) { parts.push(c); length += c.length; }
  });
  const xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${objects.length} 0 R >>\nstartxref\n${length}\n%%EOF\n`;
  parts.push(enc.encode(xref));
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** A safe file name: "Ayşe Yılmaz" → "KASIF-Certificate-Ayse-Yilmaz.pdf". */
export function certificateFileName(name = '', lang = 'en', world = 0) {
  const plain = String(name).replace(/[şŞ]/g, c => c === 'ş' ? 's' : 'S').replace(/[ıİ]/g, c => c === 'ı' ? 'i' : 'I').replace(/[ğĞ]/g, c => c === 'ğ' ? 'g' : 'G')
    .replace(/[üÜ]/g, c => c === 'ü' ? 'u' : 'U').replace(/[öÖ]/g, c => c === 'ö' ? 'o' : 'O').replace(/[çÇ]/g, c => c === 'ç' ? 'c' : 'C')
    .normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  return `KASIF-${world === 1 ? 'Mars-' : world === 2 ? 'Ice-' : ''}${lang === 'tr' ? 'Sertifika' : 'Certificate'}${plain ? `-${plain}` : ''}.pdf`;
}

const load = src => new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = src; });

function roundRect(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }

function wrap(c, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (c.measureText(next).width > maxWidth && line) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Draws the certificate on a 2000×1414 canvas (A4 proportions). */
// Colours of each world's certificate: the Explorer's navy and gold, Mars's red and copper, the ice world's blue and silver.
const PALETTES = {
  0: { frame: ['#f7d774', '#c8901e', '#ffe9a3', '#b77d12', '#f2cc61'], panel: ['#1d4a85', '#0b2548', '#071a33'], accent: '#f0c75e' },
  1: { frame: ['#f0b27a', '#b5562b', '#ffd9b0', '#8e3a18', '#e39563'], panel: ['#8a2c16', '#4a140b', '#2a0905'], accent: '#ffb27a' },
  2: { frame: ['#d9f2ff', '#5fa8d6', '#f4fbff', '#3a78a8', '#a8dcf5'], panel: ['#1f4f86', '#0c2a52', '#06172f'], accent: '#9fe3ff' }
};

export async function drawCertificate({ name = '', stars = 0, maxStars = 45, crystals = 15, missions = 15, date = new Date(), lang = 'en', world = 0 } = {}, doc = document) {
  const palette = PALETTES[world] || PALETTES[0];
  const W = 2000, H = 1414;
  const canvas = doc.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  const text = certificateText({ lang, missions, world });
  const font = (weight, size, style = '') => `${style} ${weight} ${size}px Outfit, "DM Sans", system-ui, sans-serif`.trim();
  try { await Promise.all([doc.fonts?.load(font(900, 100)), doc.fonts?.load(font(800, 40)), doc.fonts?.load(font(700, 40))]); } catch {}
  const [logo, star, crystal, robot] = await Promise.all(['/assets/kesfet-lab.webp', '/assets/icons/star.svg', '/assets/icons/crystal.svg', '/assets/level-one-robot.webp'].map(src => load(src).catch(() => null)));

  // Gold frame and navy panel.
  const gold = c.createLinearGradient(0, 0, W, H);
  [0, .3, .5, .75, 1].forEach((o, i) => gold.addColorStop(o, palette.frame[i]));
  c.fillStyle = gold; c.fillRect(0, 0, W, H);
  const navy = c.createRadialGradient(W / 2, 0, 50, W / 2, 0, H * 1.1);
  navy.addColorStop(0, palette.panel[0]); navy.addColorStop(.55, palette.panel[1]); navy.addColorStop(1, palette.panel[2]);
  roundRect(c, 40, 40, W - 80, H - 80, 30); c.fillStyle = navy; c.fill();
  roundRect(c, 62, 62, W - 124, H - 124, 22); c.strokeStyle = palette.accent; c.lineWidth = 5; c.stroke();
  roundRect(c, 84, 84, W - 168, H - 168, 16); c.strokeStyle = 'rgba(240,199,94,.4)'; c.lineWidth = 2; c.stroke();

  // Logo (top left) and seal with ribbons (top right).
  if (logo) c.drawImage(logo, 140, 120, 150, 150 * logo.height / logo.width);
  const sx = 1820 - 40, sy = 230, sr = 100;
  c.fillStyle = '#c0392b';
  for (const side of [-1, 1]) {
    c.save(); c.translate(sx + side * 45, sy + 70); c.rotate(side * -0.25);
    c.beginPath(); c.moveTo(-28, 0); c.lineTo(28, 0); c.lineTo(28, 120); c.lineTo(0, 95); c.lineTo(-28, 120); c.closePath(); c.fill(); c.restore();
  }
  const seal = c.createRadialGradient(sx - 30, sy - 35, 10, sx, sy, sr);
  seal.addColorStop(0, '#ffe9a3'); seal.addColorStop(.6, '#e0a52a'); seal.addColorStop(1, '#9c6508');
  c.beginPath(); c.arc(sx, sy, sr + 10, 0, Math.PI * 2); c.fillStyle = 'rgba(240,199,94,.35)'; c.fill();
  c.beginPath(); c.arc(sx, sy, sr, 0, Math.PI * 2); c.fillStyle = seal; c.fill();
  if (star) c.drawImage(star, sx - 72, sy - 72, 144, 144);
  c.fillStyle = '#5c2700'; c.font = font(900, 40); c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(String(missions), sx, sy + 6);

  // Headline.
  c.textBaseline = 'alphabetic';
  c.fillStyle = palette.accent; c.font = font(800, 40);
  if ('letterSpacing' in c) c.letterSpacing = '12px';
  c.fillText(text.eyebrow, W / 2, 320);
  if ('letterSpacing' in c) c.letterSpacing = '0px';
  const titleGold = c.createLinearGradient(0, 360, 0, 470);
  titleGold.addColorStop(0, '#fff4c9'); titleGold.addColorStop(.55, '#f0c75e'); titleGold.addColorStop(1, '#c8901e');
  c.font = font(900, 130); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillText(text.title, W / 2, 468);
  c.fillStyle = titleGold; c.fillText(text.title, W / 2, 460);
  c.fillStyle = '#e8dcb8'; c.font = font(600, 42); c.fillText(text.givenTo, W / 2, 560);

  // The explorer's name on a gold line.
  c.fillStyle = '#ffffff'; c.font = font(900, 112);
  if (name) c.fillText(name, W / 2, 705, 1200);
  c.strokeStyle = palette.accent; c.lineWidth = 6; c.beginPath(); c.moveTo(500, 745); c.lineTo(1500, 745); c.stroke();

  // What they did.
  c.fillStyle = '#e8dcb8'; c.font = font(600, 40);
  wrap(c, text.reason, 1300).forEach((line, i) => c.fillText(line, W / 2, 830 + i * 56));

  // Stars and crystals.
  const chips = [[star, `${stars}`, `/${maxStars}`], [crystal, `${crystals}`, `/${missions}`]];
  const chipW = 300, chipH = 110, gap = 40, y0 = 960;
  chips.forEach(([icon, big, small], i) => {
    const x = W / 2 - chipW - gap / 2 + i * (chipW + gap);
    roundRect(c, x, y0, chipW, chipH, 55); c.fillStyle = 'rgba(255,255,255,.08)'; c.fill();
    c.strokeStyle = 'rgba(240,199,94,.45)'; c.lineWidth = 2; c.stroke();
    if (icon) c.drawImage(icon, x + 22, y0 + 15, 80, 80);
    c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = font(900, 58); c.fillText(big, x + 118, y0 + 76);
    const bw = c.measureText(big).width;
    c.fillStyle = 'rgba(255,255,255,.7)'; c.font = font(800, 34); c.fillText(small, x + 124 + bw, y0 + 76);
    c.textAlign = 'center';
  });

  // Footer: date, KAŞİF, signature.
  const footY = 1215;
  c.strokeStyle = 'rgba(240,199,94,.6)'; c.lineWidth = 3;
  for (const [a, b] of [[300, 760], [1240, 1700]]) { c.beginPath(); c.moveTo(a, footY); c.lineTo(b, footY); c.stroke(); }
  c.fillStyle = '#fff'; c.font = font(800, 44); c.fillText(certificateDate(date, lang), 530, footY - 22);
  c.fillStyle = 'rgba(240,199,94,.85)'; c.font = font(700, 30); c.fillText(text.dateLabel, 530, footY + 48);
  c.fillText(text.signLabel, 1470, footY + 48);
  c.save(); c.translate(1470, footY - 24); c.rotate(-0.07); c.fillStyle = '#ffe9a3'; c.font = font(900, 70, 'italic'); c.fillText('KAŞİF', 0, 0); c.restore();
  if (robot) { const rw = 200, rh = rw * robot.height / robot.width; c.drawImage(robot, W / 2 - rw / 2, footY + 60 - rh, rw, rh); }
  return canvas;
}

/** The certificate PDF's bytes. */
export async function certificatePdf(data, doc = document) {
  const canvas = await drawCertificate(data, doc);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9));
  const jpeg = new Uint8Array(await blob.arrayBuffer());
  return jpegPdf(jpeg, canvas.width, canvas.height, `KASIF certificate ${data.name || ''}`.trim());
}
