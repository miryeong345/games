// 트리·리스·밤 풍경 그림. 화면과 저장 이미지가 같은 함수를 씁니다.
import { ICON_SVG } from './icons.js';

export const icons = {};
export const iconsReady = Promise.all(Object.entries(ICON_SVG).map(([k, svg]) => new Promise((ok) => {
  const im = new Image(); im.onload = ok; im.onerror = ok; im.src = 'data:image/svg+xml,' + encodeURIComponent(svg); icons[k] = im;
})));
export const iconUrl = (k) => icons[k]?.src || '';

export function rng(seed) { let a = seed * 7919 + 13; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// 장식 색 [밝은 면, 그늘, 글자]
export const COLORS = [
  ['#ffd98a', '#e8b04a', '#3a2606'], ['#f3f7fd', '#c3d2e8', '#1a2b4d'], ['#f2a9a2', '#d5766f', '#40100f'], ['#b3d6ee', '#7eaed3', '#10304c'],
  ['#c9dfb5', '#93b87c', '#1c3512'], ['#f7c49a', '#dd935c', '#43200a'], ['#d6c6ec', '#a48fcb', '#2b1a4b'],
];
export const W = 1000, TOP = 80, H = 1250 + TOP; // TOP: 별빛이 퍼질 자리
// 장식을 거는 자리
export const POS = [[500, 262], [338, 462], [662, 476], [318, 694], [682, 706], [262, 928], [738, 936]];

function sparkle(c, x, y, r, col) {
  c.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 - Math.PI / 2, q = i % 2 ? r * 0.2 : i % 4 ? r * 0.62 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  c.closePath(); c.fillStyle = col; c.fill();
}
function glow(c, x, y, r, rgb, a) {
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
}

const TIERS = [[118, 372, 178], [250, 560, 268], [410, 762, 350], [590, 968, 418], [780, 1150, 470]];
function tier(c, [top, bot, hw], r) {
  const n = Math.round(hw / 44), pts = [];
  c.beginPath(); c.moveTo(500, top);
  c.quadraticCurveTo(500 + hw * 0.36, top + (bot - top) * 0.62, 500 + hw, bot - 26);
  let px = 500 + hw, step = (hw * 2) / n;
  for (let i = 0; i < n; i++) {
    const nx = px - step, sag = 26 * (1 - ((2 * (i + 1)) / n - 1) ** 2), ny = bot - 26 + sag;
    c.quadraticCurveTo(px - step * 0.42, ny + 30 + r() * 8, nx, i === n - 1 ? bot - 26 : ny);
    pts.push([px, nx, ny]); px = nx;
  }
  c.quadraticCurveTo(500 - hw * 0.36, top + (bot - top) * 0.62, 500, top); c.closePath();
  return pts;
}

export function drawTree(c, { seed = 0, items = [], full = false, detail = true, hide = null, swing = null, font = 'Gowun Dodum' } = {}) {
  const r = rng(seed + 3);
  // 눈 위 그림자
  c.save(); c.translate(500, 1200); c.scale(1, 0.13); glow(c, 0, 0, 430, '20,38,74', 0.5); c.restore();
  const tr = c.createLinearGradient(455, 0, 545, 0); tr.addColorStop(0, '#5a3d33'); tr.addColorStop(1, '#33231f');
  c.fillStyle = tr; c.beginPath(); c.moveTo(462, 1120); c.lineTo(538, 1120); c.lineTo(552, 1212); c.quadraticCurveTo(500, 1226, 448, 1212); c.fill();
  // 종이를 겹친 듯한 가지 다섯 겹
  for (let i = TIERS.length - 1; i >= 0; i--) {
    const T = TIERS[i];
    c.save(); c.shadowColor = 'rgba(6,18,30,.55)'; c.shadowBlur = 22; c.shadowOffsetY = 12;
    tier(c, T, rng(seed * 5 + i));
    const g = c.createLinearGradient(0, T[0], 0, T[1]); g.addColorStop(0, '#173d3d'); g.addColorStop(0.55, '#24594f'); g.addColorStop(1, '#3a7a65');
    c.fillStyle = g; c.fill(); c.restore();
    c.save(); tier(c, T, rng(seed * 5 + i)); c.clip();
    c.lineWidth = 2.4; c.lineCap = 'round';
    for (let k = 0; k < T[2] * 0.75; k++) {
      const f = Math.sqrt(r()), y = T[0] + f * (T[1] - T[0]), x = 500 + (r() * 2 - 1) * T[2] * f, dx = (x - 500) * 0.05 + (r() - 0.5) * 9;
      c.strokeStyle = r() < 0.5 ? 'rgba(150,205,176,.15)' : 'rgba(6,26,30,.24)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx, y + 20); c.stroke();
    }
    // 가지 끝에 앉은 눈
    c.lineWidth = 20; c.strokeStyle = 'rgba(233,241,250,.9)'; c.setLineDash([]);
    tier(c, T, rng(seed * 5 + i)); 
    c.save(); c.beginPath(); c.rect(0, T[1] - 34, W, 90); c.clip(); tier(c, T, rng(seed * 5 + i)); c.stroke(); c.restore();
    c.restore();
  }
  // 촛불 같은 작은 전구
  const lr = rng(seed + 40);
  TIERS.forEach(([a, b, hw], i) => {
    const n = 3 + i, y0 = b - 78;
    for (let k = 0; k < n; k++) {
      const u = n === 1 ? 0 : (k / (n - 1)) * 2 - 1, x = 500 + u * hw * 0.66 + (lr() - 0.5) * 20, y = y0 + 30 * (1 - u * u) + (lr() - 0.5) * 10;
      glow(c, x, y, 34, '255,214,130', full ? 0.85 : 0.5); c.fillStyle = '#fff3cf'; c.beginPath(); c.arc(x, y, detail ? 6 : 8, 0, 7); c.fill();
    }
  });
  // 꼭대기 별: 칭찬이 모두 모이면 환하게 켜집니다
  if (full) { glow(c, 500, 92, 170, '255,226,150', 0.75); glow(c, 500, 92, 110, '255,246,214', 0.9); }
  else glow(c, 500, 92, 110, '255,226,150', 0.25);
  sparkle(c, 500, 92, 84, full ? '#ffeeb8' : '#b9a878'); sparkle(c, 500, 92, 42, full ? '#fffdf2' : '#d9caa0');

  for (const it of items) {
    if (!it || it.s === hide) continue;
    const [x, y] = POS[it.s], a = swing ? swing(it.s) : 0;
    c.save(); c.translate(x, y); c.rotate(a + (it.s % 2 ? -0.025 : 0.025)); if (it.draft) c.globalAlpha = 0.72;
    if (detail) ornament(c, it, font); else bauble(c, it);
    c.restore();
  }
}

function hook(c) {
  c.strokeStyle = '#f0d9a0'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 24); c.stroke();
}
function ball(c, y, R, col, it) {
  c.save(); c.shadowColor = 'rgba(5,15,28,.5)'; c.shadowBlur = 16; c.shadowOffsetY = 8;
  const g = c.createRadialGradient(-R * 0.35, y - R * 0.4, R * 0.1, 0, y, R * 1.05); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, col[0]); g.addColorStop(0.85, col[0]); g.addColorStop(1, col[1]);
  c.fillStyle = g; c.beginPath(); c.arc(0, y, R, 0, 7); c.fill(); c.restore();
  c.fillStyle = '#d9b562'; c.fillRect(-R * 0.17, y - R - 9, R * 0.34, 14);
}
function bauble(c, it) {
  const col = COLORS[it.s]; hook(c); ball(c, 84, 56, col, it);
  const im = icons[it.i]; if (im?.complete && im.naturalWidth) c.drawImage(im, -36, 48, 72, 72); else sparkle(c, 0, 84, 30, 'rgba(255,255,255,.85)');
}
export function wrap(c, text, max) {
  const lines = []; let cur = '';
  for (const w of text.split(/\s+/)) {
    const t = cur ? cur + ' ' + w : w;
    if (c.measureText(t).width <= max) { cur = t; continue; }
    if (cur) lines.push(cur); cur = '';
    for (const ch of w) { if (c.measureText(cur + ch).width > max) { lines.push(cur); cur = ''; } cur += ch; }
  }
  if (cur) lines.push(cur);
  return lines;
}
function ornament(c, it, font) {
  const col = COLORS[it.s], text = it.x || (it.draft ? '쓰는 중…' : '');
  hook(c); c.textAlign = 'center'; c.textBaseline = 'middle';
  if (it.i) { // 아이콘 방울
    const R = 112, cy = 24 + R; ball(c, cy, R, col, it);
    const im = icons[it.i]; if (im?.complete && im.naturalWidth) c.drawImage(im, -42, cy - 92, 84, 84);
    let size = 36, lines; do { c.font = `${size}px Jua, "${font}", sans-serif`; lines = wrap(c, text, 178); size -= 2; } while ((lines.length > 2 || lines.some((l) => c.measureText(l).width > 178)) && size > 22);
    c.fillStyle = col[2]; const lh = size + 9; lines.slice(0, 3).forEach((l, i) => c.fillText(l, 0, cy + 24 + i * lh));
    return;
  }
  // 글 쪽지: 모서리를 접은 종이 등
  let size = 33, lines; const w = 292;
  do { c.font = `${size}px "Gowun Dodum", sans-serif`; lines = wrap(c, text, w - 44); size -= 1; } while (lines.length * size * 1.32 > 158 && size > 23);
  const lh = size * 1.34, h = Math.max(84, lines.length * lh + 42), y = 22, k = 20;
  c.save(); c.shadowColor = 'rgba(5,15,28,.5)'; c.shadowBlur = 16; c.shadowOffsetY = 8;
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, col[0]); g.addColorStop(0.8, col[0]); g.addColorStop(1, col[1]);
  c.fillStyle = g; c.beginPath(); c.moveTo(-w / 2 + k, y); c.lineTo(w / 2 - k, y); c.lineTo(w / 2, y + k); c.lineTo(w / 2, y + h - k); c.lineTo(w / 2 - k, y + h); c.lineTo(-w / 2 + k, y + h); c.lineTo(-w / 2, y + h - k); c.lineTo(-w / 2, y + k); c.closePath(); c.fill(); c.restore();
  c.fillStyle = '#d9b562'; c.fillRect(-26, y - 6, 52, 13);
  c.fillStyle = col[2]; lines.forEach((l, i) => c.fillText(l, 0, y + h / 2 + 3 + (i - (lines.length - 1) / 2) * lh));
}

export function drawWreath(c, size) {
  const r = rng(77); c.save(); c.scale(size / 800, size / 800); c.translate(400, 400);
  c.lineCap = 'round';
  c.save(); c.shadowColor = 'rgba(4,14,26,.6)'; c.shadowBlur = 30; c.shadowOffsetY = 14; c.strokeStyle = '#173d3d'; c.lineWidth = 96; c.beginPath(); c.arc(0, 0, 300, 0, 7); c.stroke(); c.restore();
  const greens = ['#1c4a45', '#24594f', '#2f6c5b', '#3f7f69', '#5b977d'];
  for (let i = 0; i < 620; i++) {
    const a = r() * 6.284, rad = 300 + (r() + r() - 1) * 64, tilt = a + Math.PI / 2 + (r() - 0.5) * 1.7, L = 34 + r() * 26;
    c.save(); c.translate(Math.cos(a) * rad, Math.sin(a) * rad); c.rotate(tilt); c.strokeStyle = greens[Math.min(4, Math.floor((i / 620) * 3 + r() * 2))]; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-L / 2, 0); c.lineTo(L / 2, 0); for (let k = -2; k <= 2; k++) { c.moveTo((k * L) / 6, 0); c.lineTo((k * L) / 6 + 9, 9); c.moveTo((k * L) / 6, 0); c.lineTo((k * L) / 6 + 9, -9); } c.stroke(); c.restore();
  }
  for (let i = 0; i < 90; i++) { const a = r() * 6.284, rad = 300 + (r() - 0.5) * 120; c.fillStyle = 'rgba(236,243,251,.75)'; c.beginPath(); c.arc(Math.cos(a) * rad, Math.sin(a) * rad, 2 + r() * 3.5, 0, 7); c.fill(); }
  for (let i = 0; i < 7; i++) { // 방울 사이의 열매
    const a = -Math.PI / 2 + ((i + 0.5) / 7) * 2 * Math.PI; if (i === 3) continue;
    for (const [dx, dy] of [[-13, 4], [13, 5], [0, -13]]) { const x = Math.cos(a) * 300 + dx, y = Math.sin(a) * 300 + dy, g = c.createRadialGradient(x - 4, y - 5, 1, x, y, 14); g.addColorStop(0, '#f39a8f'); g.addColorStop(0.5, '#b8343c'); g.addColorStop(1, '#7f1e29'); c.fillStyle = g; c.beginPath(); c.arc(x, y, 13, 0, 7); c.fill(); }
  }
  // 리본
  c.translate(0, 306); c.fillStyle = '#93242f';
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, 0); c.lineTo(s * 26, 84); c.lineTo(s * 40, 66); c.lineTo(s * 62, 78); c.quadraticCurveTo(s * 34, 30, 0, 0); c.fill(); }
  for (const s of [-1, 1]) { const g = c.createLinearGradient(0, -40, 0, 40); g.addColorStop(0, '#d2525a'); g.addColorStop(1, '#a22a36'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(s * 26, -62, s * 92, -52, s * 78, 4); c.bezierCurveTo(s * 80, 42, s * 26, 34, 0, 0); c.fill(); }
  c.fillStyle = '#c4414b'; c.beginPath(); c.arc(0, 0, 17, 0, 7); c.fill();
  c.restore();
}

// 저장용 한 장 (1200×1600)
export function drawPoster(c, name, opts) {
  const g = c.createLinearGradient(0, 0, 0, 1600); g.addColorStop(0, '#0f1f45'); g.addColorStop(0.55, '#2a4a7c'); g.addColorStop(0.82, '#7b93b8'); g.addColorStop(1, '#c9d5e6');
  c.fillStyle = g; c.fillRect(0, 0, 1200, 1600);
  const r = rng(opts.seed + 9); for (let i = 0; i < 130; i++) { c.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.6})`; c.beginPath(); c.arc(r() * 1200, r() * 950, 0.8 + r() * 2.2, 0, 7); c.fill(); }
  c.fillStyle = '#aebfd9'; c.beginPath(); c.moveTo(0, 1400); c.bezierCurveTo(300, 1330, 700, 1440, 1200, 1350); c.lineTo(1200, 1600); c.lineTo(0, 1600); c.fill();
  c.fillStyle = '#eef3fa'; c.beginPath(); c.moveTo(0, 1470); c.bezierCurveTo(350, 1420, 800, 1440, 1200, 1480); c.lineTo(1200, 1600); c.lineTo(0, 1600); c.fill();
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff6de'; c.font = '700 74px "Gowun Batang", serif'; c.fillText(`${name}의 칭찬트리`, 600, 118);
  c.save(); c.translate(60, 190); c.scale(1.08, 1.08); drawTree(c, opts); c.restore();
}

export function nightScene() {
  const r = rng(5); let stars = '';
  for (let i = 0; i < 150; i++) stars += `<circle cx="${(r() * 1600).toFixed(0)}" cy="${(r() * 470).toFixed(0)}" r="${(0.6 + r() * 1.5).toFixed(1)}" opacity="${(0.3 + r() * 0.6).toFixed(2)}"/>`;
  const win = (x, y, w = 9, h = 13) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="#ffd88a"/>`;
  const house = (x, y, w, h) => `<path d="M${x} ${y}v${-h}l${w / 2} ${-h * 0.62}l${w / 2} ${h * 0.62}v${h}z" fill="#1d3259"/><path d="M${x - 5} ${y - h + 3}l${w / 2 + 5} ${-h * 0.62 - 6}l${w / 2 + 5} ${h * 0.62 + 6}l-6 1l${-w / 2 + 1} ${-h * 0.5}l${-w / 2 + 1} ${h * 0.5}z" fill="#dfe8f4"/>${win(x + w * 0.22, y - h * 0.72)}${win(x + w * 0.6, y - h * 0.72)}`;
  const firs = (x, y, h) => `<path d="M${x} ${y - h}l${h * 0.2} ${h * 0.42}h${-h * 0.09}l${h * 0.17} ${h * 0.58}h${-h * 0.56}l${h * 0.17} ${-h * 0.58}h${-h * 0.09}z"/>`;
  return `<svg class="scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1a3c"/><stop offset=".42" stop-color="#21407a"/><stop offset=".62" stop-color="#5f7fb2"/><stop offset=".72" stop-color="#a9b9d3"/></linearGradient>
<radialGradient id="gl"><stop offset="0" stop-color="#fff3cc" stop-opacity=".95"/><stop offset=".25" stop-color="#ffe3a0" stop-opacity=".4"/><stop offset="1" stop-color="#ffe3a0" stop-opacity="0"/></radialGradient>
<linearGradient id="ray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1c4" stop-opacity=".75"/><stop offset="1" stop-color="#fff1c4" stop-opacity="0"/></linearGradient>
<linearGradient id="sn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9f0f9"/><stop offset="1" stop-color="#b9c9e0"/></linearGradient></defs>
<rect width="1600" height="900" fill="url(#sk)"/><g fill="#fff">${stars}</g>
<g transform="translate(-265 0)"><g class="holy"><circle cx="1215" cy="168" r="165" fill="url(#gl)"/><path d="M1215 168l-46 372h92z" fill="url(#ray)"/>
<path d="M1215 62l9 92 34-20-20 34 78 0-78 9 20 34-34-20-9 150-9-150-34 20 20-34-78-9 78 0-20-34 34 20z" fill="#fff4cf"/></g></g>
<path d="M0 590C200 500 380 540 560 560S900 470 1130 520s330 10 470-40V900H0z" fill="#8199c0"/>
<g fill="#33507f">${firs(90, 575, 70)}${firs(135, 570, 95)}${firs(180, 568, 62)}${firs(640, 562, 60)}${firs(690, 560, 84)}${firs(1430, 540, 88)}${firs(1480, 530, 64)}${firs(1530, 520, 100)}</g>
<path d="M0 640C260 560 520 600 800 590S1300 530 1600 590V900H0z" fill="#a9bcd8"/>
<g transform="translate(-265 0)"><circle cx="1215" cy="535" r="130" fill="url(#gl)" opacity=".5"/>
${house(985, 592, 52, 34)}${house(1050, 588, 60, 40)}${house(1322, 580, 56, 38)}${house(1392, 584, 48, 32)}
<path d="M1160 584v-62l55-40 55 40v62z" fill="#1d3259"/><path d="M1150 528l65-50 65 50-8 4-57-42-57 42z" fill="#e4ecf7"/><path d="M1196 500v-52l19-46 19 46v52z" fill="#263f6c"/><path d="M1192 451l23-54 23 54-6 1-17-38-17 38z" fill="#e4ecf7"/><path d="M1213 372h4v9h8v4h-8v16h-4v-16h-8v-4h8z" fill="#ffe6a6"/>
<path d="M1204 584v-26a11 13 0 0 1 22 0v26z" fill="#ffd88a"/><circle cx="1215" cy="470" r="8" fill="#ffd88a"/>${win(1176, 545, 11, 19)}${win(1243, 545, 11, 19)}</g>
<path d="M0 690C300 610 640 660 900 640s480-40 700 20V900H0z" fill="url(#sn)"/></svg>`;
}
