/**
 * True 3D Arknights Pass Blind Box Unboxing Stage + High-FPS Volumetric Optical Light Engine.
 * Features:
 *  - Authentic Cardboard Paper Tear-Strip mounted flush on the 3D box front seam:
 *    ripping right physically peels off the paper ribbon & shears the top seal cap off (NOT a hinged lid!)
 *  - High-FPS Additive HTML5 Canvas Volumetric God-Rays (14 swaying shafts, zero per-particle shadowBlur,
 *    pre-baked offscreen glow sprites, auto-sleeping rAF loop, DPR capped to 1.5)
 *  - Rarity-accurate light color: N white / R blue / SR purple / SSR blazing orange-gold / UR 7-color Arknights rainbow
 *  - Zero native emojis — 100% custom PRTS tactical SVG iconography
 */

import { sound } from './audio.js';
import { getCardPixelPortrait } from './pixelArt.js';
import { renderBox3DHtml } from './packCovers.js';
import { getPackById } from './sim.js';
import { uiIcon, medalIcon } from './icons.js';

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

class VolumetricLightEngine {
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

    this.beam = {
      active: false,
      x: 0,
      y: 0,
      slitWidth: 20,
      power: 0,
      rarity: 'N',
    };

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

  setVolumetricBeam({ active, x, y, slitWidth, power, rarity }) {
    this.beam.active = active;
    if (x != null) this.beam.x = x;
    if (y != null) this.beam.y = y;
    if (slitWidth != null) this.beam.slitWidth = slitWidth;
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

  emitFromSeam(x, y, rarity, count = 4, spreadX = 60) {
    const pal = LIGHT_PALETTES[rarity] || LIGHT_PALETTES.N;
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 1.45;
      const ang = -Math.PI / 2 + spread;
      const spd = 2.4 + Math.random() * 6.2;
      this._pushParticle({
        x: x + (Math.random() - 0.5) * spreadX,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.1,
        size: 1.8 + Math.random() * 3.4,
        alpha: 0.95,
        decay: 0.016 + Math.random() * 0.016,
        color: pal.sparks[Math.floor(Math.random() * pal.sparks.length)],
        gravity: -0.018,
        shape: Math.random() < 0.45 ? 'star' : 'circle',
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

    const ringCount = ['EX', 'UR'].includes(rarity) ? 4 : rarity === 'SSR' ? 3 : 1;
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
    if (!this.beam.active || this.beam.power <= 0.01) return;
    const { x, y, slitWidth, power, rarity } = this.beam;
    const pal = LIGHT_PALETTES[rarity] || LIGHT_PALETTES.N;
    const p = Math.min(1.4, power);
    const intens = pal.intensity * p;
    const maxLen = Math.max(this.w, this.h) * (0.46 + p * 0.56);
    const halfSlit = Math.max(12, slitWidth * 0.45);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1. Wide Atmospheric Bounce Glow flooding the stage around the torn seam
    const outerR = Math.max(200, maxLen * 0.68);
    const atmGrad = ctx.createRadialGradient(x, y, 8, x, y, outerR);
    atmGrad.addColorStop(0, pal.core);
    atmGrad.addColorStop(0.18, pal.mid);
    atmGrad.addColorStop(0.5, pal.outer);
    atmGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = Math.min(0.8, 0.26 + intens * 0.4);
    ctx.fillStyle = atmGrad;
    ctx.beginPath();
    ctx.arc(x, y, outerR, 0, Math.PI * 2);
    ctx.fill();

    // 2. 14 Layered Volumetric God-Ray Shafts fanning straight out of the horizontal tear slit!
    const colorOffset = rarity === 'UR' ? Math.floor(this.time * 4) : 0;
    const rayLen = pal.rays.length;
    for (let i = 0; i < this.raySeeds.length; i++) {
      const ray = this.raySeeds[i];
      const sway = Math.sin(this.time * ray.speed + ray.phase) * 0.06;
      const pulse = 0.72 + 0.28 * Math.sin(this.time * (ray.speed * 1.7) + ray.phase);
      const ang = ray.baseAngle + sway;
      const halfW = ray.width * (0.65 + p * 0.72);
      const len = maxLen * ray.lenScale * (0.55 + p * 0.62);

      const x1 = x + Math.cos(ang - halfW) * len;
      const y1 = y + Math.sin(ang - halfW) * len;
      const x2 = x + Math.cos(ang + halfW) * len;
      const y2 = y + Math.sin(ang + halfW) * len;
      const xm = x + Math.cos(ang) * len;
      const ym = y + Math.sin(ang) * len;

      const cIdx = (ray.colorIdx + colorOffset) % rayLen;
      const grad = ctx.createLinearGradient(x, y, xm, ym);
      grad.addColorStop(0, pal.core);
      grad.addColorStop(0.24, pal.rays[cIdx]);
      grad.addColorStop(0.68, pal.raysFade[cIdx]);
      grad.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.globalAlpha = Math.min(0.92, pulse * intens * 0.75);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x - halfSlit * 0.65, y + 3);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x + halfSlit * 0.65, y + 3);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Blinding White-Hot Tear Slit Core
    const coreR = 46 + p * 78;
    const coreGrad = ctx.createRadialGradient(x, y, 2, x, y, coreR);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.32, pal.core);
    coreGrad.addColorStop(0.68, pal.mid);
    coreGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = Math.min(1, 0.45 + p * 0.62);
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(coreR * 1.15, halfSlit * 1.35), coreR * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4. Anamorphic Horizontal Cinema Lens Flare
    if (p > 0.18) {
      const flareW = this.w * (0.34 + p * 0.6);
      const flareH = (['SSR', 'UR', 'EX'].includes(rarity) ? 24 : 13) * (0.5 + p * 0.62);
      const flGrad = ctx.createLinearGradient(x - flareW / 2, y, x + flareW / 2, y);
      flGrad.addColorStop(0, 'rgba(0,0,0,0)');
      flGrad.addColorStop(0.25, pal.outer);
      flGrad.addColorStop(0.5, '#ffffff');
      flGrad.addColorStop(0.75, pal.outer);
      flGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = Math.min(0.9, (p - 0.15) * pal.intensity * 0.72);
      ctx.fillStyle = flGrad;
      ctx.beginPath();
      ctx.ellipse(x, y, flareW / 2, flareH, 0, 0, Math.PI * 2);
      ctx.fill();

      // Full 7-band Arknights Rainbow Prism Anamorphic Streak for UR
      if (rarity === 'UR') {
        const rb = ctx.createLinearGradient(x - flareW * 0.52, y, x + flareW * 0.52, y);
        rb.addColorStop(0, 'rgba(0,0,0,0)');
        rb.addColorStop(0.14, 'rgba(255,42,109,0.75)');
        rb.addColorStop(0.28, 'rgba(255,140,0,0.8)');
        rb.addColorStop(0.42, 'rgba(255,230,0,0.84)');
        rb.addColorStop(0.56, 'rgba(0,245,160,0.8)');
        rb.addColorStop(0.70, 'rgba(0,217,245,0.82)');
        rb.addColorStop(0.84, 'rgba(185,77,255,0.75)');
        rb.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rb;
        ctx.beginPath();
        ctx.ellipse(x, y - 4, flareW * 0.52, flareH * 0.72, -0.03, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (p > 0.15 && Math.random() < 0.65) {
      this.emitFromSeam(x, y, rarity, ['SSR', 'UR', 'EX'].includes(rarity) ? 3 : 2, slitWidth);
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
    this.dragging = false;
    this.revealedSet = new Set();
    this._keyHandler = (e) => {
      if (!this.root.classList.contains('active')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (!this.opened) this.autoTearStrip();
        else if (this.revealedSet.size < this.cards.length) this.revealAllCards();
        else if (this.canNext1) this.onPullNext?.(this.cards.length, false);
      } else if (e.code === 'Escape' && this.opened) {
        this.close();
      }
    };
    window.addEventListener('keydown', this._keyHandler);
  }

  open({ pack, cards, summary, canNext1, canNext10, instantReveal = false }) {
    this.pack = pack;
    this.cards = cards;
    this.summary = summary;
    this.canNext1 = canNext1;
    this.canNext10 = canNext10;
    this.maxRarity = getHighestRarity(cards);
    this.progress = 0;
    this.opened = false;
    this.dragging = false;
    this.revealedSet = new Set();

    const pal = LIGHT_PALETTES[this.maxRarity] || LIGHT_PALETTES.N;
    const stripFillBg = pal.stripBg || `linear-gradient(90deg, ${pal.outer}, ${pal.mid}, ${pal.core})`;
    const bonusPackText = (summary.bonusPacks || [])
      .map((bp) => `+${bp.qty} ${getPackById(bp.id).name}`)
      .join(' · ');

    // Authentic Cardboard Paper Tear-Strip mounted directly flush on the 3D box front face!
    const tearStripHtml = `
      <div class="paper-tear-onbox" id="zipperTrack">
        <div class="paper-exposed-glow" id="dragMeterFill"></div>
        <div class="paper-strip-remain" id="paperRemain">
          <span class="paper-strip-perf-top"></span>
          <span class="paper-strip-text">${uiIcon('scissors', 'strip-sci-ico')} 沿虚线撕开</span>
          <span class="paper-strip-perf-bot"></span>
        </div>
        <div class="paper-peel-tail" id="paperPeelTail"></div>
        <div class="paper-pull-ear" id="zipperSlider" role="slider" aria-label="拉动盲盒易撕纸条">
          <span class="ear-notch"></span>
          <span class="ear-txt">撕</span>
          ${uiIcon('chevronsRight', 'ear-arr-ico')}
        </div>
      </div>
    `;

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
            <span class="stage-title">${pack.name} · ${cards.length > 1 ? '十连开盒' : '单次开盒'}</span>
          </div>
          <div class="stage-top-actions">
            <button class="stage-ghost-btn" id="stageQuickOpen">撕开纸条 (Space)</button>
            <button class="stage-ghost-btn" id="stageSkipBtn">跳过</button>
          </div>
        </div>

        <div class="bag-phase" id="bagPhase">
          <div class="stage-box3d-host ${this.maxRarity === 'UR' ? 'ur-cavity-rainbow' : ''}" id="packBagWrap" style="--cav-core:${pal.core};--cav-mid:${pal.mid};--cav-out:${pal.outer};--tear-glow-bg:${stripFillBg};--tear-glow-col:${pal.mid};">
            ${renderBox3DHtml(pack, {
              idSuffix: 'stg',
              countBadge: cards.length > 1 ? '10 枚入' : '1 枚入',
              isStage: true,
              cubeId: 'stageCube',
              lidId: 'stageLid',
              cavityId: 'stageCavity',
              tearStripHtml,
            })}
          </div>
        </div>

        <div class="reveal-phase hidden" id="revealPhase">
          ${this.maxRarity === 'EX' ? `
            <div class="anomaly-banner">${uiIcon('alert', 'inline-ico')} PRTS // LEVEL 8 OVERRIDE</div>
          ` : ''}

          <div class="reveal-grid ${cards.length === 1 ? 'single-mode' : 'multi-mode'}" id="revealGrid"></div>

          <div class="reveal-footer" id="revealFooter">
            <div class="reward-chips">
              <span class="reward-chip exp">+${summary.expGained} EXP${summary.leveledUp ? ` · <strong>LV.${summary.oldLevel}→${summary.newLevel}</strong>` : ''}</span>
              <span class="reward-chip orundum">+${summary.orundumGained} 合成玉</span>
              ${summary.staminaGained > 0 ? `<span class="reward-chip stamina-gain">升级 +${summary.staminaGained} 认证盒</span>` : ''}
              ${bonusPackText ? `<span class="reward-chip bonus-pack">升级赠礼：${bonusPackText}</span>` : ''}
              ${summary.goldGained > 0 ? `<span class="reward-chip gold">+${summary.goldGained} 黄票</span>` : ''}
            </div>
            ${summary.newMedals.length ? `
              <div class="medal-toast-row">
                ${summary.newMedals.map((m) => `<span class="medal-toast">${medalIcon(m.icon, 'inline-ico')} 解锁蚀刻章【${m.name}】 (+${m.rewardOrundum}玉)</span>`).join('')}
              </div>
            ` : ''}

            <div class="reveal-actions">
              <button class="stage-ghost-btn" id="revealAllBtn">全部翻开</button>
              ${canNext1 ? `
                <button class="next-pack-capsule" id="nextPackBtn">
                  <span class="np-star">${uiIcon('spark', 'prts-ico')}</span>
                  <span>下一盒</span>
                  <span class="np-arrow">${uiIcon('arrowRight', 'prts-ico')}</span>
                </button>
              ` : ''}
              ${canNext10 ? `<button class="next-ten-capsule" id="nextTenBtn">再来十连 ×10</button>` : ''}
              <button class="stage-ghost-btn" id="closeStageBtn">返回</button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.classList.add('stage-open');
    this.root.classList.add('active');
    const canvas = this.root.querySelector('.stage-canvas');
    this.lightFx = new VolumetricLightEngine(canvas);

    this._cacheStageRefs();
    this._bindInteractions();
    this._renderCardsFaceDown();

    if (instantReveal) {
      this.autoTearStrip(0.08);
    }
  }

  _cacheStageRefs() {
    this._refs = {
      track: this.root.querySelector('#zipperTrack'),
      slider: this.root.querySelector('#zipperSlider'),
      meter: this.root.querySelector('#dragMeterFill'),
      paperRemain: this.root.querySelector('#paperRemain'),
      peelTail: this.root.querySelector('#paperPeelTail'),
      topCap: this.root.querySelector('#stageLid'),
      cube: this.root.querySelector('#stageCube'),
      cavity: this.root.querySelector('#stageCavity'),
      boxWrap: this.root.querySelector('#packBagWrap'),
    };
  }

  _getTearSeamPoint() {
    const track = this._refs?.track;
    if (!track) return { x: window.innerWidth / 2, y: window.innerHeight * 0.36, w: 120 };
    const r = track.getBoundingClientRect();
    const slitW = Math.max(24, r.width * this.progress);
    return {
      x: r.left + slitW * 0.5,
      y: r.top + r.height * 0.5,
      w: slitW,
    };
  }

  _triggerCutIn(rarity, subtitle = '') {
    if (rarity !== 'EX') return;
    const el = this.root.querySelector('#rarityCutin');
    if (!el) return;
    el.className = `rarity-cutin active cutin-EX`;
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
    const { track, slider, boxWrap } = this._refs;
    const quickBtn = this.root.querySelector('#stageQuickOpen');
    const skipBtn = this.root.querySelector('#stageSkipBtn');

    let trackRect = null;
    const updateFromClientX = (clientX) => {
      if (this.opened || !track) return;
      if (!trackRect) trackRect = track.getBoundingClientRect();
      const raw = (clientX - (trackRect.left + 14)) / Math.max(1, trackRect.width - 28);
      const next = Math.max(this.progress, Math.min(1, raw));
      if (next > this.progress + 0.004) this._setProgress(next);
    };

    let boxDragStart = null;
    const onBoxDown = (e) => {
      if (this.opened || e.target.closest('#zipperTrack')) return;
      boxDragStart = { x: e.clientX, y: e.clientY };
    };
    const onBoxMove = (e) => {
      if (!boxDragStart || this.opened) return;
      const dx = Math.max(0, e.clientX - boxDragStart.x);
      const p = Math.max(this.progress, Math.min(1, dx / 155));
      if (p > this.progress + 0.005) this._setProgress(p);
    };
    const onBoxUp = (e) => {
      if (!boxDragStart) return;
      const dx = Math.abs(e.clientX - boxDragStart.x);
      const dy = Math.abs(e.clientY - boxDragStart.y);
      boxDragStart = null;
      if (!this.opened && (this.progress >= 0.42 || (dx < 10 && dy < 10))) {
        this.autoTearStrip();
      }
    };

    const onSliderDown = (e) => {
      if (this.opened) return;
      e.stopPropagation();
      this.dragging = true;
      trackRect = track.getBoundingClientRect();
      slider.setPointerCapture?.(e.pointerId);
      slider.classList.add('dragging');
      updateFromClientX(e.clientX);
    };
    const onPointerMove = (e) => {
      if (this.dragging && !this.opened) updateFromClientX(e.clientX);
      else if (boxDragStart && !this.opened) onBoxMove(e);
    };
    const onPointerUp = (e) => {
      if (this.dragging) {
        this.dragging = false;
        trackRect = null;
        slider.classList.remove('dragging');
        if (!this.opened && this.progress >= 0.45) this.autoTearStrip();
      }
      if (boxDragStart) onBoxUp(e);
    };

    slider.addEventListener('pointerdown', onSliderDown);
    track.addEventListener('pointerdown', onSliderDown);
    boxWrap.addEventListener('pointerdown', onBoxDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    this._cleanupDrag = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    quickBtn.addEventListener('click', () => { if (!this.opened) this.autoTearStrip(); });
    skipBtn.addEventListener('click', () => {
      if (!this.opened) this._triggerOpen(true);
      else this.revealAllCards();
    });
  }

  _setProgress(p) {
    this.progress = Math.max(0, Math.min(1, p));
    const { slider, meter, paperRemain, peelTail, topCap, cube, cavity } = this._refs;
    const pct = this.progress * 100;

    // 1. Rip the cardboard paper tear-strip horizontally from left to right!
    if (slider) slider.style.left = `calc(${pct.toFixed(1)}% - ${(this.progress * 38).toFixed(1)}px)`;
    if (meter) meter.style.width = `${pct.toFixed(1)}%`;
    if (paperRemain) paperRemain.style.left = `${pct.toFixed(1)}%`;

    // 2. Grow & curl the torn-off cardboard paper ribbon tail peeling outward behind the ear!
    if (peelTail) {
      const tailW = Math.min(92, this.progress * 115);
      const tailRot = 8 + this.progress * 18;
      peelTail.style.left = `calc(${pct.toFixed(1)}% - ${(this.progress * 38).toFixed(1)}px)`;
      peelTail.style.width = `${tailW.toFixed(1)}px`;
      peelTail.style.opacity = this.progress > 0.03 ? '1' : '0';
      peelTail.style.transform = `translateY(${(this.progress * 8).toFixed(1)}px) rotate(${tailRot.toFixed(1)}deg)`;
    }

    // 3. Shear the top tear-off collar cap slightly along the perforated split (NO shoebox lid hinge!)
    if (topCap) {
      const liftY = -(this.progress * 9);
      const shearZ = -(this.progress * 4.5);
      topCap.style.transform = `translate3d(${(this.progress * 3).toFixed(1)}px, ${liftY.toFixed(1)}px, 0) rotateZ(${shearZ.toFixed(2)}deg)`;
    }
    if (cube) {
      const rx = 8 + this.progress * 4;
      const ry = -16 + this.progress * 8;
      cube.style.transform = `rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg)`;
    }
    if (cavity) {
      cavity.style.opacity = Math.min(1, this.progress * 1.45).toFixed(2);
    }

    // 4. Drive real additive Canvas Volumetric God-Rays straight out of the horizontal tear slit!
    const seam = this._getTearSeamPoint();
    this.lightFx?.setVolumetricBeam({
      active: this.progress > 0.04,
      x: seam.x,
      y: seam.y,
      slitWidth: seam.w,
      power: Math.pow(this.progress, 0.85) * 1.15,
      rarity: this.maxRarity,
    });

    sound.playZipperTick(this.progress, this.maxRarity);

    if (this.progress >= 0.85 && !this.opened) {
      this._triggerOpen(false);
    }
  }

  autoTearStrip(stepSize = 0.044) {
    if (this.opened) return;
    const step = () => {
      if (this.opened) return;
      const next = Math.min(1, this.progress + stepSize);
      this._setProgress(next);
      if (!this.opened && next < 0.86) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  _triggerOpen(skipDelay = false) {
    if (this.opened) return;
    this.opened = true;
    this.dragging = false;
    this._cleanupDrag?.();

    const { topCap, boxWrap } = this._refs;
    const flash = this.root.querySelector('.stage-flash');
    const sunburst = this.root.querySelector('#stageSunburst');
    const pal = LIGHT_PALETTES[this.maxRarity] || LIGHT_PALETTES.N;

    // Top tear-cap rips completely off and flies away cleanly!
    topCap?.classList.add('torn-off');
    sound.playPackOpen(this.maxRarity);

    const seam = this._getTearSeamPoint();
    if (this.lightFx) {
      this.lightFx.setVolumetricBeam({
        active: true,
        x: seam.x,
        y: seam.y,
        slitWidth: Math.max(180, seam.w),
        power: 1.4,
        rarity: this.maxRarity,
      });
      this.lightFx.emitBurst(seam.x, seam.y, this.maxRarity);
      if (['SSR', 'UR', 'EX'].includes(this.maxRarity)) {
        this.lightFx.setAmbient(this.maxRarity);
      }
    }

    boxWrap?.classList.add('opened-out');
    if (['SSR', 'UR', 'EX'].includes(this.maxRarity)) {
      this.root.classList.add('shake-heavy');
      sunburst?.classList.add('active');
      if (this.maxRarity === 'EX') this._triggerCutIn(this.maxRarity);
    } else {
      this.root.classList.add('shake-light');
    }

    flash.style.setProperty('--flash-color', pal.mid);
    flash.classList.add('flash-go');

    const delay = skipDelay
      ? (['SSR', 'UR', 'EX'].includes(this.maxRarity) ? 460 : 140)
      : (['UR', 'EX'].includes(this.maxRarity) ? 840 : this.maxRarity === 'SSR' ? 700 : 440);

    setTimeout(() => {
      if (!this.root.classList.contains('active')) return;
      this.lightFx?.setVolumetricBeam({ active: false, power: 0 });
      this.root.querySelector('#bagPhase')?.classList.add('hidden');
      this.root.querySelector('#revealPhase')?.classList.remove('hidden');
      this.root.querySelector('#stageQuickOpen')?.classList.add('hidden');
      const skipBtn = this.root.querySelector('#stageSkipBtn');
      if (skipBtn) skipBtn.textContent = '全部翻开';

      if (this.summary.leveledUp && !['SSR', 'UR', 'EX'].includes(this.maxRarity)) {
        setTimeout(() => sound.playLevelUp(), 220);
      }
      if (this.cards.length === 1) {
        setTimeout(() => this._flipCardIndex(0, false), 150);
      }
    }, delay);
  }

  _renderCardsFaceDown() {
    const grid = this.root.querySelector('#revealGrid');
    const newKeys = this.summary.newKeys;

    grid.innerHTML = this.cards.map((card, idx) => {
      const isNew = newKeys.has(card.key);
      const kindLabel = card.kind === 'operator' ? '实装干员' : card.kind === 'npc' ? '剧情 NPC' : card.kind === 'anomaly' ? 'LV.8 密档' : '泰拉住民';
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
              <div class="card-back-label">${card.rarity === 'UR' ? 'MYTHIC SIGNAL' : card.rarity === 'SSR' ? 'GOLD SIGNAL' : 'PRTS SEALED'}</div>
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

              <div class="card-exams-mini">
                ${card.exams.slice(0, 6).map((g, gi) => `
                  <span class="mini-exam grade-${g === '■■' ? 'redacted' : g}">
                    <em>${['物','机','耐','策','技','源'][gi]}</em><b>${g}</b>
                  </span>
                `).join('')}
              </div>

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

    this.root.querySelector('#revealAllBtn')?.addEventListener('click', () => this.revealAllCards());
    this.root.querySelector('#closeStageBtn')?.addEventListener('click', () => this.close());
    this.root.querySelector('#nextPackBtn')?.addEventListener('click', () => { sound.playClick(); this.onPullNext?.(1, false); });
    this.root.querySelector('#nextTenBtn')?.addEventListener('click', () => { sound.playClick(); this.onPullNext?.(10, false); });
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
        this.lightFx.emitFromSeam(cx, cy, card.rarity, 12, 48);
      }
    }

    if (this.revealedSet.size === this.cards.length) {
      this.root.querySelector('#revealAllBtn')?.classList.add('hidden');
    }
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
    this._cleanupDrag?.();
    this.lightFx?.stop();
    this.lightFx = null;
    document.body.classList.remove('stage-open');
    this.root.classList.remove('active', 'shake-heavy', 'shake-light');
    this.root.innerHTML = '';
    this.onClose?.();
  }
}
