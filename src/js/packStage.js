/**
 * Unboxing stage: the player tears the tape on the cap/body seam of the 3D pass box; the cap's left end
 * lifts as the tape tears, light leaks out of that gap (DOM wedge + canvas rays along the torn segment),
 * and the cap pops off once the tape is through.
 * Light colour follows the pack's best card: N white / R blue / SR purple / SSR gold / UR rainbow (UR only).
 */

import { sound } from './audio.js';
import { getCardPixelPortrait } from './pixelArt.js';
import { renderBox3DHtml, setBoxTearPose } from './packCovers.js';
import { getPackById } from './sim.js';
import { uiIcon, medalIcon } from './icons.js';
import { buildRadarSvg } from './radar.js';

const RARITY_RANK = { N: 0, R: 1, SR: 2, SSR: 3, UR: 4, EX: 5 };
const MAX_PARTICLES = 140;

const LIGHT_PALETTES = {
  N: {
    core: '#ffffff',
    mid: '#cbd5e1',
    outer: '#64748b',
    rays: ['rgba(241,245,249,0.28)', 'rgba(148,163,184,0.22)'],
    raysFade: ['rgba(241,245,249,0.08)', 'rgba(148,163,184,0.07)'],
    flare: '#e2e8f0',
    sparks: ['#ffffff', '#e2e8f0', '#94a3b8'],
    intensity: 0.72,
  },
  R: {
    core: '#f0f9ff',
    mid: '#38bdf8',
    outer: '#0284c7',
    rays: ['rgba(125,211,252,0.34)', 'rgba(56,189,248,0.26)', 'rgba(224,242,254,0.22)'],
    raysFade: ['rgba(125,211,252,0.1)', 'rgba(56,189,248,0.09)', 'rgba(224,242,254,0.08)'],
    flare: '#38bdf8',
    sparks: ['#ffffff', '#7dd3fc', '#38bdf8', '#0ea5e9'],
    intensity: 0.92,
  },
  SR: {
    core: '#faf5ff',
    mid: '#c084fc',
    outer: '#7e22ce',
    rays: ['rgba(216,180,254,0.38)', 'rgba(192,132,252,0.3)', 'rgba(232,121,249,0.24)'],
    raysFade: ['rgba(216,180,254,0.1)', 'rgba(192,132,252,0.09)', 'rgba(232,121,249,0.08)'],
    flare: '#d8b4fe',
    sparks: ['#ffffff', '#e9d5ff', '#c084fc', '#e879f9'],
    intensity: 1.08,
  },
  SSR: {
    core: '#fffbeb',
    mid: '#fb923c',
    outer: '#ea580c',
    rays: ['rgba(254,240,138,0.48)', 'rgba(251,146,60,0.42)', 'rgba(249,115,22,0.34)', 'rgba(255,255,255,0.32)'],
    raysFade: ['rgba(254,240,138,0.12)', 'rgba(251,146,60,0.11)', 'rgba(249,115,22,0.1)', 'rgba(255,255,255,0.09)'],
    flare: '#fde047',
    sparks: ['#ffffff', '#fef08a', '#fb923c', '#f97316', '#fde047'],
    intensity: 1.35,
  },
  UR: {
    core: '#ffffff',
    mid: '#fde047',
    outer: '#ec4899',
    rays: [
      'rgba(255,42,109,0.48)',
      'rgba(255,140,0,0.46)',
      'rgba(255,230,0,0.48)',
      'rgba(0,245,160,0.44)',
      'rgba(0,217,245,0.46)',
      'rgba(77,124,255,0.46)',
      'rgba(185,77,255,0.48)',
    ],
    raysFade: [
      'rgba(255,42,109,0.11)',
      'rgba(255,140,0,0.11)',
      'rgba(255,230,0,0.11)',
      'rgba(0,245,160,0.1)',
      'rgba(0,217,245,0.11)',
      'rgba(77,124,255,0.11)',
      'rgba(185,77,255,0.11)',
    ],
    flare: '#ffffff',
    sparks: ['#ffffff', '#ff2a6d', '#ff8c00', '#ffe600', '#00f5a0', '#00d9f5', '#4d7cff', '#b94dff'],
    stripBg: 'linear-gradient(90deg, #ff2a6d, #ff8c00, #ffe600, #00f5a0, #00d9f5, #4d7cff, #b94dff)',
    intensity: 1.65,
  },
  EX: {
    core: '#ecfeff',
    mid: '#22d3ee',
    outer: '#0891b2',
    rays: ['rgba(34,211,238,0.46)', 'rgba(250,204,21,0.34)', 'rgba(255,255,255,0.34)'],
    raysFade: ['rgba(34,211,238,0.11)', 'rgba(250,204,21,0.09)', 'rgba(255,255,255,0.09)'],
    flare: '#22d3ee',
    sparks: ['#ffffff', '#22d3ee', '#fef08a', '#06b6d4'],
    intensity: 1.5,
  },
};

export function getLightPalette(rarity) {
  return LIGHT_PALETTES[rarity] || LIGHT_PALETTES.N;
}

export function getHighestRarity(cards) {
  let best = 'N';
  for (const c of cards) {
    if ((RARITY_RANK[c.rarity] || 0) > (RARITY_RANK[best] || 0)) best = c.rarity;
  }
  return best;
}

// Shared offscreen radial-glow sprite cache (replaces expensive Canvas2D shadowBlur!)
const GLOW_SPRITE_CACHE = new Map();
function getGlowSprite(color) {
  let spr = GLOW_SPRITE_CACHE.get(color);
  if (spr) return spr;
  const size = 32;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const half = size / 2;
  const grad = g.createRadialGradient(half, half, 1, half, half, half);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.28, color);
  grad.addColorStop(0.65, color + '55');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  GLOW_SPRITE_CACHE.set(color, c);
  return c;
}

export class VolumetricLightEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.particles = [];
    this.rings = [];
    this.ambientRarity = null;
    this.disposed = false;
    this.loopActive = false;
    this.rafId = null;
    this.time = 0;

    // Light leaks out of the seam segment a -> b (screen px)
    this.beam = { active: false, ax: 0, ay: 0, bx: 0, by: 0, power: 0, rarity: 'N' };

    // 14 organic volumetric god-ray shafts
    this.raySeeds = Array.from({ length: 14 }, (_, i) => ({
      baseAngle: -Math.PI / 2 + ((i - 6.5) / 6.5) * 1.12,
      width: 0.068 + (i % 3) * 0.044,
      lenScale: 0.72 + ((i * 37) % 10) * 0.042,
      speed: 0.75 + (i % 5) * 0.34,
      phase: i * 1.21,
      colorIdx: i,
    }));

    this._resize();
    this._onResize = () => this._resize();
    window.addEventListener('resize', this._onResize);
  }

  _resize() {
    // Cap DPR to 1.5 for volumetric glow canvas (~44% fewer pixels on Retina, identical glow quality)
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.w = w;
    this.h = h;
  }

  _wake() {
    if (this.disposed || this.loopActive) return;
    this.loopActive = true;
    const loop = () => {
      if (this.disposed || !this.loopActive) return;
      this.time += 0.016;
      const busy = this._tick();
      if (busy) {
        this.rafId = requestAnimationFrame(loop);
      } else {
        this.loopActive = false;
        this.rafId = null;
      }
    };
    this.rafId = requestAnimationFrame(loop);
  }

  setVolumetricBeam({ active, a, b, power, rarity }) {
    this.beam.active = active;
    if (a) { this.beam.ax = a.x; this.beam.ay = a.y; }
    if (b) { this.beam.bx = b.x; this.beam.by = b.y; }
    if (power != null) this.beam.power = power;
    if (rarity) this.beam.rarity = rarity;
    if (active && this.beam.power > 0.01) this._wake();
  }

  setAmbient(rarity) {
    this.ambientRarity = rarity;
    if (rarity) this._wake();
  }

  stop() {
    this.disposed = true;
    this.loopActive = false;
    this.ambientRarity = null;
    this.beam.active = false;
    this.beam.power = 0;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    this.particles.length = 0;
    this.rings.length = 0;
    this.ctx.clearRect(0, 0, this.w, this.h);
  }

  _pushParticle(p) {
    if (this.particles.length >= MAX_PARTICLES) {
      this.particles.shift();
    }
    this.particles.push(p);
  }

  // Sparks rising from random points on segment a -> b
  emitFromSegment(a, b, rarity, count = 4) {
    const pal = LIGHT_PALETTES[rarity] || LIGHT_PALETTES.N;
    for (let i = 0; i < count; i++) {
      const t = Math.random();
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 0.9;
      const spd = 1.6 + Math.random() * 4.2;
      this._pushParticle({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 1.4 + Math.random() * 2.6,
        alpha: 0.95,
        decay: 0.014 + Math.random() * 0.016,
        color: pal.sparks[Math.floor(Math.random() * pal.sparks.length)],
        gravity: -0.02,
        shape: Math.random() < 0.4 ? 'star' : 'circle',
      });
    }
    this._wake();
  }

  emitBurst(x, y, rarity) {
    const pal = LIGHT_PALETTES[rarity] || LIGHT_PALETTES.N;
    const count = rarity === 'EX' ? 120 : rarity === 'UR' ? 120 : rarity === 'SSR' ? 96 : rarity === 'SR' ? 60 : 38;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.6 + Math.random() * (['SSR', 'UR', 'EX'].includes(rarity) ? 15 : 8.5);
      this._pushParticle({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.8,
        size: 2.2 + Math.random() * (['UR', 'EX'].includes(rarity) ? 5.2 : 4.0),
        alpha: 1,
        decay: 0.011 + Math.random() * 0.014,
        color: pal.sparks[Math.floor(Math.random() * pal.sparks.length)],
        gravity: rarity === 'UR' ? 0.04 : 0.085,
        shape: Math.random() < 0.36 ? 'star' : (Math.random() < 0.5 ? 'diamond' : 'streak'),
      });
    }

    const ringCount = ['EX', 'UR'].includes(rarity) ? 4 : rarity === 'SSR' ? 3 : 0;
    for (let r = 0; r < ringCount; r++) {
      this.rings.push({
        x, y,
        radius: 14 + r * 24,
        maxRadius: Math.max(this.w, this.h) * (0.48 + r * 0.15),
        alpha: 0.95 - r * 0.16,
        color: r === 0 ? pal.core : pal.sparks[r % pal.sparks.length],
        lineWidth: 6 - r * 1.1,
      });
    }
    this._wake();
  }

  _drawVolumetricGodRays(ctx) {
    const { ax, ay, bx, by, power, rarity } = this.beam;
    const pal = LIGHT_PALETTES[rarity] || LIGHT_PALETTES.N;
    const p = Math.min(1.4, power);
    const intens = pal.intensity * p;
    const segLen = Math.max(8, Math.hypot(bx - ax, by - ay));
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    const maxLen = this.h * (0.3 + p * 0.38);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1. Soft bounce glow around the opening
    const outerR = Math.max(120, segLen * 1.5) * (0.7 + p * 0.5);
    const atm = ctx.createRadialGradient(mx, my, 4, mx, my, outerR);
    atm.addColorStop(0, pal.core);
    atm.addColorStop(0.25, pal.mid);
    atm.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = Math.min(0.5, 0.12 + intens * 0.24);
    ctx.fillStyle = atm;
    ctx.beginPath();
    ctx.ellipse(mx, my, outerR, outerR * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Shafts rising from evenly spaced points along the torn segment, fanning slightly outward
    const colorOffset = rarity === 'UR' ? Math.floor(this.time * 4) : 0;
    const rayCount = this.raySeeds.length;
    const baseHalf = (segLen / rayCount) * 0.9;
    for (let i = 0; i < rayCount; i++) {
      const ray = this.raySeeds[i];
      const t = (i + 0.5) / rayCount;
      const ox = ax + (bx - ax) * t;
      const oy = ay + (by - ay) * t;
      const sway = Math.sin(this.time * ray.speed + ray.phase) * 0.05;
      const pulse = 0.7 + 0.3 * Math.sin(this.time * ray.speed * 1.7 + ray.phase);
      const ang = -Math.PI / 2 + (t - 0.5) * 0.9 + sway;
      const halfW = ray.width * 0.55 * (0.7 + p * 0.4);
      const len = maxLen * ray.lenScale;
      const cIdx = (ray.colorIdx + colorOffset) % pal.rays.length;

      const grad = ctx.createLinearGradient(ox, oy, ox + Math.cos(ang) * len, oy + Math.sin(ang) * len);
      grad.addColorStop(0, pal.core);
      grad.addColorStop(0.18, pal.rays[cIdx]);
      grad.addColorStop(0.6, pal.raysFade[cIdx]);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = Math.min(0.9, pulse * intens * 0.7);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ox - baseHalf, oy);
      ctx.lineTo(ox + Math.cos(ang - halfW) * len, oy + Math.sin(ang - halfW) * len);
      ctx.lineTo(ox + Math.cos(ang + halfW) * len, oy + Math.sin(ang + halfW) * len);
      ctx.lineTo(ox + baseHalf, oy);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Hot core along the opening itself
    ctx.lineCap = 'round';
    ctx.globalAlpha = Math.min(0.8, 0.3 + p * 0.4);
    ctx.strokeStyle = pal.mid;
    ctx.lineWidth = 10 + p * 10;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.globalAlpha = Math.min(1, 0.5 + p * 0.5);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5 + p * 2;
    ctx.stroke();

    if (p > 0.15 && Math.random() < 0.6) {
      this.emitFromSegment({ x: ax, y: ay }, { x: bx, y: by }, rarity, ['SSR', 'UR', 'EX'].includes(rarity) ? 3 : 2);
    }

    ctx.restore();
  }

  _tick() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);

    const hasBeam = this.beam.active && this.beam.power > 0.01;
    if (hasBeam) this._drawVolumetricGodRays(ctx);

    if (this.ambientRarity && ['SSR', 'UR', 'EX'].includes(this.ambientRarity) && Math.random() < 0.42) {
      const pal = LIGHT_PALETTES[this.ambientRarity];
      this._pushParticle({
        x: Math.random() * this.w,
        y: this.h + 8,
        vx: (Math.random() - 0.5) * 1.1,
        vy: -(1.5 + Math.random() * 2.6),
        size: 2 + Math.random() * 3.0,
        alpha: 0.86,
        decay: 0.007 + Math.random() * 0.006,
        color: pal.sparks[Math.floor(Math.random() * pal.sparks.length)],
        gravity: -0.015,
        shape: this.ambientRarity === 'UR' ? 'star' : 'diamond',
      });
    }

    if (this.rings.length || this.particles.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const ring = this.rings[i];
        ring.radius += (ring.maxRadius - ring.radius) * 0.085 + 6;
        ring.alpha -= 0.024;
        if (ring.alpha <= 0) { this.rings.splice(i, 1); continue; }
        ctx.globalAlpha = Math.max(0, ring.alpha);
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = ring.lineWidth;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
        ctx.stroke();
      }

      // High-FPS sprite-stamped incandescent particles (zero shadowBlur!)
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.vx *= 0.985;
        p.alpha -= p.decay;
        if (p.alpha <= 0) { this.particles.splice(i, 1); continue; }

        const a = Math.max(0, p.alpha);
        ctx.globalAlpha = a;
        const spr = getGlowSprite(p.color);
        const glowD = p.size * 4.4;
        ctx.drawImage(spr, p.x - glowD * 0.5, p.y - glowD * 0.5, glowD, glowD);

        ctx.fillStyle = p.color;
        if (p.shape === 'star') {
          ctx.fillRect(p.x - p.size * 0.9, p.y - 0.8, p.size * 1.8, 1.6);
          ctx.fillRect(p.x - 0.8, p.y - p.size * 0.9, 1.6, p.size * 1.8);
        } else if (p.shape === 'streak') {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1.2, p.size * 0.5);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    return hasBeam || !!this.ambientRarity || this.particles.length > 0 || this.rings.length > 0;
  }
}

export class PackStageController {
  constructor(rootEl, { onInspectCard, onClose, onPullNext }) {
    this.root = rootEl;
    this.onInspectCard = onInspectCard;
    this.onClose = onClose;
    this.onPullNext = onPullNext;
    this.lightFx = null;
    this.cards = [];
    this.pack = null;
    this.summary = null;
    this.progress = 0;
    this.opened = false;
    this.revealedSet = new Set();
    this._keyHandler = (e) => {
      if (!this.root.classList.contains('active')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (!this.opened) this.autoTearStrip();
        else if (this.revealedSet.size < this.cards.length) this.revealAllCards();
        else if (this.canNext1) this.onPullNext?.(this.cards.length, false);
      } else if (e.code === 'Escape') {
        if (this.revealShown) this._revealRestOr(() => this.close());
        else if (!this.opened) this.close();
      }
    };
    window.addEventListener('keydown', this._keyHandler);
  }

  // startProgress > 0: the tape was already partly torn on the home box; continue from there
  open({ pack, cards, summary, canNext1, canNext10, startProgress = 0 }) {
    cancelAnimationFrame(this._beamRaf);
    this.lightFx?.stop();
    this.pack = pack;
    this.cards = cards;
    this.summary = summary;
    this.canNext1 = canNext1;
    this.canNext10 = canNext10;
    this.maxRarity = getHighestRarity(cards);
    this.progress = 0;
    this.opened = false;
    this.revealShown = false;
    this.revealedSet = new Set();

    const pal = LIGHT_PALETTES[this.maxRarity] || LIGHT_PALETTES.N;
    const isMulti = cards.length > 1;
    const bonusPackText = (summary.bonusPacks || [])
      .map((bp) => `+${bp.qty} ${getPackById(bp.id).name}`)
      .join(' · ');
    const medalNames = summary.newMedals.map((m) => m.name).join('、');
    const medalOrundum = summary.newMedals.reduce((sum, m) => sum + (m.rewardOrundum || 0), 0);

    this.root.innerHTML = `
      <div class="stage-backdrop" data-rarity="${this.maxRarity}"></div>
      <div class="stage-sunburst ${['SSR', 'UR', 'EX'].includes(this.maxRarity) ? 'rarity-' + this.maxRarity : ''}" id="stageSunburst"></div>
      <canvas class="stage-canvas"></canvas>
      <div class="stage-flash"></div>
      <div class="rarity-cutin" id="rarityCutin"></div>
      <div class="stage-content">
        <div class="stage-topbar">
          <div class="stage-title-group">
            <span class="stage-tag">${pack.en}</span>
            <span class="stage-title">${pack.name}${isMulti ? ' · 十连' : ''}</span>
          </div>
          <div class="stage-top-actions">
            <button class="stage-ghost-btn" id="stageSkipBtn">跳过</button>
            <button class="stage-ghost-btn" id="stageBackBtn">返回</button>
          </div>
        </div>

        <div class="bag-phase" id="bagPhase">
          <div class="stage-box3d-host ${this.maxRarity === 'UR' ? 'ur-cavity-rainbow' : ''}" id="packBagWrap" style="--cav-core:${pal.core};--cav-mid:${pal.mid};--cav-out:${pal.outer};">
            ${renderBox3DHtml(pack, {
              idSuffix: 'stg',
              countBadge: isMulti ? '10 枚入' : '1 枚入',
              isStage: true,
              tearable: true,
              cubeId: 'stageCube',
              lidId: 'stageLid',
              cavityId: 'stageCavity',
            })}
          </div>
          <div class="bag-hint">按住纸条向右撕开 · 轻点自动撕开</div>
        </div>

        <div class="reveal-phase hidden" id="revealPhase">
          ${this.maxRarity === 'EX' ? `<div class="anomaly-banner">${uiIcon('alert', 'inline-ico')} PRTS // LEVEL 8 OVERRIDE</div>` : ''}

          <div class="reveal-grid ${isMulti ? 'multi-mode' : 'single-mode'}" id="revealGrid"></div>

          <div class="reveal-footer" id="revealFooter">
            <div class="reward-line">
              <span>+${summary.expGained} EXP</span>
              <span>+${summary.orundumGained} 合成玉</span>
              ${summary.goldGained > 0 ? `<span>+${summary.goldGained} 黄票</span>` : ''}
              ${summary.leveledUp ? `<span class="hl">LV.${summary.oldLevel} → ${summary.newLevel}${summary.staminaGained > 0 ? ` · +${summary.staminaGained} 认证盒` : ''}</span>` : ''}
              ${bonusPackText ? `<span class="hl">${bonusPackText}</span>` : ''}
              ${summary.newMedals.length ? `<span class="hl" title="${medalNames}">${medalIcon(summary.newMedals[0].icon, 'inline-ico')} 蚀刻章 ×${summary.newMedals.length} (+${medalOrundum}玉)</span>` : ''}
            </div>

            <div class="reveal-actions">
              ${canNext1 ? `
                <button class="next-pack-capsule" id="nextPackBtn">
                  <span class="np-star">${uiIcon('spark', 'prts-ico')}</span>
                  <span>下一盒</span>
                  <span class="np-arrow">${uiIcon('arrowRight', 'prts-ico')}</span>
                </button>
              ` : ''}
              ${canNext10 ? '<button class="next-ten-capsule" id="nextTenBtn">十连 ×10</button>' : ''}
              <button class="stage-ghost-btn" id="closeStageBtn">返回</button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.classList.add('stage-open');
    this.root.classList.add('active');
    this.lightFx = new VolumetricLightEngine(this.root.querySelector('.stage-canvas'));

    this._cacheStageRefs();
    this._bindInteractions();
    this._renderCardsFaceDown();

    if (startProgress > 0) {
      this._setProgress(startProgress);
      this.autoTearStrip();
    }
  }

  _cacheStageRefs() {
    const q = (sel) => this.root.querySelector(sel);
    this._refs = {
      host: q('#packBagWrap'),
      scene: q('#packBagWrap .box3d-scene'),
      cube: q('#stageCube'),
      cap: q('#stageLid'),
      cavity: q('#stageCavity'),
      sideTape: q('[data-tape-side]'),
      ribbon: q('[data-ribbon]'),
      seamL: q('[data-seam="l"]'),
      seamR: q('[data-seam="r"]'),
    };
  }

  // Projected screen positions of the seam's two ends (zero-size markers inside the 3D front face)
  _getSeamEnds() {
    const { seamL, seamR } = this._refs;
    const l = seamL.getBoundingClientRect();
    const r = seamR.getBoundingClientRect();
    return { l: { x: l.left, y: l.top }, r: { x: r.left, y: r.top } };
  }

  _triggerCutIn(rarity, subtitle = '') {
    if (rarity !== 'EX') return;
    const el = this.root.querySelector('#rarityCutin');
    if (!el) return;
    el.className = 'rarity-cutin active cutin-EX';
    el.innerHTML = `
      <div class="cutin-slash"></div>
      <div class="cutin-text">
        <div class="cutin-main">PRTS // LEVEL 8 OVERRIDE</div>
        <div class="cutin-sub">${subtitle || 'ACCESS GRANTED // ANOMALY'}</div>
      </div>
    `;
    clearTimeout(this._cutinTimer);
    this._cutinTimer = setTimeout(() => el.classList.remove('active'), 1150);
  }

  _bindInteractions() {
    const { host } = this._refs;
    let drag = null;

    // Drag anywhere on the box: horizontal travel across the projected seam width = tear progress
    const onDown = (e) => {
      if (this.opened) return;
      const { l, r } = this._getSeamEnds();
      drag = { x: e.clientX, y: e.clientY, start: this.progress, span: Math.max(60, r.x - l.x) };
      host.setPointerCapture?.(e.pointerId);
      host.classList.add('dragging');
    };
    const onMove = (e) => {
      if (!drag || this.opened) return;
      // the strip follows the finger both ways: dragging back re-seals the torn part until it fully opens
      const next = Math.min(1, Math.max(0, drag.start + (e.clientX - drag.x) / drag.span));
      if (Math.abs(next - this.progress) > 0.003) this._setProgress(next);
    };
    const onUp = (e) => {
      if (!drag) return;
      const moved = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
      drag = null;
      host.classList.remove('dragging');
      if (!this.opened && (this.progress >= 0.4 || moved < 10)) this.autoTearStrip();
    };

    host.addEventListener('pointerdown', onDown);
    host.addEventListener('pointermove', onMove);
    host.addEventListener('pointerup', onUp);
    host.addEventListener('pointercancel', () => { drag = null; host.classList.remove('dragging'); });

    this.root.querySelector('#stageSkipBtn').addEventListener('click', () => {
      if (!this.opened) this._triggerOpen(true);
      else this.revealAllCards();
    });
    // Leaving mid-tear: the pull is already paid and recorded, so the cards stay in the archive.
    this.root.querySelector('#stageBackBtn').addEventListener('click', () => this.close());
  }

  _setProgress(p) {
    this.progress = Math.max(0, Math.min(1, p));
    const prog = this.progress;
    setBoxTearPose(this._refs.scene, prog);
    this._refs.cube.style.transform = `rotateX(${(-14 - prog * 4).toFixed(1)}deg) rotateY(${(-28 + prog * 6).toFixed(1)}deg)`;

    const { l, r } = this._getSeamEnds();
    this.lightFx?.setVolumetricBeam({
      active: prog > 0.03,
      a: l,
      b: { x: l.x + (r.x - l.x) * prog, y: l.y + (r.y - l.y) * prog },
      power: Math.pow(prog, 0.85) * 1.1,
      rarity: this.maxRarity,
    });

    sound.playZipperTick(prog, this.maxRarity);
    if (prog >= 0.96 && !this.opened) this._triggerOpen(false);
  }

  autoTearStrip(stepSize = 0.035) {
    if (this.opened) return;
    const step = () => {
      if (this.opened || !this.root.classList.contains('active')) return;
      this._setProgress(this.progress + stepSize);
      if (!this.opened) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  _triggerOpen(skipDelay = false) {
    if (this.opened) return;
    this.opened = true;

    const { host, scene, cap, cavity, ribbon, sideTape } = this._refs;
    const flash = this.root.querySelector('.stage-flash');
    const sunburst = this.root.querySelector('#stageSunburst');
    const pal = LIGHT_PALETTES[this.maxRarity] || LIGHT_PALETTES.N;
    const isHigh = ['SSR', 'UR', 'EX'].includes(this.maxRarity);

    scene.style.setProperty('--tear', '100%');
    scene.style.setProperty('--wedge-h', '0px');
    sideTape.style.opacity = '0';
    cavity.style.opacity = '1';
    cap.classList.add('torn-off');
    ribbon.classList.add('flung');
    sound.playPackOpen(this.maxRarity);

    const { l, r } = this._getSeamEnds();
    this.lightFx?.emitBurst((l.x + r.x) / 2, (l.y + r.y) / 2, this.maxRarity);
    if (isHigh) this.lightFx?.setAmbient(this.maxRarity);

    if (isHigh) {
      this.root.classList.add('shake-heavy');
      sunburst?.classList.add('active');
      if (this.maxRarity === 'EX') this._triggerCutIn(this.maxRarity);
    } else {
      this.root.classList.add('shake-light');
    }
    flash.style.setProperty('--flash-color', pal.mid);
    flash.classList.add('flash-go');

    // Let the light play before swapping to the cards
    const delay = skipDelay
      ? (isHigh ? 500 : 200)
      : ({ UR: 1300, EX: 1300, SSR: 1100, SR: 900 }[this.maxRarity] || 750);

    // Cap gone: light pours out of the whole opening. Re-measure the rim every frame so the beam
    // follows the box through the shake and fade-out, hold full power briefly, then ease to zero.
    const beamStart = performance.now();
    const followBeam = () => {
      const k = Math.min(1, (performance.now() - beamStart) / delay);
      if (k >= 1 || !this.lightFx) return;
      const fade = k < 0.3 ? 1 : Math.pow(1 - (k - 0.3) / 0.7, 1.6);
      const ends = this._getSeamEnds();
      this.lightFx.setVolumetricBeam({ active: true, a: ends.l, b: ends.r, power: 1.4 * fade, rarity: this.maxRarity });
      this._beamRaf = requestAnimationFrame(followBeam);
    };
    followBeam();

    setTimeout(() => host.classList.add('opened-out'), Math.max(0, delay - 280));
    setTimeout(() => {
      if (!this.root.classList.contains('active')) return;
      // stop the follower before hiding the box, otherwise it would measure a hidden (0,0) rim
      cancelAnimationFrame(this._beamRaf);
      this.lightFx?.setVolumetricBeam({ active: false, power: 0 });
      this.root.querySelector('#bagPhase')?.classList.add('hidden');
      this.root.querySelector('#revealPhase')?.classList.remove('hidden');
      this.revealShown = true;
      this.root.querySelector('#stageBackBtn')?.classList.add('hidden');
      const skipBtn = this.root.querySelector('#stageSkipBtn');
      if (this.cards.length > 1) skipBtn.textContent = '全部翻开';
      else skipBtn.classList.add('hidden');

      if (this.summary.leveledUp && !isHigh) setTimeout(() => sound.playLevelUp(), 220);
      if (this.cards.length === 1) setTimeout(() => this._flipCardIndex(0, false), 150);
    }, delay);
  }

  _renderCardsFaceDown() {
    const grid = this.root.querySelector('#revealGrid');
    const newKeys = this.summary.newKeys;

    grid.innerHTML = this.cards.map((card, idx) => {
      const isNew = newKeys.has(card.key);
      const kindLabel = card.kind === 'operator' ? '实装干员' : card.kind === 'npc' ? '剧情 NPC' : card.kind === 'enemy' ? '敌方单位' : card.kind === 'anomaly' ? 'LV.8 密档' : '泰拉住民';
      const starCount = Math.min(6, Math.max(1, card.star || 3));
      const starText = card.kind === 'anomaly' ? '■■■■■■' : `${starCount}★`;
      const portraitUrl = getCardPixelPortrait(card);
      return `
        <div class="flip-card rarity-${card.rarity}" data-idx="${idx}" data-rarity="${card.rarity}" style="--enter-delay:${idx * 35}ms">
          <div class="flip-card-inner">
            <div class="card-face card-back">
              <div class="card-back-emblem">
                <svg viewBox="0 0 60 60">
                  <polygon points="30,4 56,30 30,56 4,30" fill="none" stroke="currentColor" stroke-width="2"/>
                  <polygon points="30,15 45,30 30,45 15,30" fill="currentColor" opacity="0.8"/>
                </svg>
              </div>
              <div class="card-back-tap">点击揭晓</div>
            </div>

            <div class="card-face card-front">
              <div class="card-holo"></div>
              ${['SSR', 'UR', 'EX'].includes(card.rarity) ? '<div class="card-foil-sweep"></div>' : ''}
              <div class="card-top-strip">
                <span class="rarity-pill rarity-${card.rarity}">${card.rarity === 'EX' ? 'EX // ???' : card.rarity}</span>
                <span class="card-kind-tag kind-${card.kind}">${kindLabel}</span>
                ${isNew ? '<span class="new-badge">NEW</span>' : ''}
              </div>

              <div class="card-pixel-frame">
                <img class="pixel-portrait" src="${portraitUrl}" alt="${card.name}" />
                <span class="pixel-loc-tag">${card.region}</span>
              </div>

              <div class="card-identity">
                <div class="card-name-row">
                  <div class="card-name">${card.name}</div>
                  <div class="card-stars">${starText}</div>
                </div>
                <div class="card-en">${card.profession} · ${card.race}</div>
              </div>

              <div class="card-score-bar">
                <div>
                  <div class="score-label">综合评分</div>
                  <div class="score-value">${card.rarity === 'EX' ? '■■■.■■' : card.score.toFixed(1)}</div>
                </div>
                <div class="card-rank-right">
                  <div class="score-label">综合排名 r̄</div>
                  <div class="rank-value">${card.rarity === 'EX' ? '#0' : '#' + Math.round(card.combinedRank).toLocaleString()}</div>
                </div>
              </div>

              ${this.cards.length === 1 ? `
                <div class="card-stats-single">
                  <div class="css-radar">${buildRadarSvg(card.exams)}</div>
                  <div class="css-grades">
                    ${card.mathBreakdown.items.slice(0, 6).map((it) => `
                      <span class="css-chip grade-${it.grade === '■■' ? 'redacted' : it.grade}"><em>${it.label.slice(0, 4)}</em><b>${it.grade}</b></span>
                    `).join('')}
                  </div>
                </div>
              ` : `
                <div class="card-exams-mini">
                  ${card.exams.slice(0, 6).map((g, gi) => `
                    <span class="mini-exam grade-${g === '■■' ? 'redacted' : g}">
                      <em>${['物','机','耐','策','技','源'][gi]}</em><b>${g}</b>
                    </span>
                  `).join('')}
                </div>
              `}

              <div class="card-bottom-hint">点击查看档案 · 悬浮/长按看排名</div>
            </div>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('.flip-card').forEach((el) => {
      const idx = Number(el.dataset.idx);
      let cachedRect = null;
      let tiltRaf = 0;
      let pendingEv = null;

      el.addEventListener('click', () => {
        if (!this.revealedSet.has(idx)) this._flipCardIndex(idx, false);
        else { sound.playClick(); this.onInspectCard?.(this.cards[idx]); }
      });
      el.addEventListener('pointerenter', () => {
        cachedRect = el.getBoundingClientRect();
      });
      el.addEventListener('pointermove', (e) => {
        if (!this.revealedSet.has(idx)) return;
        pendingEv = e;
        if (tiltRaf) return;
        tiltRaf = requestAnimationFrame(() => {
          tiltRaf = 0;
          if (!pendingEv) return;
          const r = cachedRect || el.getBoundingClientRect();
          const px = (pendingEv.clientX - r.left) / r.width;
          const py = (pendingEv.clientY - r.top) / r.height;
          el.style.setProperty('--tilt-x', `${((0.5 - py) * 14).toFixed(2)}deg`);
          el.style.setProperty('--tilt-y', `${((px - 0.5) * 16).toFixed(2)}deg`);
          el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
          el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
        });
      });
      el.addEventListener('pointerleave', () => {
        cachedRect = null;
        pendingEv = null;
        el.style.setProperty('--tilt-x', '0deg');
        el.style.setProperty('--tilt-y', '0deg');
      });
    });

    this.root.querySelector('#closeStageBtn')?.addEventListener('click', () => this._revealRestOr(() => this.close()));
    this.root.querySelector('#nextPackBtn')?.addEventListener('click', () => this._revealRestOr(() => this.onPullNext?.(1, false)));
    this.root.querySelector('#nextTenBtn')?.addEventListener('click', () => this._revealRestOr(() => this.onPullNext?.(10, false)));
  }

  _flipCardIndex(idx, isCascade = false) {
    if (this.revealedSet.has(idx)) return;
    this.revealedSet.add(idx);
    const el = this.root.querySelector(`.flip-card[data-idx="${idx}"]`);
    if (!el) return;
    const card = this.cards[idx];
    el.classList.add('flipped');
    sound.playCardFlip(card.rarity, isCascade);

    if (this.lightFx && ['SR', 'SSR', 'UR', 'EX'].includes(card.rarity)) {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      if (['SSR', 'UR', 'EX'].includes(card.rarity)) {
        this.lightFx.emitBurst(cx, cy, card.rarity);
        this.lightFx.setAmbient(card.rarity);
        if (card.rarity === 'EX') this._triggerCutIn(card.rarity, `${card.name}`);
        this.root.classList.remove('shake-heavy');
        void this.root.offsetWidth;
        this.root.classList.add('shake-heavy');
      } else {
        this.lightFx.emitFromSegment({ x: cx - r.width * 0.3, y: cy }, { x: cx + r.width * 0.3, y: cy }, card.rarity, 12);
      }
    }

    if (this.revealedSet.size === this.cards.length) {
      this.root.querySelector('#stageSkipBtn')?.classList.add('hidden');
    }
  }

  // Leaving the result (下一盒 / 十连 / 返回 / Esc) must never skip unseen cards: the first press
  // reveals whatever is still face down; only a press with everything revealed runs `leave`.
  _revealRestOr(leave) {
    sound.playClick();
    if (this.revealedSet.size < this.cards.length) this.revealAllCards();
    else leave();
  }

  revealAllCards() {
    let delay = 0;
    for (let i = 0; i < this.cards.length; i++) {
      if (!this.revealedSet.has(i)) {
        const idx = i;
        setTimeout(() => this._flipCardIndex(idx, true), delay);
        delay += 65;
      }
    }
  }

  close() {
    clearTimeout(this._cutinTimer);
    cancelAnimationFrame(this._beamRaf);
    this.lightFx?.stop();
    this.lightFx = null;
    document.body.classList.remove('stage-open');
    this.root.classList.remove('active', 'shake-heavy', 'shake-light');
    this.root.innerHTML = '';
    this.onClose?.();
  }
}
