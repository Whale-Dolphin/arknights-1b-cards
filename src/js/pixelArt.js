/**
 * High-Detail 96x72 Outlined Arknights Chibi Pixel-Art Renderer.
 * Upgrades character portraits with:
 *  - Clean 1px dark-ink outline around every character silhouette
 *  - 3-tone shading (shadow / base / specular highlight) on hair, face, coat, and weapons
 *  - Expressive anime-chibi eyes (lash + colored iris + lower glow + white catchlight) & blush
 *  - Diverse hairstyles (long flowing, twin-tails, bob, spiky, hooded) & Arknights outfits
 *  - Authentic race features (tall Cautus ears, Sarkaz horns, Wendigo antlers, Sankta halo+wings,
 *    Lung/Draco horns+tail, Feline/Lupo/Vulpo ears+fluffy tail, Ursus ears, Kuranta ears)
 *  - Detailed 96x72 layered Terra region pixel-art backgrounds with atmospheric lighting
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

// Curated faithful visual profiles for iconic Arknights Operators & Story NPCs
const CANON_SPRITES = {
  '阿米娅': { hair: '#523b2c', coat: '#1e4254', inner: '#f1f5f9', trim: '#22d3ee', skin: '#fde5d4', eyes: '#38bdf8', race: '卡特斯', hairStyle: 'long', weapon: 'arts', scarf: '#1e293b', rings: true },
  '凯尔希': { hair: '#cce0cc', coat: '#e2e8f0', inner: '#1e293b', trim: '#10b981', skin: '#f9e8dc', eyes: '#10b981', race: '菲林', hairStyle: 'bob', weapon: 'mon3tr' },
  '银灰': { hair: '#d8e0ea', coat: '#263142', inner: '#0f172a', trim: '#94a3b8', skin: '#f5dfcf', eyes: '#64748b', race: '菲林', hairStyle: 'short', weapon: 'blade', cape: '#475569', furCollar: '#e2e8f0' },
  '维什戴尔': { hair: '#e5e7eb', coat: '#2b121c', inner: '#18181b', trim: '#ef4444', skin: '#fce6d8', eyes: '#f43f5e', race: '萨卡兹', hairStyle: 'long', weapon: 'cannon', scarf: '#991b1b' },
  '逻各斯': { hair: '#e2e8f0', coat: '#1f1c33', inner: '#0f172a', trim: '#60a5fa', skin: '#f7e6db', eyes: '#38bdf8', race: '萨卡兹', hairStyle: 'long', weapon: 'staff', cape: '#171526' },
  '史尔特尔': { hair: '#dc2626', coat: '#1e1b24', inner: '#111827', trim: '#f97316', skin: '#fce5d4', eyes: '#c084fc', race: '萨卡兹', hairStyle: 'long', weapon: 'flameblade' },
  '能天使': { hair: '#ef4444', coat: '#272f3d', inner: '#f8fafc', trim: '#f59e0b', skin: '#fde4d2', eyes: '#f59e0b', race: '萨科塔', hairStyle: 'short', weapon: 'gun' },
  '德克萨斯': { hair: '#1e293b', coat: '#242b38', inner: '#0f172a', trim: '#f97316', skin: '#f8e0cf', eyes: '#f59e0b', race: '鲁珀', hairStyle: 'long', weapon: 'flameblade', scarf: '#dc2626' },
  '缄默德克萨斯': { hair: '#1e293b', coat: '#141824', inner: '#7f1d1d', trim: '#ef4444', skin: '#f8e0cf', eyes: '#f59e0b', race: '鲁珀', hairStyle: 'long', weapon: 'blade', cape: '#7f1d1d' },
  '拉普兰德': { hair: '#e5e9f0', coat: '#1e2430', inner: '#0f172a', trim: '#94a3b8', skin: '#f7e4d7', eyes: '#64748b', race: '鲁珀', hairStyle: 'long', weapon: 'blade', cape: '#334155' },
  '玛恩纳': { hair: '#d4a359', coat: '#334155', inner: '#1e293b', trim: '#fbbf24', skin: '#f2dac8', eyes: '#eab308', race: '库兰塔', hairStyle: 'short', weapon: 'flameblade' },
  '耀骑士临光': { hair: '#fde047', coat: '#f1f5f9', inner: '#1e293b', trim: '#f59e0b', skin: '#fde5d4', eyes: '#38bdf8', race: '库兰塔', hairStyle: 'long', weapon: 'spear', cape: '#f59e0b' },
  '陈': { hair: '#1d3b8c', coat: '#1f2937', inner: '#f8fafc', trim: '#ef4444', skin: '#f8e1ce', eyes: '#60a5fa', race: '龙', hairStyle: 'twintail', weapon: 'flameblade' },
  '令': { hair: '#bae6fd', coat: '#1b3b5c', inner: '#f0f9ff', trim: '#38bdf8', skin: '#fae8dc', eyes: '#22d3ee', race: '龙', hairStyle: 'long', weapon: 'staff', cape: '#0c4a6e' },
  '重岳': { hair: '#991b1b', coat: '#27272a', inner: '#f59e0b', trim: '#fbbf24', skin: '#eecfb8', eyes: '#f59e0b', race: '龙', hairStyle: 'short', weapon: 'blade' },
  '黍': { hair: '#a7f3d0', coat: '#166534', inner: '#fefce8', trim: '#fde047', skin: '#fae8dc', eyes: '#10b981', race: '龙', hairStyle: 'long', weapon: 'staff' },
  '斯卡蒂': { hair: '#e5e7eb', coat: '#1c1926', inner: '#991b1b', trim: '#ef4444', skin: '#fae8de', eyes: '#f43f5e', race: '阿戈尔', hairStyle: 'long', weapon: 'blade', hat: 'tricorne' },
  '浊心斯卡蒂': { hair: '#f1f5f9', coat: '#5c0e19', inner: '#18050a', trim: '#fb7185', skin: '#fae8de', eyes: '#f43f5e', race: '阿戈尔', hairStyle: 'long', weapon: 'orb', cape: '#7f1d1d' },
  '乌尔比安': { hair: '#cbd5e1', coat: '#111827', inner: '#1e293b', trim: '#38bdf8', skin: '#eed8c9', eyes: '#94a3b8', race: '阿戈尔', hairStyle: 'short', weapon: 'spear', hat: 'tricorne', cape: '#0f172a' },
  '特蕾西娅': { hair: '#f9a8d4', coat: '#f8fafc', inner: '#fdf2f8', trim: '#fbbf24', skin: '#fdeae0', eyes: '#ec4899', race: '萨卡兹', hairStyle: 'long', weapon: 'orb', crown: true, cape: '#f1f5f9' },
  '霜星': { hair: '#f1f5f9', coat: '#1e293b', inner: '#0f172a', trim: '#38bdf8', skin: '#f7eff0', eyes: '#38bdf8', race: '卡特斯', hairStyle: 'long', weapon: 'ice', scarf: '#bae6fd' },
  '爱国者': { hair: '#334155', coat: '#27272a', inner: '#18181b', trim: '#dc2626', skin: '#4b5563', eyes: '#ef4444', race: '温迪戈', hairStyle: 'short', weapon: 'spear', bulky: true, cape: '#7f1d1d' },
  '塔露拉': { hair: '#e5e7eb', coat: '#18181b', inner: '#7f1d1d', trim: '#f97316', skin: '#f8e2d4', eyes: '#f59e0b', race: '德拉克', hairStyle: 'long', weapon: 'flameblade', cape: '#450a0a' },
  '普瑞赛斯': { hair: '#1e293b', coat: '#111827', inner: '#e2e8f0', trim: '#22d3ee', skin: '#f8e6da', eyes: '#22d3ee', race: '人类', hairStyle: 'long', weapon: 'orb' },
  '特雷西斯': { hair: '#1e293b', coat: '#33121c', inner: '#111827', trim: '#dc2626', skin: '#ecd5c6', eyes: '#ef4444', race: '萨卡兹', hairStyle: 'short', weapon: 'blade', cape: '#450a0a' },
  '魏彦吾': { hair: '#1f2937', coat: '#1e293b', inner: '#b45309', trim: '#fbbf24', skin: '#efd4be', eyes: '#fbbf24', race: '龙', hairStyle: 'short', weapon: 'blade', furCollar: '#fbbf24' },
  '可露希尔': { hair: '#3730a3', coat: '#1e293b', inner: '#f8fafc', trim: '#f43f5e', skin: '#fae5d8', eyes: '#f43f5e', race: '萨卡兹', hairStyle: 'bob', weapon: 'orb' },
  '克丽斯腾·莱特': { hair: '#e2e8f0', coat: '#f8fafc', inner: '#0f172a', trim: '#f59e0b', skin: '#fae6d8', eyes: '#38bdf8', race: '黎博利', hairStyle: 'long', weapon: 'orb', cape: '#e2e8f0' },
  '博士': { hair: '#0c162b', coat: '#132645', inner: '#020617', trim: '#22d3ee', skin: '#020617', eyes: '#22d3ee', race: '■■■', weapon: 'prts', hooded: true },
};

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
  const reg = card.region || '罗德岛';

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

function drawRaceBehind(ctx, cx, race, pal) {
  const hairDk = shadeHex(pal.hair, -32);
  if (race.includes('龙') || race.includes('德拉克') || race.includes('瓦伊凡')) {
    // Sweeping outlined dragon tail
    px(ctx, cx + 8, 48, 7, 4, INK); px(ctx, cx + 13, 45, 7, 4, INK); px(ctx, cx + 17, 41, 5, 5, INK);
    px(ctx, cx + 9, 49, 5, 2, hairDk); px(ctx, cx + 14, 46, 5, 2, pal.hair); px(ctx, cx + 18, 42, 3, 3, pal.trim);
  } else if (race.includes('菲林') || race.includes('鲁珀') || race.includes('沃尔珀') || race.includes('佩洛')) {
    // Fluffy outlined tail
    px(ctx, cx + 8, 47, 7, 5, INK); px(ctx, cx + 12, 43, 7, 6, INK);
    px(ctx, cx + 9, 48, 5, 3, pal.hair); px(ctx, cx + 13, 44, 5, 4, pal.hair);
    px(ctx, cx + 15, 44, 3, 2, '#f8fafc');
  } else if (race.includes('萨科塔')) {
    // Radiant golden pixel wings!
    px(ctx, cx - 21, 34, 11, 3, 'rgba(254,240,138,0.88)');
    px(ctx, cx - 24, 37, 13, 3, 'rgba(250,204,21,0.65)');
    px(ctx, cx - 19, 40, 9, 2, 'rgba(250,204,21,0.45)');
    px(ctx, cx + 10, 34, 11, 3, 'rgba(254,240,138,0.88)');
    px(ctx, cx + 11, 37, 13, 3, 'rgba(250,204,21,0.65)');
    px(ctx, cx + 10, 40, 9, 2, 'rgba(250,204,21,0.45)');
  }
}

function drawRaceHead(ctx, cx, topY, race, pal) {
  const hairHi = shadeHex(pal.hair, 22);
  if (race.includes('卡特斯') || race.includes('奇美拉')) {
    // Tall outlined Cautus bunny ears!
    px(ctx, cx - 9, topY - 12, 5, 13, INK); px(ctx, cx - 8, topY - 11, 3, 11, pal.hair); px(ctx, cx - 7, topY - 9, 1, 8, '#fda4af');
    px(ctx, cx + 4, topY - 12, 5, 13, INK); px(ctx, cx + 5, topY - 11, 3, 11, pal.hair); px(ctx, cx + 6, topY - 9, 1, 8, '#fda4af');
  } else if (race.includes('温迪戈')) {
    // Towering Wendigo antlers
    px(ctx, cx - 12, topY - 10, 4, 12, INK); px(ctx, cx - 17, topY - 13, 8, 4, INK);
    px(ctx, cx - 11, topY - 9, 2, 10, '#e2e8f0'); px(ctx, cx - 16, topY - 12, 6, 2, '#f8fafc');
    px(ctx, cx + 8, topY - 10, 4, 12, INK); px(ctx, cx + 9, topY - 13, 8, 4, INK);
    px(ctx, cx + 9, topY - 9, 2, 10, '#e2e8f0'); px(ctx, cx + 10, topY - 12, 6, 2, '#f8fafc');
  } else if (race.includes('萨卡兹')) {
    // Curved outlined demon horns
    px(ctx, cx - 11, topY - 5, 4, 6, INK); px(ctx, cx - 14, topY - 8, 5, 4, INK);
    px(ctx, cx - 10, topY - 4, 2, 4, '#3f3f46'); px(ctx, cx - 13, topY - 7, 3, 2, '#71717a');
    px(ctx, cx + 7, topY - 5, 4, 6, INK); px(ctx, cx + 9, topY - 8, 5, 4, INK);
    px(ctx, cx + 8, topY - 4, 2, 4, '#3f3f46'); px(ctx, cx + 10, topY - 7, 3, 2, '#71717a');
  } else if (race.includes('萨科塔')) {
    // Luminous floating Sankta Halo!
    px(ctx, cx - 9, topY - 8, 18, 3, 'rgba(250,204,21,0.35)');
    px(ctx, cx - 8, topY - 7, 16, 2, '#fde047');
    px(ctx, cx - 6, topY - 7, 12, 1, '#ffffff');
  } else if (race.includes('龙') || race.includes('德拉克') || race.includes('瓦伊凡') || race.includes('麒麟')) {
    // Sculpted dragon horns
    px(ctx, cx - 10, topY - 6, 4, 7, INK); px(ctx, cx - 13, topY - 9, 4, 4, INK);
    px(ctx, cx - 9, topY - 5, 2, 5, pal.trim); px(ctx, cx - 12, topY - 8, 2, 2, '#fef9c3');
    px(ctx, cx + 6, topY - 6, 4, 7, INK); px(ctx, cx + 9, topY - 9, 4, 4, INK);
    px(ctx, cx + 7, topY - 5, 2, 5, pal.trim); px(ctx, cx + 10, topY - 8, 2, 2, '#fef9c3');
  } else if (race.includes('乌萨斯')) {
    // Round bear ears
    px(ctx, cx - 11, topY - 3, 5, 5, INK); px(ctx, cx - 10, topY - 2, 3, 3, pal.hair); px(ctx, cx - 9, topY - 1, 1, 1, '#fca5a5');
    px(ctx, cx + 6, topY - 3, 5, 5, INK); px(ctx, cx + 7, topY - 2, 3, 3, pal.hair); px(ctx, cx + 8, topY - 1, 1, 1, '#fca5a5');
  } else if (race.includes('菲林') || race.includes('鲁珀') || race.includes('沃尔珀') || race.includes('佩洛') || race.includes('库兰塔')) {
    // Pointed animal ears with inner pink highlight
    px(ctx, cx - 10, topY - 6, 5, 7, INK); px(ctx, cx - 9, topY - 5, 3, 5, pal.hair); px(ctx, cx - 8, topY - 3, 1, 3, '#fda4af');
    px(ctx, cx + 5, topY - 6, 5, 7, INK); px(ctx, cx + 6, topY - 5, 3, 5, pal.hair); px(ctx, cx + 7, topY - 3, 1, 3, '#fda4af');
  } else if (race.includes('卡普里尼') || race.includes('埃拉菲亚') || race.includes('丰蹄')) {
    px(ctx, cx - 10, topY - 6, 4, 7, INK); px(ctx, cx - 9, topY - 5, 2, 5, '#e7e5e4');
    px(ctx, cx + 6, topY - 6, 4, 7, INK); px(ctx, cx + 7, topY - 5, 2, 5, '#e7e5e4');
  } else if (race.includes('黎博利')) {
    px(ctx, cx - 3, topY - 5, 6, 4, INK); px(ctx, cx - 2, topY - 4, 4, 2, hairHi);
    px(ctx, cx - 1, topY - 7, 3, 3, pal.trim);
  }
}

function drawWeapon(ctx, cx, weapon, pal) {
  if (weapon === 'blade' || weapon === 'flameblade') {
    const col = weapon === 'flameblade' ? '#f97316' : '#cbd5e1';
    const edge = weapon === 'flameblade' ? '#fef08a' : '#ffffff';
    px(ctx, cx + 13, 19, 5, 27, INK);
    px(ctx, cx + 14, 20, 3, 25, col);
    px(ctx, cx + 15, 20, 1, 24, edge);
    px(ctx, cx + 10, 44, 11, 3, INK); px(ctx, cx + 11, 45, 9, 1, '#94a3b8');
    px(ctx, cx + 14, 47, 3, 5, INK);
  } else if (weapon === 'spear') {
    px(ctx, cx + 14, 12, 4, 48, INK);
    px(ctx, cx + 15, 13, 2, 46, '#94a3b8');
    px(ctx, cx + 13, 10, 6, 9, INK);
    px(ctx, cx + 14, 11, 4, 7, pal.trim);
    px(ctx, cx + 15, 9, 2, 4, '#ffffff');
  } else if (weapon === 'staff' || weapon === 'arts' || weapon === 'ice') {
    const orb = weapon === 'ice' ? '#38bdf8' : pal.trim;
    px(ctx, cx + 14, 24, 4, 36, INK);
    px(ctx, cx + 15, 25, 2, 34, '#78350f');
    px(ctx, cx + 12, 17, 8, 8, INK);
    px(ctx, cx + 13, 18, 6, 6, orb);
    px(ctx, cx + 14, 19, 3, 3, '#ffffff');
  } else if (weapon === 'gun' || weapon === 'cannon') {
    const h = weapon === 'cannon' ? 6 : 4;
    px(ctx, cx + 10, 38, 16, h + 2, INK);
    px(ctx, cx + 11, 39, 14, h, '#334155');
    px(ctx, cx + 22, 39, 3, h - 1, pal.trim);
    px(ctx, cx + 12, 39 + h, 3, 5, INK);
  } else if (weapon === 'shield') {
    px(ctx, cx - 22, 34, 10, 20, INK);
    px(ctx, cx - 21, 35, 8, 18, '#334155');
    px(ctx, cx - 20, 36, 6, 16, pal.coat);
    px(ctx, cx - 18, 38, 2, 12, pal.trim);
  } else if (weapon === 'orb' || weapon === 'mon3tr' || weapon === 'prts') {
    const glow = weapon === 'mon3tr' ? '#34d399' : pal.trim;
    px(ctx, cx + 15, 26, 8, 8, 'rgba(255,255,255,0.22)');
    px(ctx, cx + 16, 27, 6, 6, INK);
    px(ctx, cx + 17, 28, 4, 4, glow);
    px(ctx, cx + 18, 29, 2, 2, '#ffffff');
  }
}

function drawChibiHumanoid(ctx, pal, card, rng) {
  const cx = 48;
  const topY = 17;
  const hairDk = shadeHex(pal.hair, -28);
  const hairHi = shadeHex(pal.hair, 32);
  const coatDk = shadeHex(pal.coat, -26);
  const coatHi = shadeHex(pal.coat, 24);
  const skinSh = shadeHex(pal.skin, -18);

  // Soft ground shadow
  px(ctx, cx - 11, 61, 22, 3, 'rgba(0,0,0,0.45)');

  // Optional flowing cape behind body
  if (pal.cape) {
    px(ctx, cx - 13, 36, 26, 21, INK);
    px(ctx, cx - 12, 37, 24, 19, pal.cape);
    px(ctx, cx - 12, 53, 24, 3, shadeHex(pal.cape, -26));
  }

  // Race features behind (tail / wings)
  drawRaceBehind(ctx, cx, pal.race, pal);

  // Back hair layer (long / bob / twintails)
  const hs = pal.hairStyle || (card.gender === '女' ? pick(rng, ['long', 'bob', 'twintail']) : 'short');
  if (!pal.hooded) {
    if (hs === 'long') {
      px(ctx, cx - 12, topY + 6, 24, 24, INK);
      px(ctx, cx - 11, topY + 7, 22, 22, hairDk);
      px(ctx, cx - 10, topY + 7, 20, 18, pal.hair);
    } else if (hs === 'twintail') {
      px(ctx, cx - 15, topY + 8, 6, 22, INK); px(ctx, cx - 14, topY + 9, 4, 20, pal.hair);
      px(ctx, cx + 9, topY + 8, 6, 22, INK); px(ctx, cx + 10, topY + 9, 4, 20, pal.hair);
    } else if (hs === 'bob') {
      px(ctx, cx - 11, topY + 6, 22, 16, INK);
      px(ctx, cx - 10, topY + 7, 20, 14, pal.hair);
    }
  }

  // Outlined Legs & Tactical Boots
  px(ctx, cx - 7, 51, 6, 11, INK); px(ctx, cx + 1, 51, 6, 11, INK);
  px(ctx, cx - 6, 52, 4, 6, '#1e293b'); px(ctx, cx + 2, 52, 4, 6, '#1e293b');
  px(ctx, cx - 7, 58, 6, 3, '#0f172a'); px(ctx, cx + 1, 58, 6, 3, '#0f172a');
  px(ctx, cx - 6, 58, 2, 1, pal.trim); px(ctx, cx + 2, 58, 2, 1, pal.trim);

  // Outlined Torso / Tactical Jacket
  const bw = pal.bulky ? 20 : 16;
  const bx = cx - Math.floor(bw / 2);
  px(ctx, bx - 1, 35, bw + 2, 18, INK);
  px(ctx, bx, 36, bw, 16, pal.coat);
  px(ctx, bx, 36, bw, 3, coatHi);
  px(ctx, bx, 49, bw, 3, coatDk);
  // Inner shirt + tactical tie/trim
  px(ctx, cx - 3, 36, 6, 15, pal.inner || '#0f172a');
  px(ctx, cx - 1, 37, 2, 13, pal.trim);
  // Belt buckle
  px(ctx, bx, 47, bw, 2, INK);
  px(ctx, cx - 2, 47, 4, 2, pal.trim);
  // Optional scarf or fur collar
  if (pal.scarf || pal.furCollar) {
    const col = pal.scarf || pal.furCollar;
    px(ctx, bx - 1, 34, bw + 2, 4, INK);
    px(ctx, bx, 35, bw, 2, col);
  }

  // Outlined Arms & Hands
  px(ctx, bx - 4, 36, 4, 14, INK); px(ctx, bx - 3, 37, 2, 10, pal.coat); px(ctx, bx - 3, 47, 2, 2, pal.hooded ? '#0f172a' : pal.skin);
  px(ctx, bx + bw, 36, 4, 14, INK); px(ctx, bx + bw + 1, 37, 2, 10, pal.coat); px(ctx, bx + bw + 1, 47, 2, 2, pal.hooded ? '#0f172a' : pal.skin);

  // Outlined Chibi Head
  if (pal.hooded) {
    // Iconic Doctor Hooded Silhouette + Cyan Visor
    px(ctx, cx - 11, topY - 2, 22, 20, INK);
    px(ctx, cx - 9, topY - 4, 18, 22, INK);
    px(ctx, cx - 10, topY - 1, 20, 18, pal.coat);
    px(ctx, cx - 8, topY - 3, 16, 19, pal.coat);
    px(ctx, cx - 8, topY - 2, 16, 3, coatHi);
    px(ctx, cx - 7, topY + 3, 14, 12, '#030712');
    // Glowing PRTS Visor
    px(ctx, cx - 6, topY + 7, 12, 3, '#0e7490');
    px(ctx, cx - 5, topY + 7, 4, 1, '#67e8f9');
    px(ctx, cx + 3, topY + 8, 2, 1, '#fef08a');
    px(ctx, cx - 10, topY + 16, 20, 1, '#22d3ee');
  } else {
    // Rounded outlined head contour
    px(ctx, cx - 10, topY + 1, 20, 16, INK);
    px(ctx, cx - 8, topY - 1, 16, 19, INK);
    // Skin base + soft forehead/chin shading
    px(ctx, cx - 8, topY + 3, 16, 14, pal.skin);
    px(ctx, cx - 7, topY + 16, 14, 1, skinSh);
    // Soft anime cheek blush!
    px(ctx, cx - 7, topY + 13, 2, 1, '#fda4af');
    px(ctx, cx + 5, topY + 13, 2, 1, '#fda4af');

    // Expressive 3x4 Chibi Anime Eyes!
    // Left eye
    px(ctx, cx - 6, topY + 9, 4, 1, INK);           // upper lash
    px(ctx, cx - 5, topY + 10, 3, 3, pal.eyes);    // iris
    px(ctx, cx - 5, topY + 12, 3, 1, shadeHex(pal.eyes, 45)); // lower iris glow
    px(ctx, cx - 5, topY + 10, 1, 1, '#ffffff');   // catchlight
    // Right eye
    px(ctx, cx + 2, topY + 9, 4, 1, INK);
    px(ctx, cx + 2, topY + 10, 3, 3, pal.eyes);
    px(ctx, cx + 2, topY + 12, 3, 1, shadeHex(pal.eyes, 45));
    px(ctx, cx + 2, topY + 10, 1, 1, '#ffffff');

    // Hair cap + layered bangs + specular hair shine band!
    px(ctx, cx - 9, topY, 18, 6, pal.hair);
    px(ctx, cx - 7, topY - 1, 14, 2, pal.hair);
    px(ctx, cx - 7, topY + 1, 14, 2, hairHi); // glossy anime hair highlight!
    // Side hair locks framing face
    px(ctx, cx - 9, topY + 5, 2, 9, pal.hair);
    px(ctx, cx + 7, topY + 5, 2, 9, pal.hair);
    // Textured bangs
    px(ctx, cx - 6, topY + 5, 3, 3, pal.hair);
    px(ctx, cx - 1, topY + 5, 3, 4, pal.hair);
    px(ctx, cx + 4, topY + 5, 3, 3, pal.hair);

    // Race features on head (ears, horns, halo)
    drawRaceHead(ctx, cx, topY, pal.race, pal);

    // Optional Crown / Tricorne Hat
    if (pal.crown) {
      px(ctx, cx - 6, topY - 5, 12, 4, INK);
      px(ctx, cx - 5, topY - 4, 10, 2, '#fbbf24');
      px(ctx, cx - 5, topY - 7, 2, 3, '#fde047');
      px(ctx, cx - 1, topY - 8, 2, 4, '#ffffff');
      px(ctx, cx + 3, topY - 7, 2, 3, '#fde047');
    } else if (pal.hat === 'tricorne') {
      px(ctx, cx - 13, topY - 2, 26, 4, INK);
      px(ctx, cx - 12, topY - 1, 24, 2, '#1e293b');
      px(ctx, cx - 8, topY - 6, 16, 5, INK);
      px(ctx, cx - 7, topY - 5, 14, 4, '#272f3d');
      px(ctx, cx - 7, topY - 2, 14, 1, pal.trim);
    }
  }

  // Subtle Originium infection glint on Infected characters
  if (card.infected === '感染者') {
    px(ctx, bx - 1, 37, 3, 3, INK);
    px(ctx, bx, 38, 2, 2, '#f59e0b');
    px(ctx, bx, 37, 1, 1, '#fef08a');
  }

  // Weapon / prop
  if (pal.weapon) drawWeapon(ctx, cx, pal.weapon, pal);
}

function resolvePalette(card, rng) {
  const override = CANON_SPRITES[card.name];
  if (override) return override;

  const [coat, inner, trim] = pick(rng, COAT_SETS);
  const hair = pick(rng, HAIR_COLORS);
  const skin = pick(rng, SKINS);
  const eyes = pick(rng, ['#38bdf8', '#f59e0b', '#f43f5e', '#10b981', '#a855f7', '#64748b']);
  const profWeapon = {
    '先锋': 'spear', '近卫': 'blade', '重装': 'shield', '狙击': 'gun',
    '术师': 'staff', '医疗': 'staff', '辅助': 'orb', '特种': 'blade',
  };
  return {
    hair, coat, inner, trim, skin, eyes,
    race: card.race || '泰拉住民',
    weapon: profWeapon[card.profession] || (card.kind === 'npc' && card.star >= 5 ? 'orb' : null),
    cape: card.rarity === 'UR' || card.rarity === 'SSR' ? shadeHex(coat, -14) : null,
    scarf: rng() < 0.25 ? trim : null,
  };
}

export function getCardPixelPortrait(card) {
  const cacheKey = `${card.key}:${card.id}:${card.rarity}:v2`;
  if (portraitCache.has(cacheKey)) return portraitCache.get(cacheKey);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const rng = createSeededPRNG(`PX2:${card.key}:${card.id}:${card.name}`);
  const pal = resolvePalette(card, rng);

  drawBackground(ctx, card, rng);

  if (pal.race === '机械' || card.infected === '机械体') {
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
