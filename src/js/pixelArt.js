/**
 * Pixel portraits:
 *  - Playable operators (438) use pre-rendered 160x120 pixel-art Elite 2 illustrations
 *    (Elite 0/1 for 1*-3*) under src/assets/operators/<char_id>.png.
 *  - Story NPCs, procedural Terra citizens, and the hidden anomaly render a 96x72
 *    region background plus an original auto-outlined chibi figure on an offscreen canvas.
 */

import { createSeededPRNG, pick } from './prng.js';

const W = 96;
const H = 72;
const INK = '#121521';

const portraitCache = new Map();
const MAX_CACHE = 450;

function shadeHex(hex, amt) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

const HAIR_COLORS = [
  '#222836', '#334155', '#4b5563', '#cbd5e1', '#f1f5f9',
  '#523b2c', '#7c4728', '#a16207', '#d97706', '#eab308',
  '#991b1b', '#dc2626', '#be185d', '#6d28d9', '#1d4ed8', '#0f766e', '#65a30d',
];
const COAT_SETS = [
  ['#1e293b', '#f1f5f9', '#22d3ee'],
  ['#1f2430', '#111827', '#f59e0b'],
  ['#2b1b24', '#f8fafc', '#f43f5e'],
  ['#152842', '#e0f2fe', '#38bdf8'],
  ['#261c3d', '#f3e8ff', '#a855f7'],
  ['#183329', '#ecfdf5', '#34d399'],
  ['#3b2314', '#fef3c7', '#fb923c'],
  ['#e2e8f0', '#1e293b', '#0284c7'],
  ['#334155', '#0f172a', '#fbbf24'],
];
const SKINS = ['#fde7d7', '#f7dcc8', '#eecbb2', '#e0b79b', '#fae9de'];

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

// ============================================================
// Detailed 96x72 Layered Terra Region Pixel Backgrounds
// ============================================================

function drawBackground(ctx, card, rng) {
  const reg = card.kind === 'enemy' ? ENEMY_BACKDROP[card.enemy?.category] || '卡兹戴尔' : card.region || '罗德岛';

  if (card.rarity === 'EX' || card.kind === 'anomaly') {
    px(ctx, 0, 0, W, H, '#040812');
    for (let x = 4; x < W; x += 7) {
      const len = 8 + Math.floor(rng() * 24);
      const y0 = Math.floor(rng() * 26);
      for (let j = 0; j < len; j++) {
        px(ctx, x, y0 + j * 2, 1, 1, j === len - 1 ? '#fef08a' : (j % 2 === 0 ? '#0e7490' : '#22d3ee'));
      }
    }
    ctx.strokeStyle = 'rgba(34,211,238,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(48, 6); ctx.lineTo(76, 34); ctx.lineTo(48, 62); ctx.lineTo(20, 34); ctx.closePath();
    ctx.stroke();
    px(ctx, 0, 60, W, 12, '#071726');
    px(ctx, 0, 60, W, 1, '#22d3ee');
    return;
  }

  if (reg === '炎国') {
    px(ctx, 0, 0, W, 20, '#1e1f30');
    px(ctx, 0, 20, W, 18, '#382a38');
    px(ctx, 0, 38, W, 22, '#5c3c3e');
    // Golden full moon + halo
    px(ctx, 70, 8, 14, 14, 'rgba(251,191,36,0.22)');
    px(ctx, 72, 10, 10, 10, '#f59e0b');
    px(ctx, 73, 11, 8, 8, '#fef08a');
    // Layered ink mountains
    for (let x = 0; x < W; x++) {
      const m1 = 34 + Math.floor(Math.sin(x * 0.08 + 1) * 7 + Math.cos(x * 0.04) * 4);
      px(ctx, x, m1, 1, 60 - m1, '#2b2c3d');
      const m2 = 44 + Math.floor(Math.sin(x * 0.11 + 3) * 5);
      px(ctx, x, m2, 1, 60 - m2, '#1b1d2b');
    }
    // Detailed pixel pagoda
    px(ctx, 75, 34, 10, 26, '#14131c');
    px(ctx, 71, 35, 18, 3, '#b91c1c'); px(ctx, 72, 34, 16, 1, '#fbbf24');
    px(ctx, 73, 28, 14, 3, '#dc2626'); px(ctx, 74, 27, 12, 1, '#fbbf24');
    px(ctx, 76, 22, 8, 3, '#ef4444'); px(ctx, 79, 18, 2, 4, '#fbbf24');
    px(ctx, 78, 40, 4, 5, '#fbbf24');
    // Mist & bridge stone
    px(ctx, 0, 56, W, 4, 'rgba(254, 243, 199, 0.14)');
    px(ctx, 0, 60, W, 12, '#221c24');
    px(ctx, 0, 60, W, 1, '#dc2626');
  } else if (reg === '龙门') {
    px(ctx, 0, 0, W, 28, '#090e1f');
    px(ctx, 0, 28, W, 32, '#131d38');
    const towers = [[3, 18, 13], [18, 10, 11], [31, 24, 10], [64, 14, 13], [79, 20, 14]];
    for (const [bx, by, bw] of towers) {
      px(ctx, bx, by, bw, 60 - by, '#0b1121');
      px(ctx, bx, by, bw, 1, '#334155');
      for (let wy = by + 3; wy < 56; wy += 4) {
        for (let wx = bx + 2; wx < bx + bw - 2; wx += 3) {
          if (rng() < 0.68) px(ctx, wx, wy, 2, 2, rng() < 0.52 ? '#22d3ee' : '#fbbf24');
        }
      }
    }
    px(ctx, 15, 22, 2, 18, '#ef4444'); px(ctx, 77, 24, 2, 16, '#22d3ee');
    px(ctx, 0, 60, W, 12, '#0f172a');
    px(ctx, 0, 60, W, 1, '#38bdf8');
  } else if (reg === '卡兹戴尔') {
    px(ctx, 0, 0, W, 24, '#1c0712');
    px(ctx, 0, 24, W, 18, '#360d1f');
    px(ctx, 0, 42, W, 18, '#54152c');
    // Shattered Blood Moon
    px(ctx, 66, 7, 16, 16, '#be123c');
    px(ctx, 68, 9, 12, 12, '#fb7185');
    px(ctx, 72, 9, 2, 12, '#1c0712');
    // Ruined jagged spires
    px(ctx, 6, 26, 9, 34, '#150710'); px(ctx, 9, 18, 3, 8, '#150710');
    px(ctx, 78, 30, 12, 30, '#150710'); px(ctx, 82, 20, 4, 10, '#150710');
    for (let i = 0; i < 12; i++) px(ctx, rng() * W, 12 + rng() * 44, 1, 1, '#fda4af');
    px(ctx, 0, 60, W, 12, '#1c0a14');
    px(ctx, 0, 60, W, 1, '#e11d48');
  } else if (reg === '乌萨斯' || reg === '萨米' || reg === '谢拉格') {
    px(ctx, 0, 0, W, 26, '#0f172a');
    px(ctx, 0, 26, W, 34, '#1e293b');
    if (reg === '萨米') {
      for (let x = 6; x < W - 6; x += 2) {
        const ay = 10 + Math.floor(Math.sin(x * 0.12) * 4);
        px(ctx, x, ay, 2, 5, '#2dd4bf');
        px(ctx, x, ay + 3, 2, 4, '#38bdf8');
      }
    }
    for (let x = 0; x < W; x++) {
      const h = 34 + Math.floor(Math.abs(((x + 18) % 38) - 19) * 0.9);
      px(ctx, x, h, 1, 60 - h, '#334155');
      if (h < 41) px(ctx, x, h, 1, 4, '#e2e8f0');
    }
    for (let i = 0; i < 20; i++) px(ctx, rng() * W, rng() * 58, 1, 1, '#f8fafc');
    px(ctx, 0, 60, W, 12, '#cbd5e1');
    px(ctx, 0, 60, W, 2, '#ffffff');
    px(ctx, 0, 66, W, 6, '#94a3b8');
  } else if (reg === '卡西米尔') {
    px(ctx, 0, 0, W, 30, '#131d14');
    px(ctx, 0, 30, W, 30, '#1d2d1d');
    px(ctx, 14, 0, 12, 60, 'rgba(250,204,21,0.08)');
    px(ctx, 70, 0, 12, 60, 'rgba(250,204,21,0.08)');
    px(ctx, 7, 14, 8, 22, '#059669'); px(ctx, 9, 17, 4, 4, '#fde047');
    px(ctx, 81, 14, 8, 22, '#059669'); px(ctx, 83, 17, 4, 4, '#fde047');
    px(ctx, 0, 60, W, 12, '#222b19');
    px(ctx, 0, 60, W, 1, '#facc15');
  } else if (reg === '阿戈尔' || reg === '伊比利亚') {
    px(ctx, 0, 0, W, 22, '#041624');
    px(ctx, 0, 22, W, 20, '#072a40');
    px(ctx, 0, 42, W, 18, '#0a3d54');
    px(ctx, 18, 0, 10, 56, 'rgba(34,211,238,0.09)');
    px(ctx, 64, 0, 12, 56, 'rgba(56,189,248,0.09)');
    for (let i = 0; i < 18; i++) px(ctx, rng() * W, 6 + rng() * 50, 1, 1, rng() < 0.5 ? '#22d3ee' : '#bae6fd');
    px(ctx, 0, 60, W, 12, '#062030');
    px(ctx, 0, 60, W, 1, '#22d3ee');
  } else if (reg === '拉特兰') {
    px(ctx, 0, 0, W, 28, '#26344a');
    px(ctx, 0, 28, W, 32, '#3b4e6b');
    px(ctx, 8, 12, 12, 48, '#64748b'); px(ctx, 76, 12, 12, 48, '#64748b');
    px(ctx, 0, 8, W, 5, '#64748b');
    for (let i = 0; i < 14; i++) px(ctx, 10 + rng() * 76, 10 + rng() * 44, 1, 1, '#fde047');
    px(ctx, 0, 60, W, 12, '#e2e8f0');
    px(ctx, 0, 60, W, 1, '#fbbf24');
  } else if (reg === '维多利亚' || reg === '叙拉古' || reg === '莱塔尼亚') {
    px(ctx, 0, 0, W, 24, '#181829');
    px(ctx, 0, 24, W, 18, '#29243d');
    px(ctx, 0, 42, W, 18, '#3d3047');
    px(ctx, 8, 16, 12, 44, '#12101f'); px(ctx, 13, 8, 2, 8, '#12101f');
    px(ctx, 11, 22, 6, 6, '#fbbf24');
    px(ctx, 74, 22, 14, 38, '#12101f'); px(ctx, 80, 12, 2, 10, '#12101f');
    px(ctx, 79, 32, 4, 5, '#f59e0b');
    px(ctx, 0, 60, W, 12, '#1c1829');
    px(ctx, 0, 60, W, 1, '#a78bfa');
  } else if (reg === '哥伦比亚') {
    px(ctx, 0, 0, W, 34, '#091426');
    px(ctx, 0, 34, W, 26, '#142a45');
    for (let i = 0; i < 18; i++) px(ctx, rng() * W, rng() * 30, 1, 1, '#f8fafc');
    px(ctx, 6, 34, 15, 26, '#0d1d33'); px(ctx, 74, 28, 16, 32, '#0d1d33');
    px(ctx, 76, 33, 12, 1, '#38bdf8'); px(ctx, 76, 38, 12, 1, '#fbbf24');
    px(ctx, 0, 60, W, 12, '#18283d');
    px(ctx, 0, 60, W, 1, '#38bdf8');
  } else if (reg === '萨尔贡' || reg === '玻利瓦尔' || reg === '雷姆必拓') {
    px(ctx, 0, 0, W, 20, '#361a14');
    px(ctx, 0, 20, W, 20, '#6e321e');
    px(ctx, 0, 40, W, 20, '#9c4e28');
    px(ctx, 68, 14, 14, 14, '#f59e0b'); px(ctx, 70, 16, 10, 10, '#fef08a');
    px(ctx, 0, 44, 24, 16, '#3d1f14'); px(ctx, 72, 42, 24, 18, '#3d1f14');
    px(ctx, 0, 60, W, 12, '#57331d');
    px(ctx, 0, 60, W, 1, '#fb923c');
  } else {
    // Rhodes Island Landship Deck + PRTS Horizon
    px(ctx, 0, 0, W, 26, '#0d1624');
    px(ctx, 0, 26, W, 34, '#162538');
    px(ctx, 0, 40, W, 1, 'rgba(34,211,238,0.18)');
    px(ctx, 0, 48, W, 1, 'rgba(34,211,238,0.12)');
    px(ctx, 6, 26, 7, 34, '#0c121e'); px(ctx, 83, 26, 7, 34, '#0c121e');
    px(ctx, 0, 60, W, 12, '#121a29');
    px(ctx, 0, 60, W, 1, '#22d3ee');
    for (let x = 3; x < W; x += 10) px(ctx, x, 63, 5, 2, 'rgba(245,158,11,0.48)');
  }

  // Rarity sparkling motes in sky
  if (card.rarity === 'SSR') {
    for (let i = 0; i < 14; i++) px(ctx, 16 + rng() * 64, 6 + rng() * 48, 1, 1, rng() < 0.5 ? '#fde047' : '#fb923c');
  } else if (card.rarity === 'UR') {
    for (let i = 0; i < 22; i++) px(ctx, 10 + rng() * 76, 4 + rng() * 50, 1, 1, pick(rng, ['#f43f5e', '#fbbf24', '#38bdf8', '#ffffff']));
  }
}

// ============================================================
// Outlined Chibi Pixel Character Renderer (Centered x=48, feet y=62)
// ============================================================

function drawRobotChibi(ctx, pal) {
  const cx = 48;
  px(ctx, cx - 13, 61, 26, 3, 'rgba(0,0,0,0.42)');
  // Wheels
  px(ctx, cx - 12, 55, 6, 6, INK); px(ctx, cx - 11, 56, 4, 4, '#334155');
  px(ctx, cx + 6, 55, 6, 6, INK); px(ctx, cx + 7, 56, 4, 4, '#334155');
  px(ctx, cx - 3, 55, 6, 6, INK); px(ctx, cx - 2, 56, 4, 4, '#475569');
  // Outlined chassis
  px(ctx, cx - 12, 31, 24, 24, INK);
  px(ctx, cx - 10, 29, 20, 26, INK);
  px(ctx, cx - 11, 32, 22, 22, pal.coat);
  px(ctx, cx - 9, 30, 18, 24, pal.coat);
  px(ctx, cx - 11, 32, 22, 3, shadeHex(pal.coat, 28));
  // Screen visor
  px(ctx, cx - 8, 36, 16, 8, '#090d16');
  px(ctx, cx - 6, 38, 3, 3, pal.trim); px(ctx, cx - 6, 38, 1, 1, '#ffffff');
  px(ctx, cx + 3, 38, 3, 3, pal.trim); px(ctx, cx + 3, 38, 1, 1, '#ffffff');
  // Accent stripe & antenna
  px(ctx, cx - 11, 49, 22, 3, pal.trim);
  px(ctx, cx - 1, 20, 2, 10, INK);
  px(ctx, cx - 2, 17, 4, 4, INK);
  px(ctx, cx - 1, 18, 2, 2, pal.trim);
}

// ============================================================
// Pixel primitives. The figure is painted on its own transparent layer with no ink, then
// outlineLayer() traces a 1px border around the whole silhouette, so ears, tails and weapons all
// get one clean outline. Coordinates are continuous; the figure is symmetric about x = 48.
// ============================================================

const INK_RGB = [0x12, 0x15, 0x21];
const mirrorX = (pts) => pts.map(([x, y]) => [96 - x, y]);

function hexA(hex, a) {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function newLayer() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  return c;
}

function fillEllipse(g, cx, cy, rx, ry, color) {
  g.fillStyle = color;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    const dy = (y + 0.5 - cy) / ry;
    if (dy * dy > 1) continue;
    const half = rx * Math.sqrt(1 - dy * dy);
    const x0 = Math.round(cx - half);
    const x1 = Math.round(cx + half);
    if (x1 > x0) g.fillRect(x0, y, x1 - x0, 1);
  }
}

function fillPoly(g, pts, color) {
  g.fillStyle = color;
  const ys = pts.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    const yc = y + 0.5;
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const a = Math.round(xs[i]);
      const b = Math.round(xs[i + 1]);
      if (b > a) g.fillRect(a, y, b - a, 1);
    }
  }
}

function dot(g, x, y, r, color) {
  if (r < 0.75) {
    g.fillStyle = color;
    g.fillRect(Math.floor(x), Math.floor(y), 1, 1);
  } else {
    fillEllipse(g, x, y, r, r, color);
  }
}

// Brush stroke along a polyline; the radius tapers linearly from r0 at the start to r1 at the end.
function strokePath(g, pts, r0, color, r1 = r0) {
  const lens = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    lens.push(l);
    total += l;
  }
  let walked = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const steps = Math.max(1, Math.ceil(lens[i - 1] * 2));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const r = r0 + (r1 - r0) * ((walked + lens[i - 1] * t) / (total || 1));
      dot(g, ax + (bx - ax) * t, ay + (by - ay) * t, r, color);
    }
    walked += lens[i - 1];
  }
}

function ellipsePoints(cx, cy, rx, ry, n = 28) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    pts.push([cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]);
  }
  return pts;
}

function outlineLayer(layer) {
  const g = layer.getContext('2d');
  const img = g.getImageData(0, 0, W, H);
  const src = new Uint8ClampedArray(img.data);
  const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && src[(y * W + x) * 4 + 3] > 40;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (src[i + 3] > 40) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) {
        img.data[i] = INK_RGB[0];
        img.data[i + 1] = INK_RGB[1];
        img.data[i + 2] = INK_RGB[2];
        img.data[i + 3] = 255;
      }
    }
  }
  g.putImageData(img, 0, 0);
}

// ============================================================
// Original chibi figure (head ~23px, body ~24px, feet on y = 61).
// Look is derived from race / profession / rarity only, not from any specific character.
// ============================================================

const raceHas = (race, ...names) => names.some((n) => race.includes(n));

// Where the right hand grips each held weapon; null = hand hangs at the side.
const GRIP = {
  blade: [58.8, 48], flameblade: [58.8, 48], spear: [59.2, 46], staff: [59.7, 46], ice: [59.7, 46],
  gun: [58, 45.5], cannon: [57.5, 41],
};

function buildTones(pal) {
  return {
    hair: pal.hair, hairDk: shadeHex(pal.hair, -30), hairDeep: shadeHex(pal.hair, -55), hairHi: shadeHex(pal.hair, 36),
    skin: pal.skin, skinSh: shadeHex(pal.skin, -24),
    coat: pal.coat, coatDk: shadeHex(pal.coat, -26), coatHi: shadeHex(pal.coat, 24),
    inner: pal.inner || '#0f172a', trim: pal.trim,
    pants: '#1b2130', boot: '#0e121b',
  };
}

function paintTail(g, race, c) {
  if (raceHas(race, '龙', '麒麟')) {
    strokePath(g, [[53, 56], [60, 58], [66, 56], [70, 51]], 3.2, c.hairDk, 0.9);
    for (const [x, y] of [[58, 56], [62, 56], [66, 54], [68, 51]]) dot(g, x, y, 0.5, c.trim);
  } else if (raceHas(race, '德拉克', '瓦伊凡')) {
    strokePath(g, [[53, 56], [60, 58], [66, 55], [69, 49]], 3, '#2a2230', 0.7);
    for (const [x, y] of [[59, 56], [63, 56], [67, 52]]) dot(g, x, y, 0.5, '#7f1d1d');
  } else if (raceHas(race, '鲁珀', '沃尔珀', '佩洛')) {
    strokePath(g, [[55, 54], [61, 53], [65, 48], [66, 42]], 2, c.hair, 3.2);
    strokePath(g, [[58, 55], [63, 52], [66, 47]], 0.6, c.hairDk);
    fillEllipse(g, 66, 41.5, 2.4, 2.2, raceHas(race, '沃尔珀') ? '#f8fafc' : c.hairHi);
  } else if (raceHas(race, '菲林')) {
    strokePath(g, [[55, 54], [61, 52], [64, 47], [63, 42], [60, 40]], 1.3, c.hair, 1.1);
    dot(g, 60, 40, 1.1, c.hairHi);
  } else if (raceHas(race, '库兰塔')) {
    strokePath(g, [[55, 51], [60, 53], [62, 59]], 2.4, c.hair, 1.2);
    strokePath(g, [[57, 52], [61, 56]], 0.6, c.hairHi);
  }
}

// Ears and horns sit under the hair mass, so they are painted before it.
function paintRaceHeadBack(g, race, c) {
  const pink = '#e8a0ae';
  const pair = (pts, color) => { fillPoly(g, pts, color); fillPoly(g, mirrorX(pts), color); };
  const pairStroke = (pts, r0, color, r1) => { strokePath(g, pts, r0, color, r1); strokePath(g, mirrorX(pts), r0, color, r1); };

  if (raceHas(race, '卡特斯', '奇美拉')) {
    strokePath(g, [[43, 17], [42, 10], [40, 3]], 2.6, c.hair, 2.1);
    strokePath(g, [[53, 17], [55, 10], [58, 4]], 2.6, c.hair, 2.1);
    strokePath(g, [[42.5, 15], [41.6, 9], [40.4, 4]], 0.6, pink);
    strokePath(g, [[53.5, 15], [54.8, 9], [57.4, 5]], 0.6, pink);
  } else if (raceHas(race, '温迪戈')) {
    const bone = '#e7e2d6';
    pairStroke([[41, 17], [37, 10], [33, 4]], 1.3, bone, 0.6);
    pairStroke([[37, 10], [32, 9]], 0.9, bone, 0.5);
    pairStroke([[35, 7], [37, 2]], 0.8, bone, 0.5);
  } else if (raceHas(race, '萨卡兹', '血魔', '巫妖')) {
    pairStroke([[41, 18], [37, 14], [35, 9], [36, 5]], 1.8, '#3a3a44', 0.6);
    pairStroke([[40, 16.5], [36.5, 13], [35, 9.5]], 0.5, '#6b6b78');
  } else if (raceHas(race, '龙', '麒麟')) {
    pairStroke([[42, 17], [40, 11], [36, 6]], 1.6, '#e9dcc0', 0.6);
    pairStroke([[40, 11], [43, 7]], 0.9, '#e9dcc0', 0.5);
  } else if (raceHas(race, '德拉克', '瓦伊凡')) {
    pairStroke([[41, 18], [36, 14], [32, 13]], 1.8, '#3b2a2a', 0.5);
  } else if (raceHas(race, '乌萨斯')) {
    fillEllipse(g, 39, 17, 3.4, 3.4, c.hair); fillEllipse(g, 57, 17, 3.4, 3.4, c.hair);
    fillEllipse(g, 39, 17, 1.6, 1.6, c.hairDeep); fillEllipse(g, 57, 17, 1.6, 1.6, c.hairDeep);
  } else if (raceHas(race, '沃尔珀')) {
    pair([[36, 24], [46, 15], [33, 5]], c.hair);
    pair([[38, 21], [43, 16.5], [35, 9]], '#f8fafc');
  } else if (raceHas(race, '鲁珀')) {
    pair([[37.5, 22], [45, 15], [38, 6]], c.hair);
    pair([[39, 19.5], [43, 16], [38.8, 10]], c.hairDeep);
  } else if (raceHas(race, '菲林')) {
    pair([[37.5, 23], [45, 15.5], [36, 9]], c.hair);
    pair([[39, 20], [43, 16.5], [37.8, 12]], pink);
  } else if (raceHas(race, '库兰塔')) {
    pair([[39.5, 19], [44, 16.5], [35, 9.5]], c.hair);
    pair([[40.5, 17.8], [42.6, 16.6], [37.5, 12]], c.hairDeep);
  } else if (raceHas(race, '卡普里尼')) {
    pairStroke([[40, 19], [36, 17], [34, 20], [35, 24], [38, 24]], 1.6, '#d6c8a8', 0.8);
  } else if (raceHas(race, '埃拉菲亚', '丰蹄')) {
    pairStroke([[42, 17], [40, 12], [38, 9]], 1, '#d6c8a8', 0.5);
    pairStroke([[40, 12], [37, 12]], 0.6, '#d6c8a8');
  } else if (raceHas(race, '黎博利')) {
    pair([[38, 25], [30, 20], [32, 24], [29, 26], [33, 27], [30, 30], [38, 29]], c.hairHi);
    pairStroke([[37, 26], [31, 22]], 0.5, c.hairDk);
  }
}

function paintBackHair(g, style, c) {
  if (style === 'long') {
    fillPoly(g, [[37, 24], [59, 24], [61, 49], [58, 47], [56, 51], [52, 48], [48, 51], [44, 48], [40, 51], [38, 47], [35, 49]], c.hairDk);
    strokePath(g, [[38, 30], [37, 45]], 0.5, c.hair);
    strokePath(g, [[58, 30], [59, 45]], 0.5, c.hair);
  } else if (style === 'twintail') {
    for (const side of [-1, 1]) {
      const pts = [[48 + side * 11, 21], [48 + side * 15, 29], [48 + side * 16, 39], [48 + side * 14, 50]];
      strokePath(g, pts, 2.8, c.hairDk, 1.6);
      strokePath(g, pts.map(([x, y]) => [x - side * 0.8, y]), 1.2, c.hair, 0.6);
      fillEllipse(g, 48 + side * 11, 21.5, 1.6, 1.6, c.trim);
    }
  } else if (style === 'bob') {
    fillPoly(g, [[36, 24], [60, 24], [60.5, 37], [57, 35], [54, 38], [42, 38], [39, 35], [35.5, 37]], c.hairDk);
  } else if (style === 'pony') {
    strokePath(g, [[55, 17], [61, 21], [62.5, 31], [60, 40]], 2.4, c.hairDk, 1);
    strokePath(g, [[56, 18], [60.5, 22], [61.5, 30]], 0.6, c.hair);
    dot(g, 56.5, 18.5, 1.3, c.trim);
  }
}

function paintBody(g, c, pal, grip) {
  const w = pal.bulky ? 2 : 0;

  // legs and boots
  g.fillStyle = c.pants;
  g.fillRect(44, 56, 3, 3);
  g.fillRect(50, 56, 3, 3);
  g.fillStyle = c.boot;
  g.fillRect(43, 59, 4, 3);
  g.fillRect(50, 59, 4, 3);
  g.fillStyle = '#3a4357';
  g.fillRect(44, 59, 1, 1);
  g.fillRect(51, 59, 1, 1);

  // coat with light from the upper left
  fillPoly(g, [[41 - w, 38], [55 + w, 38], [57 + w, 41], [56 + w, 50], [58 + w, 56], [38 - w, 56], [40 - w, 50], [39 - w, 41]], c.coat);
  fillPoly(g, [[53 + w, 38], [55 + w, 38], [57 + w, 41], [56 + w, 50], [58 + w, 56], [54 + w, 56], [53 + w, 50]], c.coatDk);
  g.fillStyle = c.coatHi;
  g.fillRect(41 - w, 38, 12, 1);
  g.fillRect(40 - w, 39, 3, 2);
  fillPoly(g, [[45.5, 38], [50.5, 38], [49, 49], [47, 49]], c.inner);
  strokePath(g, [[45, 38], [47, 48]], 0.5, c.trim);
  strokePath(g, [[51, 38], [49, 48]], 0.5, c.trim);
  g.fillStyle = '#151a26';
  g.fillRect(40 - w, 49, 17 + 2 * w, 2);
  g.fillStyle = c.trim;
  g.fillRect(47, 49, 3, 2);
  g.fillRect(39 - w, 55, 19 + 2 * w, 1);
  g.fillStyle = c.coatDk;
  g.fillRect(48, 51, 1, 4);

  // left arm hangs; right arm hangs or reaches the weapon grip
  strokePath(g, [[40.5 - w, 40], [38.6 - w, 46], [38.2 - w, 50]], 1.6, c.coat);
  strokePath(g, [[39.6 - w, 41], [37.8 - w, 47]], 0.5, c.coatHi);
  g.fillStyle = c.trim;
  g.fillRect(37 - w, 50, 3, 1);
  fillEllipse(g, 38.2 - w, 52.3, 1.6, 1.6, pal.hooded ? '#0f172a' : c.skin);
  if (grip) {
    strokePath(g, [[55.5 + w, 40], [57.6 + w, 44], grip], 1.6, c.coatDk);
  } else {
    strokePath(g, [[55.5 + w, 40], [57.4 + w, 46], [57.8 + w, 50]], 1.6, c.coatDk);
    g.fillStyle = c.trim;
    g.fillRect(57 + w, 50, 3, 1);
    fillEllipse(g, 57.8 + w, 52.3, 1.6, 1.6, pal.hooded ? '#0f172a' : c.skin);
  }

  // collar piece
  if (pal.furCollar) {
    fillEllipse(g, 48, 38.6, 10, 2.4, pal.furCollar);
    for (const x of [39, 43, 48, 53, 57]) dot(g, x, 39.6, 1.4, pal.furCollar);
    g.fillStyle = shadeHex(pal.furCollar, -30);
    g.fillRect(41, 40, 14, 1);
  } else if (pal.scarf) {
    fillPoly(g, [[40, 36.5], [56, 36.5], [57, 40], [39, 40]], pal.scarf);
    g.fillStyle = shadeHex(pal.scarf, -30);
    g.fillRect(40, 39, 16, 1);
    strokePath(g, [[42, 40], [41.4, 46]], 1.1, pal.scarf, 0.9);
  }
}

function paintHead(g, c, pal, look) {
  if (pal.hooded) {
    fillEllipse(g, 48, 26, 12, 11.5, c.coatDk);
    fillEllipse(g, 47.5, 25.2, 11.2, 10.6, c.coat);
    strokePath(g, ellipsePoints(47.2, 24.6, 9.8, 9.4, 16).slice(9, 14), 0.5, c.coatHi);
    fillEllipse(g, 48, 29.5, 8, 7, '#04060c');
    const visor = pal.visor || '#22d3ee';
    g.fillStyle = shadeHex(visor, -60);
    g.fillRect(42, 29, 13, 2);
    g.fillStyle = shadeHex(visor, 50);
    g.fillRect(43, 29, 4, 1);
    g.fillStyle = '#fef08a';
    g.fillRect(52, 30, 1, 1);
    return;
  }

  // hair mass, shadowed toward the lower right
  fillEllipse(g, 48, 25.5, 11.5, 10.5, c.hairDk);
  fillEllipse(g, 47.5, 24.5, 10.8, 9.6, c.hair);
  for (let x = 41; x <= 55; x++) {
    if ((x + look.bangShift) % 4 === 1) continue;
    const y = 17 + Math.round(((x - 48) / 7) ** 2 * 2);
    g.fillStyle = c.hairHi;
    g.fillRect(x, y, 1, 1);
  }

  // face
  fillEllipse(g, 48, 30, 8.6, 7, c.skin);
  g.fillStyle = c.skinSh;
  g.fillRect(46, 37, 5, 1);

  // eyes
  paintEye(g, 42, 29, pal.eyes, false, look);
  paintEye(g, 51, 29, pal.eyes, true, look);

  if (pal.masked) {
    fillPoly(g, [[40, 32], [56, 32], [55, 36], [48, 38.5], [41, 36]], '#2d333d');
    fillEllipse(g, 45, 35, 1.6, 1.4, '#4b5563');
    fillEllipse(g, 51, 35, 1.6, 1.4, '#4b5563');
    g.fillStyle = '#6b7280';
    g.fillRect(41, 32, 15, 1);
    return;
  }

  // mouth and blush
  g.fillStyle = shadeHex(c.skin, -80);
  if (look.mouth === 'smile') {
    g.fillRect(47, 34, 2, 1);
    g.fillRect(46, 33, 1, 1);
    g.fillRect(49, 33, 1, 1);
  } else {
    g.fillRect(47, 34, look.female ? 1 : 2, 1);
  }
  g.fillStyle = 'rgba(244,114,142,0.45)';
  g.fillRect(41, 33, 2, 1);
  g.fillRect(54, 33, 2, 1);

  // bangs: zig-zag strands, each casting a 1px shadow on the forehead
  for (let i = 0; i < 19; i++) {
    const x = 39 + i;
    const base = BANG_PATTERN[(i + look.bangShift) % BANG_PATTERN.length];
    const len = Math.max(1, Math.min(6, base + Math.round(look.sweep * (i / 18 - 0.5))));
    g.fillStyle = c.hair;
    g.fillRect(x, 21, 1, len);
    if (x >= 40 && x <= 56) {
      g.fillStyle = c.skinSh;
      g.fillRect(x, 21 + len, 1, 1);
    }
  }
  // side locks framing the face
  const lock = look.style === 'short' || look.style === 'spiky' ? 8 : 13;
  g.fillStyle = c.hair;
  g.fillRect(39, 21, 2, lock);
  g.fillRect(56, 21, 2, lock);
  g.fillStyle = c.hairDk;
  g.fillRect(40, 25, 1, lock - 4);
  g.fillRect(56, 25, 1, lock - 4);
  if (look.style === 'spiky') {
    fillPoly(g, [[40, 18], [42, 11], [45, 16]], c.hair);
    fillPoly(g, [[45, 16], [49, 9], [51, 15]], c.hair);
    fillPoly(g, [[51, 15], [55, 11], [56, 18]], c.hair);
  }
}

const BANG_PATTERN = [2, 4, 6, 5, 3, 5, 6, 4, 2, 4, 6, 5, 3, 5, 6, 4];

// 4x4 eye: lash, shaded iris with pupil and catchlight, bright lower rim. Male eyes are one row shorter.
function paintEye(g, x, y, color, mirrored, look) {
  const dk = shadeHex(color, -70);
  const hi = shadeHex(color, 60);
  g.fillStyle = INK;
  g.fillRect(x, y, 4, 1);
  if (look.female) g.fillRect(mirrored ? x + 4 : x - 1, y - (look.sharp ? 1 : 0), 1, 1);
  const rows = look.female ? 3 : 2;
  g.fillStyle = color;
  g.fillRect(x, y + 1, 4, rows);
  g.fillStyle = dk;
  g.fillRect(x, y + 1, 4, 1);
  g.fillRect(x + 1, y + 2, 2, 1);
  if (look.female) {
    g.fillStyle = hi;
    g.fillRect(x + 1, y + 3, 2, 1);
  }
  g.fillStyle = '#ffffff';
  g.fillRect(mirrored ? x + 2 : x + 1, y + 1, 1, 1);
}

function paintRaceHeadFront(g, race, c) {
  if (raceHas(race, '佩洛')) {
    fillEllipse(g, 37.5, 27, 2.6, 5.5, c.hairDk);
    fillEllipse(g, 58.5, 27, 2.6, 5.5, c.hairDk);
  }
}

function paintHeadwear(g, pal) {
  if (pal.hat === 'tricorne') {
    fillPoly(g, [[33, 19.5], [63, 19.5], [60, 16], [53, 15], [48, 9], [43, 15], [36, 16]], '#1e2533');
    g.fillStyle = pal.trim;
    g.fillRect(38, 17, 21, 1);
  } else if (pal.crown) {
    fillPoly(g, [[42, 16.5], [54, 16.5], [55, 10], [52, 13], [48, 8], [44, 13], [41, 10]], '#fbbf24');
    g.fillStyle = '#fef08a';
    g.fillRect(43, 15, 10, 1);
    g.fillStyle = '#f43f5e';
    g.fillRect(47, 12, 2, 2);
  }
}

function paintInfection(g) {
  fillPoly(g, [[39, 42], [41, 37.5], [43.5, 42]], '#d97706');
  fillPoly(g, [[41, 41], [42.5, 38.5], [43.5, 41]], '#fbbf24');
  g.fillStyle = '#fef3c7';
  g.fillRect(41, 39, 1, 1);
}

// Held weapon on its own layer so it gets its own outline over the body.
function paintWeapon(g, weapon, c, grip) {
  if (weapon === 'blade' || weapon === 'flameblade') {
    const steel = weapon === 'flameblade' ? '#f97316' : '#cbd5e1';
    const edge = weapon === 'flameblade' ? '#fde047' : '#ffffff';
    strokePath(g, [[60, 46], [68, 22]], 1.1, steel, 0.6);
    strokePath(g, [[59.4, 45], [67.3, 22.5]], 0.5, edge);
    strokePath(g, [[57, 45.5], [62.7, 47.5]], 0.9, '#64748b');
    strokePath(g, [[59.5, 47], [58, 52]], 0.8, '#3b2a20');
    dot(g, 57.9, 52.6, 0.9, c.trim);
  } else if (weapon === 'spear') {
    strokePath(g, [[58, 61], [62, 10]], 0.6, '#8b6b4a');
    fillPoly(g, [[62.4, 3], [64.6, 10], [62.6, 13], [60.4, 10]], c.trim);
    strokePath(g, [[62.4, 5], [62.4, 11]], 0.5, '#ffffff');
    strokePath(g, [[60.6, 13], [64.4, 13]], 0.6, '#475569');
  } else if (weapon === 'staff' || weapon === 'ice') {
    const crystal = weapon === 'ice' ? '#7dd3fc' : c.trim;
    strokePath(g, [[59, 60], [61, 18]], 0.6, '#7c5a3a');
    strokePath(g, ellipsePoints(61.3, 14, 3.2, 3.6, 20), 0.5, '#94a3b8');
    fillPoly(g, [[61.3, 10.5], [63, 14], [61.3, 17.5], [59.6, 14]], crystal);
    g.fillStyle = '#ffffff';
    g.fillRect(61, 12, 1, 2);
  } else if (weapon === 'gun') {
    fillPoly(g, [[46, 46.5], [51, 45], [51.5, 48], [47, 49.5]], '#3b4252');
    fillPoly(g, [[50, 45], [66, 41], [67, 43.5], [51, 47.5]], '#2b3444');
    strokePath(g, [[66, 41.8], [72, 40.3]], 0.6, '#1f2733');
    strokePath(g, [[54, 44.6], [63, 42.4]], 0.5, c.trim);
    g.fillStyle = '#1f2733';
    g.fillRect(56, 46, 2, 3);
  } else if (weapon === 'cannon') {
    fillPoly(g, [[50, 36], [72, 30], [73.5, 35], [51.5, 41]], '#33303a');
    strokePath(g, [[52, 37], [71, 31.8]], 0.5, '#57525f');
    fillEllipse(g, 73, 32.6, 1.6, 2.8, '#18181b');
    strokePath(g, [[61, 33.6], [62.3, 38]], 0.6, c.trim);
  } else if (weapon === 'shield') {
    fillPoly(g, [[30, 38], [40, 38], [40, 52], [35, 57.5], [30, 52]], '#334155');
    fillPoly(g, [[31.5, 39.5], [38.5, 39.5], [38.5, 51.4], [35, 55.4], [31.5, 51.4]], c.coat);
    g.fillStyle = c.trim;
    g.fillRect(34, 41, 2, 12);
    g.fillRect(32, 45, 6, 1);
  } else if (weapon === 'orb' || weapon === 'arts' || weapon === 'prts') {
    fillEllipse(g, 65, 30, 3, 3, '#1e293b');
    fillEllipse(g, 65, 30, 2, 2, c.trim);
    g.fillStyle = '#ffffff';
    g.fillRect(64, 29, 1, 1);
  }
  if (grip) fillEllipse(g, grip[0], grip[1], 1.7, 1.7, c.skin);
}

// Light effects are not outlined: wings sit behind the figure, halos and glows in front of it.
function paintBackGlow(ctx, race) {
  if (!raceHas(race, '萨科塔')) return;
  const outer = [[44, 42], [30, 33], [25, 35], [28, 39], [24, 42], [29, 45], [27, 49], [42, 48]];
  const inner = [[44, 42], [32, 36], [29, 40], [32, 44], [42, 46]];
  for (const pts of [outer, mirrorX(outer)]) fillPoly(ctx, pts, 'rgba(255,248,220,0.42)');
  for (const pts of [inner, mirrorX(inner)]) fillPoly(ctx, pts, 'rgba(255,255,255,0.8)');
}

function paintFrontGlow(ctx, race, weapon, c) {
  if (raceHas(race, '萨科塔')) {
    fillEllipse(ctx, 48, 11, 9, 2.8, 'rgba(253,224,71,0.25)');
    strokePath(ctx, ellipsePoints(48, 11, 7, 1.8, 32), 0.5, '#fde68a');
  }
  if (weapon === 'orb' || weapon === 'arts' || weapon === 'prts') {
    fillEllipse(ctx, 65, 30, 6, 6, hexA(c.trim, 0.18));
  } else if (weapon === 'staff' || weapon === 'ice') {
    fillEllipse(ctx, 61.3, 14, 5.5, 5.5, hexA(weapon === 'ice' ? '#7dd3fc' : c.trim, 0.2));
  } else if (weapon === 'flameblade') {
    for (const [x, y] of [[69, 24], [66, 30], [70, 31], [64, 36], [67, 38]]) dot(ctx, x, y, 0.5, 'rgba(253,186,116,0.85)');
  }
}

function pickLook(pal, card, rng) {
  const female = card.gender === '女';
  const style = pal.hairStyle || (female ? pick(rng, ['long', 'bob', 'twintail', 'pony']) : pick(rng, ['short', 'spiky', 'short', 'pony']));
  return {
    female,
    style,
    sharp: rng() < 0.4,
    mouth: rng() < 0.5 ? 'smile' : 'flat',
    bangShift: Math.floor(rng() * BANG_PATTERN.length),
    sweep: Math.round((rng() - 0.5) * 6),
  };
}

function drawChibiHumanoid(ctx, pal, card, rng) {
  const c = buildTones(pal);
  const race = pal.race || '';
  const look = pickLook(pal, card, rng);
  const grip = pal.hooded ? null : GRIP[pal.weapon] || null;

  fillEllipse(ctx, 48, 62.5, 13, 1.6, 'rgba(0,0,0,0.45)');
  paintBackGlow(ctx, race);

  const fig = newLayer();
  const g = fig.getContext('2d');
  if (pal.cape) {
    fillPoly(g, [[40, 38], [56, 38], [62, 58], [34, 58]], pal.cape);
    g.fillStyle = shadeHex(pal.cape, -26);
    for (const x of [37, 43, 53, 59]) g.fillRect(x, 50, 1, 8);
  }
  if (!pal.hooded) paintBackHair(g, look.style, c);
  paintTail(g, race, c);
  paintBody(g, c, pal, grip);
  if (card.infected === '感染者') paintInfection(g);
  if (!pal.hooded) paintRaceHeadBack(g, race, c);
  paintHead(g, c, pal, look);
  if (!pal.hooded) {
    paintRaceHeadFront(g, race, c);
    paintHeadwear(g, pal);
  }
  outlineLayer(fig);
  ctx.drawImage(fig, 0, 0);

  if (pal.weapon) {
    const wl = newLayer();
    paintWeapon(wl.getContext('2d'), pal.weapon, c, grip);
    outlineLayer(wl);
    ctx.drawImage(wl, 0, 0);
  }
  paintFrontGlow(ctx, race, pal.weapon, c);
}

const PROFESSION_WEAPON = {
  '先锋': 'spear', '近卫': 'blade', '重装': 'shield', '狙击': 'gun',
  '术师': 'staff', '医疗': 'staff', '辅助': 'orb', '特种': 'blade',
};

function resolvePalette(card, rng) {
  const [coat, inner, trim] = pick(rng, COAT_SETS);
  const rarityHigh = card.rarity === 'UR' || card.rarity === 'SSR';
  let weapon = PROFESSION_WEAPON[card.profession] || (card.kind === 'npc' && card.star >= 5 ? 'orb' : null);
  if (weapon === 'blade' && rarityHigh && rng() < 0.4) weapon = 'flameblade';
  if (weapon === 'staff' && rng() < 0.2) weapon = 'ice';
  if (weapon === 'gun' && rarityHigh && rng() < 0.3) weapon = 'cannon';
  const extra = rng();
  return {
    hair: pick(rng, HAIR_COLORS),
    coat, inner, trim,
    skin: pick(rng, SKINS),
    eyes: pick(rng, ['#38bdf8', '#f59e0b', '#f43f5e', '#10b981', '#a855f7', '#64748b']),
    race: card.race || '泰拉住民',
    weapon,
    hooded: card.name === '博士',
    cape: rarityHigh ? shadeHex(coat, -14) : null,
    scarf: extra < 0.22 ? trim : null,
    furCollar: extra >= 0.22 && extra < 0.32 ? '#e2e8f0' : null,
    hat: card.region === '阿戈尔' && rng() < 0.35 ? 'tricorne' : null,
    crown: card.rarity === 'UR' && card.kind === 'npc' && rng() < 0.3,
    bulky: card.profession === '重装' && rng() < 0.5,
  };
}

const OPERATOR_ART_BASE = new URL('../assets/operators/', import.meta.url).href;

export function getCardProceduralPortrait(card) {
  const cacheKey = `${card.key}:${card.id}:${card.rarity}:v3`;
  if (portraitCache.has(cacheKey)) return portraitCache.get(cacheKey);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const rng = createSeededPRNG(`PX3:${card.key}:${card.id}:${card.name}`);
  const pal = resolvePalette(card, rng);

  drawBackground(ctx, card, rng);

  if (card.kind === 'enemy') {
    drawEnemy(ctx, card, rng);
  } else if (pal.race === '机械' || card.infected === '机械体') {
    drawRobotChibi(ctx, pal);
  } else {
    drawChibiHumanoid(ctx, pal, card, rng);
  }

  ctx.strokeStyle = 'rgba(0,0,0,0.38)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, W - 1, H - 1);

  const url = canvas.toDataURL('image/png');
  if (portraitCache.size >= MAX_CACHE) {
    portraitCache.delete(portraitCache.keys().next().value);
  }
  portraitCache.set(cacheKey, url);
  return url;
}

export function getCardPixelPortrait(card) {
  if (card?.kind === 'operator' && card.key && card.key.startsWith('char_')) {
    return `${OPERATOR_ART_BASE}${card.key}.png`;
  }
  return getCardProceduralPortrait(card);
}

// ============================================================
// Hostile units: original creature designs per PRTS enemy category; humanoid enemies reuse the
// chibi renderer with hooded visors or gas masks.
// ============================================================

const ENEMY_BACKDROP = {
  海怪: '阿戈尔', 化物: '炎国', 野生动物: '萨尔贡', 感染生物: '乌萨斯',
  萨卡兹: '卡兹戴尔', 宿主: '卡兹戴尔', 其他: '维多利亚',
  法术造物: '维多利亚', 源石造物: '哥伦比亚', 坍缩体: '卡兹戴尔',
};

const nameHas = (name, ...words) => words.some((w) => name.includes(w));

// Body / accent colours from the variant words in the name.
function variantTones(name, base, accent) {
  if (nameHas(name, '酸液', '酸')) return { base: '#5b6b3a', accent: '#a3e635' };
  if (nameHas(name, '高能', '爆', '狂暴', '暴')) return { base: '#6b2f2a', accent: '#ef4444' };
  if (nameHas(name, '冰', '霜', '雪', '寒')) return { base: '#4b6a80', accent: '#7dd3fc' };
  if (nameHas(name, '富营养')) return { base: '#7c5a8c', accent: '#f0abfc' };
  return { base, accent };
}

function withOutline(ctx, paint) {
  const layer = newLayer();
  paint(layer.getContext('2d'));
  outlineLayer(layer);
  ctx.drawImage(layer, 0, 0);
}

function paintCrystal(g, x, y, h, color) {
  fillPoly(g, [[x - 2.5, y], [x, y - h], [x + 2.5, y]], color);
  strokePath(g, [[x - 0.6, y - 1], [x - 0.2, y - h + 2]], 0.5, shadeHex(color, 60));
}

function paintSlug(g, t) {
  const dk = shadeHex(t.base, -30);
  fillEllipse(g, 48, 54, 14, 6.5, t.base);
  fillEllipse(g, 48, 57.5, 12, 2.6, dk);
  for (const x of [40, 46, 52]) strokePath(g, [[x, 49], [x - 1, 56]], 0.5, dk);
  strokePath(g, ellipsePoints(47, 53, 11.5, 5, 28).slice(16, 23), 0.5, shadeHex(t.base, 35));
  fillEllipse(g, 61, 55, 5, 4.5, t.base);
  strokePath(g, [[62, 51], [64, 46], [66, 45]], 0.5, dk);
  strokePath(g, [[60, 51], [60, 46], [62, 44]], 0.5, dk);
  dot(g, 63.5, 54, 0.9, '#fef08a');
  paintCrystal(g, 43, 50, 8, t.accent);
  paintCrystal(g, 51, 49, 10, t.accent);
  paintCrystal(g, 57, 51, 5, shadeHex(t.accent, -20));
}

function paintQuadruped(g, t, horned) {
  const dk = shadeHex(t.base, -30);
  strokePath(g, [[36, 45], [31, 41], [29, 36]], 1.6, t.base, 0.8);
  for (const [x0, x1] of [[39, 38], [43, 43], [50, 51], [54, 56]]) {
    strokePath(g, [[x0, 49], [x1, 60]], 1.3, x0 === 43 || x0 === 50 ? dk : t.base);
    dot(g, x1, 60.5, 1.1, dk);
  }
  fillEllipse(g, 46, 47, 11, 5.5, t.base);
  fillEllipse(g, 46, 49.5, 9, 2.4, dk);
  fillPoly(g, [[55, 39], [57, 32], [59.5, 38]], dk);
  fillEllipse(g, 58, 42, 5.5, 4.5, t.base);
  fillPoly(g, [[61, 40.5], [67, 42.5], [66.4, 46], [60, 46]], shadeHex(t.base, 18));
  dot(g, 66.6, 43.4, 0.8, '#111318');
  dot(g, 59.5, 41, 0.8, horned ? '#111318' : '#ef4444');
  g.fillStyle = '#f1f5f9';
  g.fillRect(62, 46, 1, 1);
  g.fillRect(64, 46, 1, 1);
  if (horned) {
    strokePath(g, [[57, 38], [55, 32], [57, 28]], 1.1, '#e7dcc0', 0.5);
  } else {
    for (const x of [40, 45, 50]) paintCrystal(g, x, 43, 5, t.accent);
  }
}

function paintCrab(g, t) {
  const dk = shadeHex(t.base, -30);
  for (const side of [-1, 1]) {
    for (const k of [0, 1, 2]) {
      strokePath(g, [[48 + side * (6 + k * 2), 53], [48 + side * (13 + k * 2), 56], [48 + side * (14 + k * 2), 61]], 0.8, dk);
    }
    strokePath(g, [[48 + side * 9, 48], [48 + side * 15, 42]], 1.2, t.base);
    fillEllipse(g, 48 + side * 17, 39, 3.4, 2.7, t.base);
    g.fillStyle = dk;
    g.fillRect(Math.round(48 + side * 17 - 1), 40, 2, 1);
    strokePath(g, [[48 + side * 3, 45], [48 + side * 4, 40]], 0.5, dk);
    dot(g, 48 + side * 4, 39.5, 1, '#111318');
  }
  fillEllipse(g, 48, 50, 12, 6.5, t.base);
  fillEllipse(g, 47, 48, 9, 3.4, shadeHex(t.base, 25));
  for (const x of [43, 48, 53]) paintCrystal(g, x, 46, 4, t.accent);
}

function paintSeaHorror(g, t, rng) {
  const dk = shadeHex(t.base, -32);
  for (let i = 0; i < 5; i++) {
    const x0 = 40 + i * 4;
    const sway = (rng() - 0.5) * 6;
    strokePath(g, [[x0, 44], [x0 - 2 + sway, 50], [x0 + sway, 55], [x0 - 2 + sway * 1.4, 61]], 1.7, i % 2 ? dk : t.base, 0.6);
  }
  fillEllipse(g, 48, 36, 10, 11, t.base);
  fillEllipse(g, 48, 41, 8, 5, dk);
  strokePath(g, ellipsePoints(47, 34, 8, 8.5, 28).slice(16, 23), 0.5, shadeHex(t.base, 35));
  for (const [x, y] of [[44, 34], [52, 34], [48, 29]]) {
    dot(g, x, y, 1.3, '#0f172a');
    dot(g, x, y, 0.5, t.accent);
  }
}

function paintGolem(g, t) {
  const dk = shadeHex(t.base, -30);
  const hi = shadeHex(t.base, 25);
  g.fillStyle = dk;
  g.fillRect(39, 50, 7, 11);
  g.fillRect(50, 50, 7, 11);
  fillPoly(g, [[31, 36], [38, 35], [38, 52], [30, 53]], dk);
  fillPoly(g, [[65, 36], [58, 35], [58, 52], [66, 53]], dk);
  fillPoly(g, [[38, 33], [58, 33], [61, 50], [35, 50]], t.base);
  fillPoly(g, [[43, 23], [53, 23], [54, 33], [42, 33]], t.base);
  g.fillStyle = hi;
  g.fillRect(38, 33, 20, 1);
  g.fillRect(43, 23, 10, 1);
  g.fillStyle = t.accent;
  g.fillRect(45, 27, 6, 2);
  strokePath(g, [[41, 38], [45, 42], [44, 47]], 0.5, t.accent);
  strokePath(g, [[55, 37], [52, 43]], 0.5, t.accent);
  paintCrystal(g, 37, 35, 5, t.accent);
}

function paintInkSpirit(g, t) {
  const ink = '#1c1917';
  strokePath(g, [[48, 45], [43, 51], [48, 55], [54, 57]], 4, ink, 0.6);
  strokePath(g, [[40, 38], [33, 42], [30, 47]], 1.8, ink, 0.5);
  strokePath(g, [[56, 38], [63, 41], [66, 46]], 1.8, ink, 0.5);
  fillEllipse(g, 48, 37, 10, 10, ink);
  fillEllipse(g, 48, 35, 6.5, 5.5, '#f5f0e6');
  strokePath(g, [[44, 34], [46.5, 35]], 0.5, t.accent);
  strokePath(g, [[52, 34], [49.5, 35]], 0.5, t.accent);
  dot(g, 48, 38.5, 0.9, t.accent);
  strokePath(g, ellipsePoints(48, 36.5, 9, 9, 28).slice(17, 22), 0.5, '#44403c');
}

function drawEnemy(ctx, card, rng) {
  const { category, status } = card.enemy || {};
  const name = card.name;
  const leader = status === '领袖';
  fillEllipse(ctx, 48, 62.5, 14, 1.6, 'rgba(0,0,0,0.45)');

  if (category === '感染生物' || category === '野生动物') {
    const isWild = category === '野生动物';
    const t = variantTones(name, isWild ? '#7a6a4f' : '#5a5560', isWild ? '#84cc16' : '#f59e0b');
    withOutline(ctx, (g) => {
      if (nameHas(name, '蟹', '壳')) paintCrab(g, t);
      else if (nameHas(name, '虫')) paintSlug(g, t);
      else paintQuadruped(g, t, isWild);
    });
  } else if (category === '海怪') {
    const t = variantTones(name, '#8fb3b8', '#5eead4');
    withOutline(ctx, (g) => paintSeaHorror(g, t, rng));
  } else if (category === '化物') {
    const t = { base: '#1c1917', accent: pick(rng, ['#dc2626', '#0d9488', '#d97706']) };
    withOutline(ctx, (g) => paintInkSpirit(g, t));
  } else if (category === '法术造物' || category === '源石造物' || category === '坍缩体') {
    const base = category === '法术造物' ? '#78716c' : category === '源石造物' ? '#57534e' : '#3f3f46';
    const accent = category === '法术造物' ? '#38bdf8' : category === '源石造物' ? '#f59e0b' : '#a855f7';
    withOutline(ctx, (g) => paintGolem(g, { base, accent }));
  } else {
    drawChibiHumanoid(ctx, resolveEnemyPalette(card, rng), card, rng);
    return;
  }
  if (leader) {
    for (let i = 0; i < 10; i++) dot(ctx, 14 + rng() * 68, 8 + rng() * 44, 0.5, 'rgba(248,113,113,0.85)');
  }
}

const ENEMY_COATS = [
  ['#2a2d34', '#15171c', '#ef4444'],
  ['#33302b', '#1a1815', '#f97316'],
  ['#1f2a2e', '#0f1518', '#dc2626'],
  ['#3a3f47', '#1b1e23', '#facc15'],
];
const ENEMY_RACES = ['人类', '乌萨斯', '鲁珀', '菲林', '卡普里尼', '库兰塔', '黎博利'];

function enemyWeapon(name) {
  if (nameHas(name, '盾', '重装', '防御', '卫兵')) return 'shield';
  if (nameHas(name, '炮', '榴弹')) return 'cannon';
  if (nameHas(name, '弩', '狙击', '射手', '枪')) return 'gun';
  if (nameHas(name, '术', '咒', '巫', '祭')) return 'staff';
  if (nameHas(name, '矛', '枪兵', '穿刺')) return 'spear';
  return 'blade';
}

function resolveEnemyPalette(card, rng) {
  const [coat, inner, trim] = pick(rng, ENEMY_COATS);
  const host = card.enemy?.category === '宿主';
  const sarkaz = card.enemy?.category === '萨卡兹' || host;
  const hooded = !host && rng() < 0.5;
  return {
    hair: pick(rng, HAIR_COLORS),
    coat, inner, trim,
    skin: host ? '#a8a29e' : pick(rng, SKINS),
    eyes: host ? '#f43f5e' : '#ef4444',
    race: sarkaz ? '萨卡兹' : pick(rng, ENEMY_RACES),
    weapon: enemyWeapon(card.name),
    hooded,
    visor: '#ef4444',
    masked: !hooded && !host && rng() < 0.7,
    hairStyle: pick(rng, ['short', 'spiky', 'pony']),
    cape: card.enemy?.status === '领袖' ? shadeHex(coat, -10) : null,
    scarf: rng() < 0.3 ? trim : null,
    bulky: nameHas(card.name, '重装', '五十夫长', '百夫长', '大'),
  };
}
