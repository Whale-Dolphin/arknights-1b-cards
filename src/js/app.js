/**
 * Main Application Controller for 《泰拉十亿分之一 · PRTS 干员档案寻访》.
 * Performance-optimized PRTS dark-tactical UI:
 *  - Zero native OS emojis (100% custom Arknights PRTS inline SVG icons)
 *  - Zero wasteful full-DOM re-renders on pack switch, medal hover, search input, or 1s timer tick
 *  - rAF-throttled 3D box orbit with cached bounding rect
 *  - Debounced, paginated Archive with chunked async portrait decoding
 */

import {
  TerraSimulation,
  PACKS,
  getPackById,
  getRarePackOf,
  getDropRateTable,
  R_REF_RANK,
  POPULATION_SIZE,
} from './sim.js';
import { decodeShareCode } from './prng.js';
import {
  loadState,
  saveState,
  resetState,
  syncStamina,
  recordPulls,
  expForNextLevel,
  STAMINA_MAX,
  SUPPLY_COOLDOWN_MS,
  SAMPLE_COOLDOWN_MS,
  GRANT_COOLDOWN_MS,
  MEDALS,
  LEVEL_MILESTONES,
  countUnclaimedLevelRewards,
  countCollectionByKind,
} from './storage.js';
import { PackStageController, VolumetricLightEngine, getHighestRarity, getLightPalette } from './packStage.js';
import { sound } from './audio.js';
import { getCardPixelPortrait } from './pixelArt.js';
import { getPackCoverSvg, renderBox3DHtml, setBoxTearPose } from './packCovers.js';
import { uiIcon, medalIcon } from './icons.js';
import { buildRadarSvg } from './radar.js';
import { THEMED_PACK_IDS, getShelf, claimShelfSlot, countUnclaimedShelf, msUntilShelfReset } from './shelf.js';

let sim = null;
let state = null;
let stage = null;
let selectedPackId = 'standard';
let activeTab = 'terminal'; // terminal | shop | archive | medals
let archiveFilter = { kind: 'operator', rarity: 'ALL', region: 'ALL', query: '', ownedOnly: false };
let archiveLimit = 36;
let medalCategory = 'all';
let selectedMedalId = MEDALS[0].id;

// Cached DOM references & dirty-check state for zero-churn 1s header updates
const hdrCache = {
  level: '',
  filledSegs: -1,
  partialSeg: -1,
  orundum: '',
  gold: '',
  opened: '',
  freeReady: -1,
  muted: null,
  regenText: '',
  pileText: '',
};
let hdrEls = null;
let terminalMounted = false;
let archiveSearchTimer = null;
let archivePortraitToken = 0;

const $ = (sel) => document.querySelector(sel);

function formatCountdown(ms) {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function showToast(msg, type = 'info') {
  const box = $('#toastContainer');
  if (!box) return;
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = msg;
  box.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 300);
  }, 2600);
}

// ============================================================
// Floating Stat Hover / Long-Press Popover
// ============================================================

let popoverTimer = null;

function showStatPopover(anchorEl, html) {
  const pop = $('#statPopover');
  if (!pop || !anchorEl) return;
  pop.innerHTML = html;
  pop.classList.add('active');

  const r = anchorEl.getBoundingClientRect();
  const pw = pop.offsetWidth || 220;
  const ph = pop.offsetHeight || 72;
  let left = r.left + r.width / 2 - pw / 2;
  left = Math.max(10, Math.min(window.innerWidth - pw - 10, left));
  let top = r.top - ph - 10;
  if (top < 12) top = r.bottom + 10;

  pop.style.left = `${left}px`;
  pop.style.top = `${top}px`;
}

function hideStatPopover() {
  clearTimeout(popoverTimer);
  $('#statPopover')?.classList.remove('active');
}

function bindHoverOrLongPress(el, getHtml) {
  el.addEventListener('mouseenter', () => showStatPopover(el, getHtml()));
  el.addEventListener('mouseleave', () => hideStatPopover());
  let pressTimer = null;
  el.addEventListener('touchstart', () => {
    pressTimer = setTimeout(() => showStatPopover(el, getHtml()), 240);
  }, { passive: true });
  el.addEventListener('touchend', () => clearTimeout(pressTimer), { passive: true });
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    sound.playClick();
    showStatPopover(el, getHtml());
  });
}

document.addEventListener('click', () => hideStatPopover());

// ============================================================
// Header & 10-Segment Level Bar + Tactical Supply Crate (Dirty-Checked)
// ============================================================

function countTotalFreeReady() {
  const now = Date.now();
  let n = countUnclaimedLevelRewards(state);
  if (now - (state.lastSupplyAt || 0) >= SUPPLY_COOLDOWN_MS) n += 1;
  if (now - (state.lastFreeSampleAt || 0) >= SAMPLE_COOLDOWN_MS) n += 1;
  if (now - (state.lastOrundumGrantAt || 0) >= GRANT_COOLDOWN_MS) n += 1;
  n += countUnclaimedShelf(state, now);
  return n;
}

function formatCycleBadge(ms) {
  return `${Math.round(ms / 60_000)} 分钟循环免费`;
}

// Home tray: every base pack, each followed by its rare variant when the player owns some
function getTrayPacks() {
  return PACKS.flatMap((p) => {
    const rare = getRarePackOf(p.id);
    return rare && (state.packInventory[rare.id] || 0) > 0 ? [p, rare] : [p];
  });
}

function renderHeader() {
  if (!hdrEls) {
    hdrEls = {
      level: $('#hdrLevel'),
      segs: Array.from(document.querySelectorAll('#hdrExpSegments i')),
      orundum: $('#hdrOrundum'),
      gold: $('#hdrGold'),
      opened: $('#footOpened'),
      shopBadge: $('#shopNotifBadge'),
      chestBtn: $('#btnChest'),
      chestDot: $('#chestNotifDot'),
      muteBtn: $('#btnMute'),
    };
  }

  const remMs = syncStamina(state);
  const nextExp = expForNextLevel(state.level);
  const ratio = Math.min(1, state.exp / Math.max(1, nextExp));
  const filledSegs = Math.floor(ratio * 10);
  const partialSeg = ratio * 10 - filledSegs > 0.2 ? filledSegs : -1;

  const lvText = `Lv ${state.level}`;
  if (hdrCache.level !== lvText) {
    hdrCache.level = lvText;
    hdrEls.level.textContent = lvText;
  }

  if (hdrCache.filledSegs !== filledSegs || hdrCache.partialSeg !== partialSeg) {
    hdrCache.filledSegs = filledSegs;
    hdrCache.partialSeg = partialSeg;
    hdrEls.segs.forEach((seg, idx) => {
      seg.classList.toggle('lit', idx < filledSegs);
      seg.classList.toggle('partial', idx === partialSeg);
    });
  }

  const oruStr = state.orundum.toLocaleString();
  if (hdrCache.orundum !== oruStr) {
    hdrCache.orundum = oruStr;
    hdrEls.orundum.textContent = oruStr;
  }
  const goldStr = state.goldCerts.toLocaleString();
  if (hdrCache.gold !== goldStr) {
    hdrCache.gold = goldStr;
    hdrEls.gold.textContent = goldStr;
  }
  const openStr = state.stats.totalPulls.toLocaleString();
  if (hdrCache.opened !== openStr) {
    hdrCache.opened = openStr;
    hdrEls.opened.textContent = openStr;
  }

  const freeReady = countTotalFreeReady();
  if (hdrCache.freeReady !== freeReady) {
    hdrCache.freeReady = freeReady;
    const readyStr = freeReady > 0 ? String(freeReady) : '';
    if (hdrEls.shopBadge) {
      hdrEls.shopBadge.textContent = readyStr;
      hdrEls.shopBadge.classList.toggle('visible', freeReady > 0);
    }
    if (hdrEls.chestBtn && hdrEls.chestDot) {
      hdrEls.chestBtn.classList.toggle('ready', freeReady > 0);
      hdrEls.chestDot.textContent = readyStr;
      hdrEls.chestDot.classList.toggle('visible', freeReady > 0);
    }
  }

  if (hdrCache.muted !== state.muted && hdrEls.muteBtn) {
    hdrCache.muted = state.muted;
    hdrEls.muteBtn.innerHTML = uiIcon(state.muted ? 'soundOff' : 'soundOn', 'prts-ico');
  }

  if (activeTab === 'terminal' && terminalMounted) {
    const pack = getPackById(selectedPackId);
    if (pack.usesStamina) {
      const nextRegen = state.stamina >= STAMINA_MAX
        ? `标准通行盒已满 (${state.stamina}/${STAMINA_MAX}) · 按住撕带右拉直接开`
        : `恢复中 ${formatCountdown(remMs)} 后 +1 · 右滑纸条直接拆盒`;
      const nextPile = `×${state.stamina}`;
      if (hdrCache.regenText !== nextRegen) {
        hdrCache.regenText = nextRegen;
        const el = $('#homeRegenText');
        if (el) el.textContent = nextRegen;
      }
      if (hdrCache.pileText !== nextPile) {
        hdrCache.pileText = nextPile;
        const el = $('#homePileCount');
        if (el) el.textContent = nextPile;
      }
      const trayBadge = document.querySelector('.tray-pack[data-pack="standard"] .tray-stk');
      if (trayBadge && trayBadge.textContent !== String(state.stamina)) {
        trayBadge.textContent = String(state.stamina);
      }
    }
  }
}

// ============================================================
// Payment & Pull Execution
// ============================================================

function formatPackPrice(pack) {
  return pack.notForSale ? '无库存 · 不出售' : `${pack.costOrundum} 合成玉/盒`;
}

function formatPilePrice(pack) {
  return pack.notForSale ? '×0' : `${pack.costOrundum}玉`;
}

function checkPackAffordability(pack, count) {
  syncStamina(state);
  if (pack.usesStamina) {
    const useStam = Math.min(state.stamina, count);
    const needExtra = count - useStam;
    const orundumCost = needExtra * pack.costOrundum;
    return {
      ok: state.orundum >= orundumCost,
      useStam,
      useInv: 0,
      orundumCost,
      label: needExtra === 0
        ? `消耗 ${useStam} 盒`
        : (useStam > 0 ? `${useStam}盒+${orundumCost}玉` : `${orundumCost} 合成玉`),
    };
  }

  const invCount = state.packInventory[pack.id] || 0;
  const useInv = Math.min(invCount, count);
  const needBuy = count - useInv;
  if (pack.notForSale && needBuy > 0) {
    return { ok: false, useStam: 0, useInv: 0, orundumCost: 0, label: '库存不足' };
  }
  const orundumCost = needBuy * pack.costOrundum;
  return {
    ok: state.orundum >= orundumCost,
    useStam: 0,
    useInv,
    orundumCost,
    label: needBuy === 0
      ? `库存 ${useInv} 盒`
      : (useInv > 0 ? `库存${useInv}+${orundumCost}玉` : `${orundumCost.toLocaleString()} 合成玉`),
  };
}

// Pays for and rolls a pull. Returns { pack, cards, summary } or null when unaffordable.
// Does not touch the home box, so it is safe to call in the middle of a home-box tear.
function rollPull(packId, count) {
  const pack = getPackById(packId);
  const actualCount = pack.singleOnly ? 1 : count;
  const check = checkPackAffordability(pack, actualCount);
  if (!check.ok) {
    showToast(pack.notForSale
      ? `${pack.name}不出售，可通过等级奖励、蚀刻章、黄票兑换和限时货架获得。`
      : '资源不足！点击右上角补给箱领取免费补给即可继续畅抽。', 'warn');
    return null;
  }

  if (check.useStam > 0) {
    const wasFull = state.stamina >= STAMINA_MAX;
    state.stamina -= check.useStam;
    if (wasFull && state.stamina < STAMINA_MAX) state.staminaUpdatedAt = Date.now();
  }
  if (check.useInv > 0) {
    state.packInventory[pack.id] = Math.max(0, (state.packInventory[pack.id] || 0) - check.useInv);
  }
  if (check.orundumCost > 0) {
    state.orundum -= check.orundumCost;
  }

  const cards = [];
  for (let i = 0; i < actualCount; i++) {
    cards.push(sim.rollCard(state.level, pack.id));
  }
  const summary = recordPulls(state, cards);
  return { pack, cards, summary };
}

// Refreshes the UI for a rolled pull and opens the stage (startProgress > 0: tape already partly torn)
function openPullStage({ pack, cards, summary }, startProgress = 0) {
  renderHeader();
  if (activeTab === 'terminal' && terminalMounted) updateTerminalPack(false);
  else renderActiveTab();

  stage.open({
    pack,
    cards,
    summary,
    canNext1: checkPackAffordability(pack, 1).ok,
    canNext10: !pack.singleOnly && checkPackAffordability(pack, 10).ok,
    startProgress,
  });
}

function executePull(packId, count) {
  const pull = rollPull(packId, count);
  if (pull) openPullStage(pull);
}

// ============================================================
// Tab 1: Single-Phone-Screen Homepage (Zero-Rebuild Pack Switching!)
// ============================================================

function getHomePackMeta(pack) {
  const remMs = syncStamina(state);
  const check1 = checkPackAffordability(pack, 1);
  const check10 = checkPackAffordability(pack, 10);
  const invCount = pack.usesStamina ? state.stamina : (state.packInventory[pack.id] || 0);
  const regenLine = pack.usesStamina
    ? (state.stamina >= STAMINA_MAX
      ? `标准通行盒已满 (${state.stamina}/${STAMINA_MAX}) · 按住撕带右拉直接开`
      : `恢复中 ${formatCountdown(remMs)} 后 +1`)
    : `${pack.subtitle} · ${invCount > 0 ? `持有 ${invCount} 盒` : formatPackPrice(pack)}`;
  return { check1, check10, invCount, regenLine };
}

function renderTerminalButtonsHtml(pack, check1, check10) {
  if (pack.singleOnly) {
    return `
      <button class="hq-btn hq-gold ${check1.ok ? '' : 'disabled'}" id="btnPull1">
        <span class="btn-ico-row">${uiIcon('spark', 'inline-ico')} 开启高资密匣</span>
        <small>${check1.label}</small>
      </button>
    `;
  }
  return `
    <button class="hq-btn hq-primary ${check1.ok ? '' : 'disabled'}" id="btnPull1">
      <span>拆 1 盒</span>
      <small>${check1.label}</small>
    </button>
    <button class="hq-btn hq-gold ${check10.ok ? '' : 'disabled'}" id="btnPull10">
      <span class="btn-ico-row">${uiIcon('spark', 'inline-ico')} 十连开盒</span>
      <small>${check10.label}</small>
    </button>
  `;
}

function updateTerminalPack(scrollTray = true) {
  const pack = getPackById(selectedPackId);
  const { check1, check10, invCount, regenLine } = getHomePackMeta(pack);

  const stageEl = $('#homeStage');
  if (stageEl) {
    stageEl.style.setProperty('--box-aura', pack.accent);
    stageEl.style.setProperty('--box-aura2', pack.secondary);
  }

  const mount = $('#homeFoilCard');
  if (mount) {
    mount.innerHTML = renderBox3DHtml(pack, {
      idSuffix: 'home',
      countBadge: '1 枚入',
      isStage: false,
      tearable: true,
      cubeId: 'homeCube',
      lidId: 'homeLid',
      cavityId: 'homeCavity',
    });
  }

  const pileEl = $('#homePileCount');
  const pileText = invCount > 0 ? `×${invCount}` : formatPilePrice(pack);
  if (pileEl) pileEl.textContent = pileText;
  hdrCache.pileText = pileText;

  const regenEl = $('#homeRegenText');
  if (regenEl) regenEl.textContent = regenLine;
  hdrCache.regenText = regenLine;

  const btnsHost = $('#homeQuickBtns');
  if (btnsHost) {
    btnsHost.innerHTML = renderTerminalButtonsHtml(pack, check1, check10);
    $('#btnPull1')?.addEventListener('click', () => {
      sound.playClick();
      executePull(selectedPackId, 1);
    });
    $('#btnPull10')?.addEventListener('click', () => {
      sound.playClick();
      executePull(selectedPackId, 10);
    });
  }

  // Update tray active class & stock counters WITHOUT rebuilding the 14 SVGs!
  document.querySelectorAll('#packTray .tray-pack').forEach((btn) => {
    const pid = btn.dataset.pack;
    const isAct = pid === selectedPackId;
    btn.classList.toggle('active', isAct);
    const p = getPackById(pid);
    const stk = p.usesStamina ? state.stamina : (state.packInventory[pid] || 0);
    let badge = btn.querySelector('.tray-stk');
    if (stk > 0) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'tray-stk';
        btn.appendChild(badge);
      }
      if (badge.textContent !== String(stk)) badge.textContent = String(stk);
    } else if (badge) {
      badge.remove();
    }
    if (isAct && scrollTray) {
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  });
}

function renderTerminal() {
  $('#appFrame')?.classList.add('home-locked');

  // If terminal shell is already mounted, do a fast surgical update instead of rebuilding 14 SVGs!
  if (terminalMounted && $('#homeStage')) {
    updateTerminalPack(false);
    return;
  }

  const pack = getPackById(selectedPackId);
  const { check1, check10, invCount, regenLine } = getHomePackMeta(pack);

  $('#mainView').innerHTML = `
    <div class="home-stage" id="homeStage" style="--box-aura:${pack.accent};--box-aura2:${pack.secondary};">
      <!-- Dead-Center Floating 3D Arknights Pass Blind Box -->
      <div class="pack-center-zone">
        <button class="stage-arrow" id="packPrevBtn" aria-label="上一个认证盒">‹</button>

        <div class="floating-pack-column">
          <div class="pack-interactive-wrap" id="homePackWrap">
            <div class="box-ambient-aura"></div>

            <div class="home-foil-card home-box3d-mount" id="homeFoilCard">
              ${renderBox3DHtml(pack, {
                idSuffix: 'home',
                countBadge: '1 枚入',
                isStage: false,
                tearable: true,
                cubeId: 'homeCube',
                lidId: 'homeLid',
                cavityId: 'homeCavity',
              })}
            </div>

            <div class="pile-count-pill" id="homePileCount">${invCount > 0 ? `×${invCount}` : formatPilePrice(pack)}</div>
          </div>

          <div class="pack-desk-shadow"></div>
        </div>

        <button class="stage-arrow" id="packNextBtn" aria-label="下一个认证盒">›</button>
      </div>

      <!-- Compact Action Bar -->
      <div class="home-controls-block">
        <div class="home-regen-hint" id="homeRegenText">${regenLine}</div>
        <div class="home-quick-btns" id="homeQuickBtns">
          ${renderTerminalButtonsHtml(pack, check1, check10)}
        </div>
      </div>

      <!-- 3D Perspective Tilted Collector Box Shelf (Mounted ONCE — never rebuilt on pack switch!) -->
      <div class="tray-perspective">
        <div class="pack-tray" id="packTray">
          ${getTrayPacks().map((p) => {
            const stk = p.usesStamina ? state.stamina : (state.packInventory[p.id] || 0);
            return `
              <button class="tray-pack ${p.id === selectedPackId ? 'active' : ''}" data-pack="${p.id}" title="${p.name}">
                <div class="tray-foil">
                  ${getPackCoverSvg(p.theme, p, { idSuffix: 'tr_' + p.id, mini: true })}
                </div>
                ${stk > 0 ? `<span class="tray-stk">${stk}</span>` : ''}
              </button>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  `;

  terminalMounted = true;
  hdrCache.regenText = regenLine;
  hdrCache.pileText = invCount > 0 ? `×${invCount}` : formatPilePrice(pack);

  document.querySelector('#packTray .tray-pack.active')?.scrollIntoView({ behavior: 'instant', inline: 'center', block: 'nearest' });

  const switchPack = (delta) => {
    sound.playClick();
    const tray = getTrayPacks();
    const curIdx = Math.max(0, tray.findIndex((p) => p.id === selectedPackId));
    selectedPackId = tray[(curIdx + delta + tray.length) % tray.length].id;
    updateTerminalPack(true);
  };

  $('#packPrevBtn')?.addEventListener('click', () => switchPack(-1));
  $('#packNextBtn')?.addEventListener('click', () => switchPack(1));

  $('#packTray')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.tray-pack');
    if (!btn || btn.dataset.pack === selectedPackId) return;
    sound.playClick();
    selectedPackId = btn.dataset.pack;
    updateTerminalPack(true);
  });

  $('#btnPull1')?.addEventListener('click', () => {
    sound.playClick();
    executePull(selectedPackId, 1);
  });
  $('#btnPull10')?.addEventListener('click', () => {
    sound.playClick();
    executePull(selectedPackId, 10);
  });

  // Home box gestures:
  //   - drag right starting on the upper part (tape zone): starting the tear commits the pull (pay + roll),
  //     so the light leaking from the seam already has this pull's rarity colour, exactly like the stage.
  //     Releasing (or reaching the end) hands over to the stage, which finishes the tear from that progress.
  //   - horizontal swipe elsewhere: switch pack;  tap: open the stage untorn;  hover: tilt
  const wrap = $('#homePackWrap');
  let wrapRect = null;
  let orbitRaf = 0;
  let lastPointer = null;
  let drag = null;

  const homeScene = () => $('#homeFoilCard .box3d-scene');
  const seamEnds = () => {
    const l = $('#homeFoilCard [data-seam="l"]').getBoundingClientRect();
    const r = $('#homeFoilCard [data-seam="r"]').getBoundingClientRect();
    return { l: { x: l.left, y: l.top }, r: { x: r.left, y: r.top } };
  };

  const startTear = () => {
    const pull = rollPull(selectedPackId, 1);
    if (!pull) return false;
    const rarity = getHighestRarity(pull.cards);
    const pal = getLightPalette(rarity);
    const scene = homeScene();
    scene.style.setProperty('--cav-core', pal.core);
    scene.style.setProperty('--cav-mid', pal.mid);
    scene.style.setProperty('--cav-out', pal.outer);
    $('#homeFoilCard').classList.toggle('ur-cavity-rainbow', rarity === 'UR');

    const canvas = document.createElement('canvas');
    canvas.className = 'home-tear-canvas';
    $('#homeStage').prepend(canvas);
    Object.assign(drag, { tearing: true, pull, rarity, light: new VolumetricLightEngine(canvas), canvas });
    wrap.classList.add('tearing');
    return true;
  };

  const poseTear = (prog) => {
    drag.prog = prog;
    setBoxTearPose(homeScene(), prog);
    const { l, r } = seamEnds();
    drag.light.setVolumetricBeam({
      active: prog > 0.03,
      a: l,
      b: { x: l.x + (r.x - l.x) * prog, y: l.y + (r.y - l.y) * prog },
      power: Math.pow(prog, 0.85) * 1.1,
      rarity: drag.rarity,
    });
    sound.playZipperTick(prog, drag.rarity);
  };

  const handOffTear = () => {
    const { pull, prog, light, canvas } = drag;
    drag = null;
    light.stop();
    canvas.remove();
    wrap.classList.remove('tearing');
    openPullStage(pull, Math.max(0.05, prog)); // re-renders the home box back to sealed
  };

  if (wrap) {
    wrap.addEventListener('pointerdown', (e) => {
      wrapRect = wrap.getBoundingClientRect();
      const relY = (e.clientY - wrapRect.top) / wrapRect.height;
      const { l, r } = seamEnds();
      drag = { x: e.clientX, y: e.clientY, onTape: relY < 0.32, tearing: false, prog: 0, span: Math.max(60, r.x - l.x) };
      wrap.setPointerCapture?.(e.pointerId);
    });

    wrap.addEventListener('pointermove', (e) => {
      if (drag) {
        const dx = e.clientX - drag.x;
        if (drag.onTape && !drag.tearing && dx > 8 && Math.abs(dx) > Math.abs(e.clientY - drag.y)) {
          if (!startTear()) { drag = null; return; }
        }
        if (drag.tearing) {
          poseTear(Math.min(1, Math.max(0, dx / drag.span))); // follows the finger both ways
          if (drag.prog >= 0.96) handOffTear();
        }
        return;
      }
      lastPointer = { x: e.clientX, y: e.clientY };
      if (orbitRaf) return;
      orbitRaf = requestAnimationFrame(() => {
        orbitRaf = 0;
        const cube = $('#homeCube');
        if (!cube || !lastPointer) return;
        const r = wrapRect || (wrapRect = wrap.getBoundingClientRect());
        const px = (lastPointer.x - r.left) / r.width;
        const py = (lastPointer.y - r.top) / r.height;
        cube.style.transform = `rotateX(${(-14 + (0.5 - py) * 14).toFixed(1)}deg) rotateY(${(-26 + (px - 0.5) * 30).toFixed(1)}deg)`;
      });
    });

    const onRelease = (e) => {
      if (!drag) return;
      if (drag.tearing) { handOffTear(); return; } // already paid: the box opens wherever it was released
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
        switchPack(dx < 0 ? 1 : -1);
      } else if (Math.hypot(dx, dy) < 12) {
        sound.playClick();
        executePull(selectedPackId, 1);
      }
    };
    wrap.addEventListener('pointerup', onRelease);
    wrap.addEventListener('pointercancel', onRelease);
    wrap.addEventListener('pointerleave', () => {
      if (drag) return; // pointer capture keeps the drag alive outside the box
      wrapRect = null;
      lastPointer = null;
      const cube = $('#homeCube');
      if (cube) cube.style.transform = '';
    });
  }
}

// ============================================================
// Tab 2: Shop (Free Supplies + Level Rewards + 14 Pass Boxes)
// ============================================================

function claimMilestone(m) {
  if (state.level < m.lv || state.claimedMilestones[m.lv]) return false;
  state.claimedMilestones[m.lv] = Date.now();
  state.stamina += m.stam || 0;
  state.orundum += m.orundum || 0;
  if (m.packs) {
    for (const [pid, qty] of Object.entries(m.packs)) {
      state.packInventory[pid] = (state.packInventory[pid] || 0) + qty;
    }
  }
  return true;
}

function renderShop() {
  terminalMounted = false;
  $('#appFrame')?.classList.remove('home-locked');

  const now = Date.now();
  const supplyLeft = Math.max(0, SUPPLY_COOLDOWN_MS - (now - (state.lastSupplyAt || 0)));
  const sampleLeft = Math.max(0, SAMPLE_COOLDOWN_MS - (now - (state.lastFreeSampleAt || 0)));
  const grantLeft = Math.max(0, GRANT_COOLDOWN_MS - (now - (state.lastOrundumGrantAt || 0)));
  const freeTenAvail = Math.max(0, Math.floor(state.level / 3) - (state.freeTenClaimed || 0));
  const claimableMilestones = LEVEL_MILESTONES.filter((m) => state.level >= m.lv && !state.claimedMilestones[m.lv]);

  const freeOffers = [
    ...(!state.starterClaimed ? [{
      id: 'free_starter',
      icon: 'gift',
      badge: '限领一次 · 必领',
      title: '新手启航豪华大礼包',
      sub: '免费送：+1 高级资深·鎏金密匣(SSR+) · +2 资深钴蓝密匣 · +1 泰拉星辉盒 · +1 NPC盒 · +1,000 玉',
      priceText: '免费领',
      disabled: false,
      accent: '#f59e0b',
      action: () => {
        state.starterClaimed = true;
        state.packInventory.gold = (state.packInventory.gold || 0) + 1;
        state.packInventory.senior = (state.packInventory.senior || 0) + 2;
        state.packInventory.legend = (state.packInventory.legend || 0) + 1;
        state.packInventory.npc = (state.packInventory.npc || 0) + 1;
        state.orundum += 1000;
        saveState(state);
        sound.playRewardClaim();
        showToast('新手启航大礼包已到账！高级资深·鎏金密匣已入库！', 'success');
      },
    }] : []),
    {
      id: 'free_supply',
      icon: 'energy',
      badge: formatCycleBadge(SUPPLY_COOLDOWN_MS),
      title: 'PRTS 应急理智补给液',
      sub: '免费立刻 +8 标准通行盒 + 300 合成玉',
      priceText: supplyLeft > 0 ? formatCountdown(supplyLeft) : '免费领',
      disabled: supplyLeft > 0,
      accent: '#0284c7',
      action: () => {
        state.lastSupplyAt = Date.now();
        state.stamina += 8;
        state.orundum += 300;
        saveState(state);
        sound.playRewardClaim();
        showToast('补给到账：+8 标准通行盒、+300 合成玉！', 'success');
      },
    },
    {
      id: 'free_sample',
      icon: 'randomBox',
      badge: formatCycleBadge(SAMPLE_COOLDOWN_MS),
      title: '免费主题盲盒 ×2',
      sub: '免费随机发放 2 盒地区 / 族裔 / 感染档案 / 资深等主题盲盒',
      priceText: sampleLeft > 0 ? formatCountdown(sampleLeft) : '免费领',
      disabled: sampleLeft > 0,
      accent: '#7c3aed',
      action: () => {
        state.lastFreeSampleAt = Date.now();
        const pool = THEMED_PACK_IDS;
        const p1 = pool[Math.floor(Math.random() * pool.length)];
        const p2 = pool[Math.floor(Math.random() * pool.length)];
        state.packInventory[p1] = (state.packInventory[p1] || 0) + 1;
        state.packInventory[p2] = (state.packInventory[p2] || 0) + 1;
        saveState(state);
        sound.playRewardClaim();
        showToast(`获得：${getPackById(p1).name} + ${getPackById(p2).name}！`, 'success');
      },
    },
    {
      id: 'free_orundum',
      icon: 'crystal',
      badge: formatCycleBadge(GRANT_COOLDOWN_MS),
      title: '可露希尔免单津贴',
      sub: '免费领 +750 合成玉 + 2 高级凭证',
      priceText: grantLeft > 0 ? formatCountdown(grantLeft) : '免费领',
      disabled: grantLeft > 0,
      accent: '#059669',
      action: () => {
        state.lastOrundumGrantAt = Date.now();
        state.orundum += 750;
        state.goldCerts += 2;
        saveState(state);
        sound.playRewardClaim();
        showToast('津贴到账：+750 合成玉、+2 黄票！', 'success');
      },
    },
    {
      id: 'free_ten_ticket',
      icon: 'ticket',
      badge: '每升 3 级送 1 次',
      title: '晋升免费十连补给券',
      sub: `可领 ${freeTenAvail} 次（每次 +10 标准通行盒，下次解锁 LV.${(Math.floor(state.level / 3) + 1) * 3}）`,
      priceText: freeTenAvail > 0 ? `免费领 (${freeTenAvail})` : `LV.${(Math.floor(state.level / 3) + 1) * 3}`,
      disabled: freeTenAvail <= 0,
      accent: '#b45309',
      action: () => {
        state.freeTenClaimed = (state.freeTenClaimed || 0) + 1;
        state.stamina += 10;
        saveState(state);
        sound.playRewardClaim();
        showToast('已领 +10 标准通行盒！', 'success');
      },
    },
  ];

  const paidPacks = PACKS.filter((p) => !p.usesStamina);

  const shelf = getShelf(state, now);

  $('#mainView').innerHTML = `
    <div class="subpage-stack">
      <section class="paper-card">
        <div class="pc-head">
          <div>
            <div class="pc-kicker">ROTATING SHELF</div>
            <h2 class="pc-title">限时货架 · 免费领取</h2>
          </div>
          <span class="pc-sub">刷新 <strong id="shelfCountdown">${formatCountdown(msUntilShelfReset(now))}</strong></span>
        </div>
        <div class="shelf-grid">
          ${shelf.map((slot) => `
            <div class="shelf-slot ${slot.pack.rare ? 'is-rare' : ''} ${slot.packId === 'gold' ? 'is-gold' : ''} ${slot.claimed ? 'claimed' : ''}">
              <div class="shelf-thumb">${getPackCoverSvg(slot.pack.theme, slot.pack, { idSuffix: 'sh_' + slot.idx, mini: true })}</div>
              <div class="shelf-name">${slot.pack.name}</div>
              <button class="sr-btn sm ${slot.claimed ? 'disabled' : 'hot'}" data-shelf-idx="${slot.idx}" ${slot.claimed ? 'disabled' : ''}>
                ${slot.claimed ? '已领取' : `领取 ×${slot.qty}`}
              </button>
            </div>
          `).join('')}
        </div>
      </section>

      <section class="paper-card">
        <div class="pc-head">
          <div>
            <div class="pc-kicker">FREE SUPPLIES</div>
            <h2 class="pc-title">免费补给与循环礼盒</h2>
          </div>
          <span class="pc-sub">随时续杯畅抽</span>
        </div>
        <div class="shop-list">
          ${freeOffers.map((it) => `
            <div class="shop-row ${!it.disabled ? 'ready' : ''}" style="--row-acc:${it.accent}">
              <div class="shop-row-info">
                <span class="free-badge">${it.badge}</span>
                <div class="sr-title sr-title-row">
                  <span class="sr-ico" style="color:${it.accent}">${uiIcon(it.icon, 'prts-ico')}</span>
                  <span>${it.title}</span>
                </div>
                <div class="sr-sub">${it.sub}</div>
              </div>
              <button class="sr-btn ${it.disabled ? 'disabled' : 'hot'}" data-free-id="${it.id}" ${it.disabled ? 'disabled' : ''}>${it.priceText}</button>
            </div>
          `).join('')}
        </div>
      </section>

      <section class="paper-card">
        <div class="pc-head">
          <div>
            <div class="pc-kicker">LEVEL MILESTONES</div>
            <h2 class="pc-title">等级晋升大礼（每级自动 +5 盒）</h2>
          </div>
          ${claimableMilestones.length > 0 ? `<button class="btn-dark-sm" id="btnClaimAllMilestones">全领 (${claimableMilestones.length})</button>` : `<span class="pc-sub">LV.${state.level}</span>`}
        </div>
        <div class="ms-scroll">
          ${LEVEL_MILESTONES.map((m) => {
            const claimed = !!state.claimedMilestones[m.lv];
            const ready = state.level >= m.lv && !claimed;
            return `
              <div class="ms-card ${claimed ? 'claimed' : ready ? 'ready' : ''}">
                <div class="ms-lv">LV.${m.lv}</div>
                <div class="ms-name">${m.label}</div>
                <div class="ms-desc">${m.desc}</div>
                <button class="ms-btn ${ready ? 'hot' : ''}" data-ms-lv="${m.lv}" ${!ready ? 'disabled' : ''}>
                  ${claimed ? `<span class="btn-ico-row">${uiIcon('check', 'inline-ico')} 已领取</span>` : ready ? '立即领取' : `差 ${m.lv - state.level} 级`}
                </button>
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <section class="paper-card">
        <div class="pc-head">
          <div>
            <div class="pc-kicker">BOOSTER STORE</div>
            <h2 class="pc-title">可露希尔卡盒采购（支持 5 连 9 折）</h2>
          </div>
        </div>
        <div class="quick-ex-row">
          <button class="sr-btn btn-ico-row ${state.goldCerts < 12 ? 'disabled' : 'hot'}" id="btnBuyGoldCert" ${state.goldCerts < 12 ? 'disabled' : ''}>
            ${uiIcon('goldCert', 'inline-ico')} 12 黄票 → 高资鎏金密匣 ×1
          </button>
          <button class="sr-btn btn-ico-row ${state.orundum < 500 ? 'disabled' : ''}" id="btnBuyStam5" ${state.orundum < 500 ? 'disabled' : ''}>
            ${uiIcon('orundum', 'inline-ico')} 500 玉 → 标准通行盒 ×5
          </button>
        </div>
        <div class="store-list">
          ${paidPacks.map((p) => {
            const inv = state.packInventory[p.id] || 0;
            const cost5 = Math.floor(p.costOrundum * 5 * 0.9);
            const rare = getRarePackOf(p.id);
            const rareInv = rare ? state.packInventory[rare.id] || 0 : 0;
            return `
              <div class="store-item">
                <div class="store-thumb">${getPackCoverSvg(p.theme, p, { idSuffix: 'st_' + p.id, mini: true })}</div>
                <div class="store-info">
                  <div class="store-head">
                    <strong>${p.name}</strong>
                    <span class="store-inv">持有 ${inv}${rareInv ? ` · 稀有 ${rareInv}` : ''}</span>
                  </div>
                  <div class="sr-sub">${p.subtitle}</div>
                  <div class="store-btns">
                    ${p.notForSale ? '<span class="sr-sub">不出售 · 见黄票兑换与限时货架</span>' : ''}
                    ${p.notForSale ? '' : `<button class="sr-btn sm ${state.orundum < p.costOrundum ? 'disabled' : ''}" data-buy-pack="${p.id}" data-qty="1" data-cost="${p.costOrundum}" ${state.orundum < p.costOrundum ? 'disabled' : ''}>×1 (${p.costOrundum}玉)</button>`}
                    ${!p.singleOnly ? `<button class="sr-btn sm ${state.orundum < cost5 ? 'disabled' : ''}" data-buy-pack="${p.id}" data-qty="5" data-cost="${cost5}" ${state.orundum < cost5 ? 'disabled' : ''}>×5 九折 (${cost5}玉)</button>` : ''}
                    ${rare ? `<button class="sr-btn sm rare-buy ${state.orundum < rare.costOrundum ? 'disabled' : ''}" data-buy-pack="${rare.id}" data-qty="1" data-cost="${rare.costOrundum}" ${state.orundum < rare.costOrundum ? 'disabled' : ''}>稀有版 ×1 (${rare.costOrundum}玉)</button>` : ''}
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    </div>
  `;

  freeOffers.forEach((it) => {
    document.querySelector(`[data-free-id="${it.id}"]`)?.addEventListener('click', () => {
      it.action();
      renderHeader();
      renderShop();
    });
  });

  document.querySelectorAll('[data-ms-lv]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = LEVEL_MILESTONES.find((x) => x.lv === Number(btn.dataset.msLv));
      if (m && claimMilestone(m)) {
        saveState(state);
        sound.playRewardClaim();
        showToast(`已领取 ${m.label}！`, 'success');
        renderHeader();
        renderShop();
      }
    });
  });

  $('#btnClaimAllMilestones')?.addEventListener('click', () => {
    let n = 0;
    for (const m of claimableMilestones) if (claimMilestone(m)) n++;
    if (n > 0) {
      saveState(state);
      sound.playLevelUp();
      showToast(`已一键领取 ${n} 份晋升大礼！`, 'success');
      renderHeader();
      renderShop();
    }
  });

  $('#btnBuyGoldCert')?.addEventListener('click', () => {
    if (state.goldCerts < 12) return;
    state.goldCerts -= 12;
    state.packInventory.gold = (state.packInventory.gold || 0) + 1;
    saveState(state);
    sound.playRewardClaim();
    showToast('高级资深·鎏金密匣 ×1 已入库！', 'success');
    renderHeader();
    renderShop();
  });

  $('#btnBuyStam5')?.addEventListener('click', () => {
    if (state.orundum < 500) return;
    state.orundum -= 500;
    state.stamina += 5;
    saveState(state);
    sound.playClick();
    showToast('+5 标准通行盒已到账！', 'success');
    renderHeader();
    renderShop();
  });

  document.querySelectorAll('[data-shelf-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slot = claimShelfSlot(state, Number(btn.dataset.shelfIdx), Date.now());
      if (!slot) return;
      saveState(state);
      sound.playRewardClaim();
      showToast(`${slot.pack.name} ×${slot.qty} 已入库！`, 'success');
      renderHeader();
      renderShop();
    });
  });

  document.querySelectorAll('[data-buy-pack]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pid = btn.dataset.buyPack;
      const qty = Number(btn.dataset.qty);
      const cost = Number(btn.dataset.cost);
      if (state.orundum < cost) return;
      state.orundum -= cost;
      state.packInventory[pid] = (state.packInventory[pid] || 0) + qty;
      saveState(state);
      sound.playClick();
      showToast(`${getPackById(pid).name} ×${qty} 已入库！`, 'success');
      renderHeader();
      renderShop();
    });
  });
}

// ============================================================
// Tab 3: Archive (Debounced Search + Paginated Chunked Portraits!)
// ============================================================

function getFilteredArchive() {
  const citList = Object.values(state.collection)
    .filter((c) => c.kind === 'citizen')
    .sort((a, b) => b.score - a.score);
  const anomalyOwned = Object.values(state.collection).filter((c) => c.kind === 'anomaly');

  let sourceList = [];
  if (archiveFilter.kind === 'operator') {
    sourceList = sim.operators.map((op) => ({ card: sim.canonicalByKey.get(op.k).card, owned: state.collection[op.k] }));
  } else if (archiveFilter.kind === 'npc') {
    sourceList = sim.npcs.map((npc) => ({ card: sim.canonicalByKey.get(npc.k).card, owned: state.collection[npc.k] }));
  } else if (archiveFilter.kind === 'enemy') {
    sourceList = sim.enemies.map((en) => ({ card: sim.canonicalByKey.get(en.k).card, owned: state.collection[en.k] }));
  } else {
    sourceList = citList.map((c) => ({ card: sim.generatePersonById(c.id, c.age), owned: c }));
  }

  if (archiveFilter.kind === 'operator' && anomalyOwned.length) {
    anomalyOwned.forEach((a) => sourceList.unshift({ card: sim.generatePersonById(a.id, a.age), owned: a }));
  }

  const q = archiveFilter.query.trim().toLowerCase();
  const filtered = sourceList.filter(({ card, owned }) => {
    if (archiveFilter.ownedOnly && !owned) return false;
    if (archiveFilter.rarity !== 'ALL' && card.rarity !== archiveFilter.rarity) return false;
    if (archiveFilter.region !== 'ALL' && card.region !== archiveFilter.region) return false;
    if (q) {
      const hay = `${card.name} ${card.en} ${card.region} ${card.faction} ${card.race}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => (!!a.owned !== !!b.owned ? (a.owned ? -1 : 1) : b.card.score - a.card.score));
  return filtered;
}

function renderArchiveGrid() {
  const grid = $('#archiveGrid');
  const moreWrap = $('#archiveMoreWrap');
  if (!grid) return;

  const filtered = getFilteredArchive();
  const visible = filtered.slice(0, archiveLimit);
  const myToken = ++archivePortraitToken;

  grid.innerHTML = visible.map(({ card, owned }, idx) => `
    <div class="arch-card rarity-${card.rarity} ${owned ? 'owned' : 'locked'}" data-card-id="${card.id}" data-card-age="${owned ? owned.age : card.age}">
      <div class="arch-card-top">
        <span class="rarity-pill sm rarity-${card.rarity}">${card.rarity}</span>
        <span class="arch-region">${card.region}</span>
      </div>
      <div class="arch-pixel-frame">
        ${owned
          ? `<img class="pixel-portrait" data-arch-idx="${idx}" alt="${card.name}" />`
          : `<div class="arch-pixel-locked"><span>?</span></div>`}
      </div>
      <div class="arch-name">${owned ? card.name : (card.name.slice(0, 1) + '■■')}</div>
      <div class="arch-foot">
        <span>${owned ? `${card.score.toFixed(1)} 分` : '未收录'}</span>
        ${owned ? `<span class="arch-dup">×${owned.count}</span>` : ''}
      </div>
    </div>
  `).join('');

  if (moreWrap) {
    const remaining = filtered.length - visible.length;
    moreWrap.innerHTML = remaining > 0
      ? `<button class="sr-btn" id="btnArchMore">加载更多（剩余 ${remaining} 份）</button>`
      : '';
    $('#btnArchMore')?.addEventListener('click', () => {
      sound.playClick();
      archiveLimit += 48;
      renderArchiveGrid();
    });
  }

  // Decode pixel-art portraits in non-blocking batches of 8 per frame so scrolling/tab switch stays 60fps!
  const pending = [];
  visible.forEach(({ card, owned }, idx) => {
    if (owned) pending.push({ idx, card });
  });

  let cursor = 0;
  const hydrateChunk = () => {
    if (myToken !== archivePortraitToken) return;
    const end = Math.min(cursor + 8, pending.length);
    for (; cursor < end; cursor++) {
      const item = pending[cursor];
      const img = grid.querySelector(`img[data-arch-idx="${item.idx}"]`);
      if (img) img.src = getCardPixelPortrait(item.card);
    }
    if (cursor < pending.length) requestAnimationFrame(hydrateChunk);
  };
  if (pending.length) requestAnimationFrame(hydrateChunk);
}

function renderArchive() {
  terminalMounted = false;
  $('#appFrame')?.classList.remove('home-locked');
  archiveLimit = 36;

  const opOwned = countCollectionByKind(state, 'operator');
  const npcOwned = countCollectionByKind(state, 'npc');
  const enemyOwned = countCollectionByKind(state, 'enemy');
  const citCount = countCollectionByKind(state, 'citizen');
  const regions = ['ALL', '炎国', '龙门', '卡兹戴尔', '维多利亚', '卡西米尔', '乌萨斯', '哥伦比亚', '阿戈尔', '伊比利亚', '叙拉古', '拉特兰', '莱塔尼亚', '谢拉格', '罗德岛'];

  $('#mainView').innerHTML = `
    <section class="paper-card">
      <div class="pc-head">
        <div>
          <div class="pc-kicker">COLLECTION ARCHIVE</div>
          <h2 class="pc-title">泰拉人物图鉴（PRTS 全同步）</h2>
        </div>
      </div>

      <div class="seg-tabs" id="archKindTabs">
        <button class="seg-tab ${archiveFilter.kind === 'operator' ? 'active' : ''}" data-kind="operator">干员 ${opOwned}/${sim.operators.length}</button>
        <button class="seg-tab ${archiveFilter.kind === 'npc' ? 'active' : ''}" data-kind="npc">NPC ${npcOwned}/${sim.npcs.length}</button>
        <button class="seg-tab ${archiveFilter.kind === 'enemy' ? 'active' : ''}" data-kind="enemy">敌方 ${enemyOwned}/${sim.enemies.length}</button>
        <button class="seg-tab ${archiveFilter.kind === 'citizen' ? 'active' : ''}" data-kind="citizen">住民 ${citCount}</button>
      </div>

      <div class="arch-toolbar">
        <input type="text" id="archSearch" class="paper-input" placeholder="搜索代号 / 势力 / 种族..." value="${archiveFilter.query}" />
        <div class="arch-select-row">
          <select id="archRarity" class="paper-select">
            <option value="ALL">全部稀有度</option>
            ${['UR', 'SSR', 'SR', 'R', 'N'].map((r) => `<option value="${r}" ${archiveFilter.rarity === r ? 'selected' : ''}>${r}</option>`).join('')}
          </select>
          <select id="archRegion" class="paper-select">
            ${regions.map((reg) => `<option value="${reg}" ${archiveFilter.region === reg ? 'selected' : ''}>${reg === 'ALL' ? '全部地区' : reg}</option>`).join('')}
          </select>
          <label class="paper-check"><input type="checkbox" id="archOwnedOnly" ${archiveFilter.ownedOnly ? 'checked' : ''}/> 已拥有</label>
        </div>
      </div>

      <div class="archive-grid" id="archiveGrid"></div>
      <div class="arch-more-wrap" id="archiveMoreWrap"></div>
    </section>
  `;

  renderArchiveGrid();

  $('#archKindTabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-kind]');
    if (!btn || btn.dataset.kind === archiveFilter.kind) return;
    sound.playClick();
    archiveFilter.kind = btn.dataset.kind;
    archiveLimit = 36;
    document.querySelectorAll('#archKindTabs .seg-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.kind === archiveFilter.kind);
    });
    renderArchiveGrid();
  });

  $('#archSearch')?.addEventListener('input', (e) => {
    archiveFilter.query = e.target.value;
    archiveLimit = 36;
    clearTimeout(archiveSearchTimer);
    archiveSearchTimer = setTimeout(renderArchiveGrid, 140);
  });
  $('#archRarity')?.addEventListener('change', (e) => { archiveFilter.rarity = e.target.value; archiveLimit = 36; renderArchiveGrid(); });
  $('#archRegion')?.addEventListener('change', (e) => { archiveFilter.region = e.target.value; archiveLimit = 36; renderArchiveGrid(); });
  $('#archOwnedOnly')?.addEventListener('change', (e) => { archiveFilter.ownedOnly = e.target.checked; archiveLimit = 36; renderArchiveGrid(); });

  $('#archiveGrid')?.addEventListener('click', (e) => {
    const cardEl = e.target.closest('.arch-card.owned');
    if (!cardEl) return;
    sound.playClick();
    openCardDetailModal(sim.generatePersonById(Number(cardEl.dataset.cardId), Number(cardEl.dataset.cardAge)));
  });
}

// ============================================================
// Tab 4: 36 Hexagonal Etched Medals Wall (Surgical Inspector Update!)
// ============================================================

function buildMedalInspectorHtml(m) {
  const [curP, tgtP] = m.progress(state);
  const pctP = Math.min(100, Math.round((curP / Math.max(1, tgtP)) * 100));
  const unlocked = !!state.medals[m.id];
  return `
    <div class="mi-hex">
      <div class="hex-outer tier-${m.tier} ${unlocked ? 'unlocked' : 'locked'}">
        <div class="hex-inner"><span class="hex-glyph">${medalIcon(m.icon, 'medal-svg lg')}</span></div>
      </div>
    </div>
    <div class="mi-info">
      <div class="mi-top">
        <span class="mi-tier tier-${m.tier}">${m.tier.toUpperCase()}</span>
        <span class="mi-st">${unlocked ? `<span class="btn-ico-row">${uiIcon('check', 'inline-ico')} 已镀层</span>` : `${Math.min(curP, tgtP)}/${tgtP}`}</span>
      </div>
      <div class="mi-name">${m.name}</div>
      <div class="mi-desc">${m.desc}</div>
      <div class="mi-bar"><i style="width:${pctP}%"></i></div>
      <div class="mi-rw">奖励：+${m.rewardOrundum} 合成玉${m.rewardPack ? ` · +${m.rewardPack.qty} ${getPackById(m.rewardPack.id).name}` : ''}</div>
    </div>
  `;
}

function selectMedalSlot(medalId) {
  if (medalId === selectedMedalId) return;
  const prevBtn = document.querySelector(`.hex-slot[data-medal-id="${selectedMedalId}"]`);
  const nextBtn = document.querySelector(`.hex-slot[data-medal-id="${medalId}"]`);
  prevBtn?.classList.remove('selected');
  nextBtn?.classList.add('selected');
  selectedMedalId = medalId;
  const m = MEDALS.find((x) => x.id === medalId);
  const inspector = $('#medalInspector');
  if (m && inspector) {
    inspector.classList.toggle('unlocked', !!state.medals[m.id]);
    inspector.innerHTML = buildMedalInspectorHtml(m);
  }
}

function renderMedals() {
  terminalMounted = false;
  $('#appFrame')?.classList.remove('home-locked');

  const unlockedCount = Object.keys(state.medals).length;
  const cats = [
    { id: 'all', label: `全部 ${MEDALS.length}` },
    { id: 'pulls', label: '寻访' },
    { id: 'rarity', label: '稀有度' },
    { id: 'collection', label: '图鉴' },
    { id: 'region', label: '地区' },
    { id: 'level', label: '等级' },
  ];

  const list = medalCategory === 'all' ? MEDALS : MEDALS.filter((m) => m.cat === medalCategory);
  const activeMedal = list.find((m) => m.id === selectedMedalId) || list[0] || MEDALS[0];
  selectedMedalId = activeMedal.id;

  $('#mainView').innerHTML = `
    <section class="paper-card">
      <div class="pc-head">
        <div>
          <div class="pc-kicker">PATH TO GLORY · 36 HEX MEDALS</div>
          <h2 class="pc-title">光荣之路 · 六边形蚀刻章墙</h2>
        </div>
        <span class="medal-count-pill">已镀层 ${unlockedCount}/${MEDALS.length}</span>
      </div>

      <div class="seg-tabs wrap-tabs" id="medalCatTabs">
        ${cats.map((c) => `<button class="seg-tab ${medalCategory === c.id ? 'active' : ''}" data-mcat="${c.id}">${c.label}</button>`).join('')}
      </div>

      <div class="medal-inspector ${state.medals[activeMedal.id] ? 'unlocked' : ''}" id="medalInspector">
        ${buildMedalInspectorHtml(activeMedal)}
      </div>

      <div class="hex-wall" id="hexWall">
        ${list.map((m) => {
          const unlocked = !!state.medals[m.id];
          const [c, t] = m.progress(state);
          const pct = Math.min(100, Math.round((c / Math.max(1, t)) * 100));
          return `
            <button class="hex-slot ${m.id === selectedMedalId ? 'selected' : ''}" data-medal-id="${m.id}">
              <div class="hex-outer tier-${m.tier} ${unlocked ? 'unlocked' : 'locked'}">
                <div class="hex-inner">
                  <span class="hex-glyph">${medalIcon(m.icon, 'medal-svg')}</span>
                  <span class="hex-name">${m.name}</span>
                  <span class="hex-prog">${unlocked ? 'DONE' : `${pct}%`}</span>
                </div>
              </div>
            </button>
          `;
        }).join('')}
      </div>
    </section>
  `;

  $('#medalCatTabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-mcat]');
    if (!btn || btn.dataset.mcat === medalCategory) return;
    sound.playClick();
    medalCategory = btn.dataset.mcat;
    renderMedals();
  });

  // Delegated hover & click — updates ONLY the inspector + 2 class toggles (0 wall rebuilds!)
  const wall = $('#hexWall');
  wall?.addEventListener('click', (e) => {
    const slot = e.target.closest('.hex-slot');
    if (!slot) return;
    sound.playClick();
    selectMedalSlot(slot.dataset.medalId);
  });
  wall?.addEventListener('pointerover', (e) => {
    const slot = e.target.closest('.hex-slot');
    if (slot) selectMedalSlot(slot.dataset.medalId);
  });
}

function renderActiveTab() {
  document.querySelectorAll('.dock-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === activeTab);
  });
  if (activeTab === 'terminal') renderTerminal();
  else if (activeTab === 'shop') renderShop();
  else if (activeTab === 'archive') renderArchive();
  else if (activeTab === 'medals') renderMedals();
}

// ============================================================
// Card Detail Modal (Hover / Long-Press 6-Stat Popovers)
// ============================================================

function openCardDetailModal(card) {
  const mb = card.mathBreakdown;
  const meanLn = mb.items.reduce((s, it) => s + it.lnRank, 0) / mb.items.length;
  const isAnomaly = card.rarity === 'EX';
  const statItems = mb.items.slice(0, 6);
  const extraItems = mb.items.slice(6);

  openModal(`
    <div class="tcard-modal rarity-${card.rarity}">
      <div class="tcard-top">
        <span class="rarity-pill rarity-${card.rarity}">${isAnomaly ? 'EX // LV.8' : card.rarity}</span>
        <span class="tcard-kind">${card.kind === 'operator' ? '实装干员' : card.kind === 'npc' ? '剧情 NPC' : card.kind === 'enemy' ? '敌方单位' : card.kind === 'anomaly' ? '最高机密' : '泰拉住民'}</span>
        <button class="tcard-score-pill" id="detailScoreTrigger" title="悬浮或点击查看几何平均公式">
          <span>评分</span>
          <strong>${isAnomaly ? '■■■' : card.score.toFixed(1)}</strong>
          ${uiIcon('info', 'inline-ico')}
        </button>
      </div>

      <div class="detail-pixel-frame">
        <img class="pixel-portrait" src="${getCardPixelPortrait(card)}" alt="${card.name}" />
        <span class="pixel-loc-tag">${card.region} · ${card.race}</span>
      </div>

      <div class="tcard-title-row">
        <div>
          <h2 class="tcard-name">${card.name}</h2>
          <div class="tcard-sub">${card.faction} · ${card.profession} · ${card.infected}</div>
        </div>
        <div class="tcard-id-col">
          <span>#${String(card.id).padStart(10, '0')}</span>
          <span>${card.birth.year ? `泰拉历 ${card.birth.year}.${card.birth.month}` : '■■■'}</span>
        </div>
      </div>

      <p class="tcard-bio">${card.bio}</p>

      <div class="tcard-stats-section">
        <div class="tcard-stats-head">
          <span>六维综合体测</span>
          <small>悬浮 / 长按查看排名 rᵢ 与 ln(rᵢ)</small>
        </div>

        <div class="tcard-stats-body">
          <div class="tcard-radar-wrap">${buildRadarSvg(card.exams)}</div>
          <div class="tcard-stat-pills">
            ${statItems.map((it, idx) => `
              <button class="stat-hover-chip grade-${it.grade === '■■' ? 'redacted' : it.grade}" data-stat-idx="${idx}">
                <span class="shc-lbl">${it.label.slice(0, 4)}</span>
                <strong class="shc-val">${it.grade}</strong>
              </button>
            `).join('')}
          </div>
        </div>

        ${extraItems.length ? `
          <div class="tcard-talent-row">
            ${extraItems.map((it, idx) => `
              <button class="talent-hover-chip btn-ico-row" data-stat-idx="${6 + idx}">
                ${uiIcon('spark', 'inline-ico')} ${it.label} <b>${it.grade}</b>
              </button>
            `).join('')}
          </div>
        ` : ''}
      </div>

      <div class="tcard-share-row">
        <code>${card.shareCode}</code>
        <button class="btn-dark-sm" id="copyShareCodeBtn">复制分享码</button>
      </div>
    </div>
  `);

  const scoreBtn = $('#detailScoreTrigger');
  if (scoreBtn) {
    bindHoverOrLongPress(scoreBtn, () => `
      <div class="sp-title">几何平均综合评分公式</div>
      <div class="sp-row"><span>综合排名 r̄</span><strong>${isAnomaly ? '#0' : '#' + Math.round(mb.combinedRank).toLocaleString()}</strong></div>
      <div class="sp-row"><span>均值 mean(ln rᵢ)</span><strong>${isAnomaly ? '0.000' : meanLn.toFixed(3)}</strong></div>
      <div class="sp-formula">${mb.combinedRank <= R_REF_RANK
        ? `100 + 10·log₁₀(10,000,000 / r̄) = ${card.score.toFixed(2)}`
        : `R(100) 以下校准表映射 = ${card.score.toFixed(2)}`}</div>
      <div class="sp-foot">门槛：R=100 · SR=120 · SSR=140 · UR=160</div>
    `);
  }

  document.querySelectorAll('[data-stat-idx]').forEach((el) => {
    const it = mb.items[Number(el.dataset.statIdx)];
    if (!it) return;
    const pct = ((it.rank / POPULATION_SIZE) * 100);
    const pctStr = pct < 0.001 ? `前 ${pct.toFixed(5)}%` : pct < 1 ? `前 ${pct.toFixed(3)}%` : `前 ${pct.toFixed(1)}%`;
    bindHoverOrLongPress(el, () => `
      <div class="sp-title">${it.label} · <strong>${it.grade}</strong></div>
      <div class="sp-row"><span>十亿模拟排名 rᵢ</span><strong>${isAnomaly ? '■■' : '#' + Math.round(it.rank).toLocaleString()}</strong></div>
      <div class="sp-row"><span>泰拉百分位</span><strong>${isAnomaly ? 'TOP 0%' : pctStr}</strong></div>
      <div class="sp-row"><span>对数项 ln(rᵢ)</span><strong>${isAnomaly ? '0.000' : it.lnRank.toFixed(3)}</strong></div>
    `);
  });

  $('#copyShareCodeBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(card.shareCode).then(() => {
      showToast(`已复制：${card.shareCode}`, 'success');
    }).catch(() => showToast(card.shareCode, 'info'));
  });
}

// ============================================================
// Method & Share Code Modals
// ============================================================

function openMethodModal() {
  let previewLv = state.level;
  const lv1Rates = getDropRateTable(1, 'standard');
  const lv100Rates = getDropRateTable(100, 'standard');

  const renderRows = (lv) => {
    const stdRates = getDropRateTable(lv, 'standard');
    return stdRates.map((r, i) => `
      <tr>
        <td><span class="rarity-pill sm rarity-${r.rarity}">${r.rarity}</span></td>
        <td class="mono">${lv1Rates[i].pct.toFixed(4)}%</td>
        <td class="mono">${lv100Rates[i].pct.toFixed(4)}%</td>
        <td class="mono"><strong>${r.pct.toFixed(4)}%</strong></td>
      </tr>
    `).join('');
  };

  openModal(`
    <div class="method-modal">
      <div class="pc-kicker">DROP RATES & SIMULATION MATH</div>
      <h2 class="pc-title" style="font-size:18px;margin-bottom:8px;">掉率曲线与几何平均算法</h2>
      <p class="method-lead">确定性 10 亿泰拉人口 ID + 几何平均综合排名 <code>r̄ = exp(mean(ln rᵢ))</code>。R(100) 以上每稀缺 10 倍 +10 分：<strong>R=100 · SR=120 · SSR=140 · UR=160</strong>。</p>

      <div class="lv-slider-row">
        <label>预览等级：<strong id="methodLvLabel">LV.${previewLv}</strong></label>
        <input type="range" id="methodLvSlider" min="1" max="150" value="${previewLv}" />
      </div>

      <table class="math-table">
        <thead><tr><th>稀有度</th><th>Lv 1</th><th>Lv 100</th><th id="methodLvHead">Lv ${previewLv}</th></tr></thead>
        <tbody id="methodTableBody">${renderRows(previewLv)}</tbody>
      </table>

      <div class="method-footer-tools">
        <button class="sr-btn" id="btnResetSave" style="color:#fb7185;border-color:rgba(251,113,133,0.45);">重置本地存档</button>
      </div>
    </div>
  `);

  // Surgical slider update (no modal DOM rebuild!)
  $('#methodLvSlider')?.addEventListener('input', (e) => {
    previewLv = Number(e.target.value);
    const lbl = $('#methodLvLabel');
    const hd = $('#methodLvHead');
    const tb = $('#methodTableBody');
    if (lbl) lbl.textContent = `LV.${previewLv}`;
    if (hd) hd.textContent = `Lv ${previewLv}`;
    if (tb) tb.innerHTML = renderRows(previewLv);
  });

  $('#btnResetSave')?.addEventListener('click', () => {
    if (confirm('确定清空本地存档并重开？')) {
      state = resetState();
      closeModal();
      terminalMounted = false;
      renderHeader();
      renderActiveTab();
      showToast('存档已重置', 'info');
    }
  });
}

function openShareImportModal() {
  openModal(`
    <div class="share-modal">
      <div class="pc-kicker">DETERMINISTIC VERIFICATION</div>
      <h2 class="pc-title" style="font-size:18px;margin-bottom:8px;">导入 PRTS 确定性分享码</h2>
      <p class="method-lead">输入任意 <code>PRTS-XXXXXX-AA-CC</code> 分享码，本地 100% 还原同一角色像素立绘与六维属性。</p>
      <div class="share-import-row">
        <input type="text" id="shareCodeInput" class="paper-input mono" placeholder="PRTS-XXXXXX-AA-CC" />
        <button class="btn-dark-sm" id="btnVerifyCode">还原</button>
      </div>
      <div id="shareError" class="form-error"></div>
    </div>
  `);
  const run = () => {
    const decoded = decodeShareCode($('#shareCodeInput')?.value || '');
    if (!decoded) { $('#shareError').textContent = '分享码格式或校验位无效。'; return; }
    openCardDetailModal(sim.generatePersonById(decoded.id, decoded.age));
  };
  $('#btnVerifyCode')?.addEventListener('click', run);
  $('#shareCodeInput')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
  setTimeout(() => $('#shareCodeInput')?.focus(), 50);
}

function openModal(html) {
  hideStatPopover();
  $('#modalBody').innerHTML = html;
  $('#modalOverlay').classList.add('active');
}
function closeModal() {
  hideStatPopover();
  $('#modalOverlay').classList.remove('active');
}

// ============================================================
// Bootstrap
// ============================================================

async function boot() {
  try {
    const [opsRes, npcsRes, enemiesRes] = await Promise.all([
      fetch('./src/data/operators.json'),
      fetch('./src/data/npcs.json'),
      fetch('./src/data/enemies.json'),
    ]);
    sim = new TerraSimulation(await opsRes.json(), await npcsRes.json(), await enemiesRes.json());
    state = loadState();
    sound.setMuted(state.muted);
    sound.installUnlock();
    // The save lives in localStorage only; ask the browser not to evict it under storage pressure.
    navigator.storage?.persist?.().catch(() => {});

    stage = new PackStageController($('#packStage'), {
      onInspectCard: (card) => openCardDetailModal(card),
      onClose: () => {
        renderHeader();
        if (activeTab === 'terminal' && terminalMounted) updateTerminalPack(false);
        else renderActiveTab();
      },
      onPullNext: (count) => {
        stage.close();
        executePull(selectedPackId, count);
      },
    });

    document.querySelectorAll('.dock-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (activeTab === btn.dataset.tab) return;
        sound.playClick();
        activeTab = btn.dataset.tab;
        renderActiveTab();
        $('#mainView')?.scrollTo({ top: 0 });
      });
    });

    $('#btnChest')?.addEventListener('click', () => {
      sound.playClick();
      activeTab = 'shop';
      renderActiveTab();
      $('#mainView')?.scrollTo({ top: 0 });
    });
    $('#btnMethod')?.addEventListener('click', () => { sound.playClick(); openMethodModal(); });
    $('#btnMethodFoot')?.addEventListener('click', () => { sound.playClick(); openMethodModal(); });
    $('#btnImportCode')?.addEventListener('click', () => { sound.playClick(); openShareImportModal(); });
    $('#btnMute')?.addEventListener('click', () => {
      state.muted = !state.muted;
      sound.setMuted(state.muted);
      saveState(state);
      renderHeader();
    });
    $('#modalCloseBtn')?.addEventListener('click', () => { sound.playClick(); closeModal(); });
    $('#modalOverlay')?.addEventListener('click', (e) => { if (e.target.id === 'modalOverlay') closeModal(); });

    setInterval(() => {
      if (document.hidden) return;
      const prev = state.stamina;
      syncStamina(state);
      if (state.stamina !== prev) saveState(state);
      renderHeader();
      if (activeTab === 'shop') {
        const now = Date.now();
        const shelfEl = $('#shelfCountdown');
        const shelfLeft = msUntilShelfReset(now);
        // a new rotation started (the countdown wrapped around): rebuild the shelf
        if (shelfEl?.dataset.prevLeft && Number(shelfEl.dataset.prevLeft) < shelfLeft) {
          renderShop();
          return;
        }
        if (shelfEl) {
          shelfEl.textContent = formatCountdown(shelfLeft);
          shelfEl.dataset.prevLeft = String(shelfLeft);
        }
        const upd = (id, left) => {
          const btn = document.querySelector(`[data-free-id="${id}"]`);
          if (!btn) return;
          if (left > 0) {
            const txt = formatCountdown(left);
            if (btn.textContent !== txt) btn.textContent = txt;
            if (!btn.disabled) {
              btn.disabled = true;
              btn.classList.add('disabled');
              btn.classList.remove('hot');
            }
          } else if (btn.disabled) {
            renderShop();
          }
        };
        upd('free_supply', Math.max(0, SUPPLY_COOLDOWN_MS - (now - (state.lastSupplyAt || 0))));
        upd('free_sample', Math.max(0, SAMPLE_COOLDOWN_MS - (now - (state.lastFreeSampleAt || 0))));
        upd('free_orundum', Math.max(0, GRANT_COOLDOWN_MS - (now - (state.lastOrundumGrantAt || 0))));
      }
    }, 1000);

    $('#bootLoader')?.classList.add('done');
    renderHeader();
    renderActiveTab();
  } catch (err) {
    console.error(err);
    $('#mainView').innerHTML = `<div class="paper-card"><h2>PRTS 初始化失败</h2><p>${err.message}</p></div>`;
  }
}

boot();
