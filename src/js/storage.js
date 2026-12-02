/**
 * LocalStorage persistence, integrity checksum, regenerating standard pack stamina,
 * Doctor Level / EXP curve, continuous Level-Up Rewards, Free Shop Cooldowns,
 * Orundum & Distinctions economy, Collection & 36 Hexagonal Etched Medals.
 */

import { fnv1a32 } from './prng.js';

const STORAGE_KEY = 'arknights_1b_prts_save_v1';

export const STAMINA_MAX = 20;
export const STAMINA_REGEN_MS = 20_000; // 1 standard pack every 20 seconds for smooth continuous pulling!
export const SUPPLY_COOLDOWN_MS = 45_000; // PRTS emergency sanity supply every 45s
export const SAMPLE_COOLDOWN_MS = 60_000; // Free random themed packs every 60s
export const GRANT_COOLDOWN_MS = 90_000; // Closure free Orundum allowance every 90s

export const REGION_PACK_IDS = ['yan', 'kazdel', 'kazimierz', 'aegir', 'ursus', 'victoria', 'columbia', 'siracusa'];

export function countCollectionByKind(state, kind) {
  let n = 0;
  for (const v of Object.values(state.collection)) {
    if (v.kind === kind) n++;
  }
  return n;
}

export function countUniqueRegions(state) {
  const set = new Set();
  for (const v of Object.values(state.collection)) {
    if (v.region) set.add(v.region);
  }
  return set.size;
}

export function countByRegions(state, regions) {
  let n = 0;
  for (const v of Object.values(state.collection)) {
    if (regions.includes(v.region)) n++;
  }
  return n;
}

export function getMaxScore(state) {
  let max = 0;
  for (const v of Object.values(state.collection)) {
    if (v.kind !== 'anomaly' && v.score > max) max = v.score;
  }
  return max;
}

// 36 Arknights Etched Medals displayed on the Hexagonal Honeycomb Wall
export const MEDALS = [
  // --- Pull Milestones (6) ---
  { id: 'pull_1', cat: 'pulls', tier: 'bronze', name: '初次联络', desc: '完成首次 PRTS 干员寻访', icon: 'signal', rewardOrundum: 300, rewardPack: { id: 'senior', qty: 1 }, progress: (s) => [s.stats.totalPulls, 1] },
  { id: 'pull_10', cat: 'pulls', tier: 'bronze', name: '十连小队', desc: '累计完成 10 次档案寻访', icon: 'squad', rewardOrundum: 400, rewardPack: { id: 'npc', qty: 1 }, progress: (s) => [s.stats.totalPulls, 10] },
  { id: 'pull_30', cat: 'pulls', tier: 'silver', name: '常驻人事科', desc: '累计完成 30 次档案寻访', icon: 'hr', rewardOrundum: 600, rewardPack: { id: 'senior', qty: 2 }, progress: (s) => [s.stats.totalPulls, 30] },
  { id: 'pull_80', cat: 'pulls', tier: 'silver', name: '高频信号台', desc: '累计完成 80 次档案寻访', icon: 'beacon', rewardOrundum: 900, rewardPack: { id: 'legend', qty: 1 }, progress: (s) => [s.stats.totalPulls, 80] },
  { id: 'pull_200', cat: 'pulls', tier: 'gold', name: '百炼寻访协议', desc: '累计完成 200 次档案寻访', icon: 'protocol', rewardOrundum: 1500, rewardPack: { id: 'gold', qty: 1 }, progress: (s) => [s.stats.totalPulls, 200] },
  { id: 'pull_500', cat: 'pulls', tier: 'prism', name: '泰拉观测者', desc: '累计完成 500 次档案寻访', icon: 'observer', rewardOrundum: 3000, rewardPack: { id: 'gold', qty: 2 }, progress: (s) => [s.stats.totalPulls, 500] },

  // --- Rarity & Score Breakthroughs (9) ---
  { id: 'rar_r', cat: 'rarity', tier: 'bronze', name: '蓝光信号', desc: '首次寻访到 R 级及以上档案', icon: 'rayR', rewardOrundum: 250, rewardPack: null, progress: (s) => [s.stats.byRarity.R + s.stats.byRarity.SR + s.stats.byRarity.SSR + s.stats.byRarity.UR, 1] },
  { id: 'rar_sr', cat: 'rarity', tier: 'silver', name: '紫电谐振', desc: '首次寻访到 SR 级及以上档案', icon: 'raySR', rewardOrundum: 450, rewardPack: { id: 'senior', qty: 1 }, progress: (s) => [s.stats.byRarity.SR + s.stats.byRarity.SSR + s.stats.byRarity.UR, 1] },
  { id: 'rar_sr_10', cat: 'rarity', tier: 'silver', name: '精锐骨干', desc: '累计寻访到 10 张 SR 及以上档案', icon: 'elite', rewardOrundum: 750, rewardPack: { id: 'legend', qty: 1 }, progress: (s) => [s.stats.byRarity.SR + s.stats.byRarity.SSR + s.stats.byRarity.UR, 10] },
  { id: 'rar_ssr', cat: 'rarity', tier: 'gold', name: '高级资深印', desc: '首次寻访到 SSR 级传奇档案', icon: 'topOp', rewardOrundum: 1000, rewardPack: { id: 'legend', qty: 1 }, progress: (s) => [s.stats.byRarity.SSR + s.stats.byRarity.UR, 1] },
  { id: 'rar_ssr_5', cat: 'rarity', tier: 'gold', name: '烈火舰队', desc: '累计寻访到 5 张 SSR 及以上档案', icon: 'fleet', rewardOrundum: 1800, rewardPack: { id: 'gold', qty: 1 }, progress: (s) => [s.stats.byRarity.SSR + s.stats.byRarity.UR, 5] },
  { id: 'rar_ur', cat: 'rarity', tier: 'prism', name: '泰拉奇点', desc: '首次寻访到 UR 级神话档案', icon: 'singularity', rewardOrundum: 2600, rewardPack: { id: 'gold', qty: 1 }, progress: (s) => [s.stats.byRarity.UR, 1] },
  { id: 'rar_ur_3', cat: 'rarity', tier: 'prism', name: '群星交汇', desc: '累计寻访到 3 张 UR 级神话档案', icon: 'constellation', rewardOrundum: 4000, rewardPack: { id: 'gold', qty: 2 }, progress: (s) => [s.stats.byRarity.UR, 3] },
  { id: 'score_145', cat: 'rarity', tier: 'gold', name: '万中无一', desc: '拥有单卡几何评分达到 145+ 的档案', icon: 'apex', rewardOrundum: 900, rewardPack: { id: 'senior', qty: 1 }, progress: (s) => [Math.floor(getMaxScore(s)), 145] },
  { id: 'score_162', cat: 'rarity', tier: 'prism', name: '百万分之一', desc: '拥有单卡几何评分达到 162+ 的档案', icon: 'crown', rewardOrundum: 2200, rewardPack: { id: 'gold', qty: 1 }, progress: (s) => [Math.floor(getMaxScore(s)), 162] },

  // --- Collection Milestones (11) ---
  { id: 'ops_5', cat: 'collection', tier: 'bronze', name: '预备行动组', desc: '图鉴收录 5 位不同实装干员', icon: 'hex1', rewardOrundum: 350, rewardPack: { id: 'senior', qty: 1 }, progress: (s) => [countCollectionByKind(s, 'operator'), 5] },
  { id: 'ops_20', cat: 'collection', tier: 'silver', name: '罗德岛编队', desc: '图鉴收录 20 位不同实装干员', icon: 'hex2', rewardOrundum: 700, rewardPack: { id: 'legend', qty: 1 }, progress: (s) => [countCollectionByKind(s, 'operator'), 20] },
  { id: 'ops_50', cat: 'collection', tier: 'gold', name: '精英联合舰队', desc: '图鉴收录 50 位不同实装干员', icon: 'hex3', rewardOrundum: 1400, rewardPack: { id: 'gold', qty: 1 }, progress: (s) => [countCollectionByKind(s, 'operator'), 50] },
  { id: 'ops_120', cat: 'collection', tier: 'gold', name: '全舰总动员', desc: '图鉴收录 120 位不同实装干员', icon: 'shield', rewardOrundum: 2400, rewardPack: { id: 'gold', qty: 1 }, progress: (s) => [countCollectionByKind(s, 'operator'), 120] },
  { id: 'ops_250', cat: 'collection', tier: 'prism', name: '罗德岛大典', desc: '图鉴收录 250 位不同实装干员', icon: 'codex', rewardOrundum: 4500, rewardPack: { id: 'gold', qty: 2 }, progress: (s) => [countCollectionByKind(s, 'operator'), 250] },
  { id: 'npc_5', cat: 'collection', tier: 'bronze', name: '剧情初见', desc: '图鉴收录 5 位不同剧情 NPC', icon: 'npc1', rewardOrundum: 350, rewardPack: { id: 'npc', qty: 1 }, progress: (s) => [countCollectionByKind(s, 'npc'), 5] },
  { id: 'npc_20', cat: 'collection', tier: 'silver', name: '大地见证者', desc: '图鉴收录 20 位不同剧情 NPC', icon: 'npc2', rewardOrundum: 750, rewardPack: { id: 'npc', qty: 2 }, progress: (s) => [countCollectionByKind(s, 'npc'), 20] },
  { id: 'npc_60', cat: 'collection', tier: 'gold', name: '泰拉编年史官', desc: '图鉴收录 60 位不同剧情 NPC', icon: 'chronicle', rewardOrundum: 1600, rewardPack: { id: 'gold', qty: 1 }, progress: (s) => [countCollectionByKind(s, 'npc'), 60] },
  { id: 'npc_150', cat: 'collection', tier: 'prism', name: '尘世记录仪', desc: '图鉴收录 150 位不同剧情 NPC', icon: 'recorder', rewardOrundum: 3200, rewardPack: { id: 'gold', qty: 2 }, progress: (s) => [countCollectionByKind(s, 'npc'), 150] },
  { id: 'cit_25', cat: 'collection', tier: 'bronze', name: '移动城市户籍', desc: '收录 25 位普通泰拉住民', icon: 'city1', rewardOrundum: 400, rewardPack: { id: 'codename', qty: 1 }, progress: (s) => [countCollectionByKind(s, 'citizen'), 25] },
  { id: 'cit_100', cat: 'collection', tier: 'silver', name: '十亿众生相', desc: '收录 100 位普通泰拉住民', icon: 'city2', rewardOrundum: 1000, rewardPack: { id: 'legend', qty: 1 }, progress: (s) => [countCollectionByKind(s, 'citizen'), 100] },

  // --- Terra Regional Exploration (6) ---
  { id: 'reg_yan', cat: 'region', tier: 'silver', name: '炎国岁时印', desc: '收录 8 位炎国 / 龙门阵营人物', icon: 'yan', rewardOrundum: 600, rewardPack: { id: 'yan', qty: 2 }, progress: (s) => [countByRegions(s, ['炎国', '龙门']), 8] },
  { id: 'reg_kazdel', cat: 'region', tier: 'silver', name: '巴别塔残章', desc: '收录 6 位卡兹戴尔阵营人物', icon: 'kazdel', rewardOrundum: 600, rewardPack: { id: 'kazdel', qty: 2 }, progress: (s) => [countByRegions(s, ['卡兹戴尔']), 6] },
  { id: 'reg_ursus', cat: 'region', tier: 'silver', name: '冻土雪原章', desc: '收录 8 位乌萨斯 / 萨米阵营人物', icon: 'ursus', rewardOrundum: 600, rewardPack: { id: 'ursus', qty: 2 }, progress: (s) => [countByRegions(s, ['乌萨斯', '萨米']), 8] },
  { id: 'reg_aegir', cat: 'region', tier: 'silver', name: '深海潮汐印', desc: '收录 5 位阿戈尔 / 伊比利亚人物', icon: 'aegir', rewardOrundum: 600, rewardPack: { id: 'aegir', qty: 2 }, progress: (s) => [countByRegions(s, ['阿戈尔', '伊比利亚']), 5] },
  { id: 'reg_kazimierz', cat: 'region', tier: 'silver', name: '耀骑士勋章', desc: '收录 5 位卡西米尔阵营人物', icon: 'kazimierz', rewardOrundum: 600, rewardPack: { id: 'kazimierz', qty: 2 }, progress: (s) => [countByRegions(s, ['卡西米尔']), 5] },
  { id: 'reg_12', cat: 'region', tier: 'gold', name: '泰拉漫游者', desc: '收集来自 12 个不同地区的档案', icon: 'compass', rewardOrundum: 1400, rewardPack: { id: 'gold', qty: 1 }, progress: (s) => [countUniqueRegions(s), 12] },

  // --- Doctor Level Progression (4) ---
  { id: 'lv_5', cat: 'level', tier: 'bronze', name: '见习指挥官', desc: '博士权限等级达到 LV.5', icon: 'lv1', rewardOrundum: 500, rewardPack: { id: 'senior', qty: 1 }, progress: (s) => [s.level, 5] },
  { id: 'lv_15', cat: 'level', tier: 'silver', name: '进阶战术权限', desc: '博士权限等级达到 LV.15', icon: 'lv2', rewardOrundum: 1000, rewardPack: { id: 'legend', qty: 1 }, progress: (s) => [s.level, 15] },
  { id: 'lv_40', cat: 'level', tier: 'gold', name: '资深指挥官', desc: '博士权限等级达到 LV.40', icon: 'lv3', rewardOrundum: 2000, rewardPack: { id: 'gold', qty: 1 }, progress: (s) => [s.level, 40] },
  { id: 'lv_100', cat: 'level', tier: 'prism', name: '百级协议达成', desc: '博士权限等级达到 LV.100', icon: 'lv4', rewardOrundum: 5000, rewardPack: { id: 'gold', qty: 3 }, progress: (s) => [s.level, 100] },
];

// Milestone Level-Up Crates claimable in Shop (in addition to instant per-level stamina + Orundum)
export const LEVEL_MILESTONES = [
  { lv: 2, label: 'LV.2 新手晋升礼', desc: '+5 标准通行盒 · +1 资深钴蓝密匣 · +300 玉', stam: 5, orundum: 300, packs: { senior: 1 } },
  { lv: 4, label: 'LV.4 地区探索礼', desc: '+5 标准通行盒 · +1 炎国盒 · +1 NPC盒', stam: 5, orundum: 400, packs: { yan: 1, npc: 1 } },
  { lv: 5, label: 'LV.5 高资鎏金礼', desc: '+1 高级资深·鎏金密匣(SSR+) · +500 玉', stam: 3, orundum: 500, packs: { gold: 1 } },
  { lv: 8, label: 'LV.8 传奇名录礼', desc: '+6 标准通行盒 · +2 泰拉星辉盒 · +600 玉', stam: 6, orundum: 600, packs: { legend: 2 } },
  { lv: 10, label: 'LV.10 十级高资礼', desc: '+10 标准通行盒 · +1 高级资深·鎏金密匣 · +800 玉', stam: 10, orundum: 800, packs: { gold: 1 } },
  { lv: 15, label: 'LV.15 精英扩编礼', desc: '+10 标准通行盒 · +1 高资鎏金密匣 · +2 资深密匣', stam: 10, orundum: 1000, packs: { gold: 1, senior: 2 } },
  { lv: 20, label: 'LV.20 指挥官盛典', desc: '+10 标准通行盒 · +2 高级资深·鎏金密匣 · +1,500 玉', stam: 10, orundum: 1500, packs: { gold: 2 } },
  { lv: 30, label: 'LV.30 泰拉远征礼', desc: '+15 标准通行盒 · +2 高资鎏金密匣 · +2 星辉传奇盒', stam: 15, orundum: 2000, packs: { gold: 2, legend: 2 } },
  { lv: 50, label: 'LV.50 传奇晋升礼', desc: '+15 标准通行盒 · +3 高级资深·鎏金密匣 · +3,000 玉', stam: 15, orundum: 3000, packs: { gold: 3 } },
  { lv: 100, label: 'LV.100 百级奇点礼', desc: '+20 标准通行盒 · +5 高级资深·鎏金密匣 · +6,000 玉', stam: 20, orundum: 6000, packs: { gold: 5 } },
];

export function countUnclaimedLevelRewards(state) {
  let n = 0;
  for (const m of LEVEL_MILESTONES) {
    if (state.level >= m.lv && !state.claimedMilestones?.[m.lv]) n++;
  }
  const freeTenAvail = Math.floor(state.level / 3) - (state.freeTenClaimed || 0);
  if (freeTenAvail > 0) n += freeTenAvail;
  if (!state.starterClaimed) n += 1;
  return n;
}

export function expForNextLevel(level) {
  // Brisk early progression so players get frequent level-up packs, scaling smoothly to Lv 100
  return Math.floor(28 + level * 12 + Math.pow(level, 1.28) * 1.8);
}

export function createInitialState() {
  return {
    version: 2,
    level: 1,
    exp: 0,
    orundum: 2000,
    goldCerts: 5,
    stamina: STAMINA_MAX,
    staminaUpdatedAt: Date.now(),
    lastSupplyAt: 0,
    lastFreeSampleAt: 0,
    lastOrundumGrantAt: 0,
    starterClaimed: false,
    freeTenClaimed: 0,
    claimedMilestones: {},
    packInventory: {
      senior: 2,
      gold: 0,
      legend: 1,
      yan: 0,
      kazdel: 0,
      kazimierz: 0,
      aegir: 0,
      ursus: 0,
      victoria: 0,
      columbia: 0,
      siracusa: 0,
      codename: 1,
      npc: 1,
    },
    stats: {
      totalPulls: 0,
      byRarity: { N: 0, R: 0, SR: 0, SSR: 0, UR: 0 },
    },
    collection: {},
    history: [],
    medals: {},
    muted: false,
  };
}

function computeIntegrity(state) {
  const core = JSON.stringify({
    l: state.level,
    e: state.exp,
    o: state.orundum,
    g: state.goldCerts,
    p: state.stats.totalPulls,
    c: Object.keys(state.collection).length,
  });
  return fnv1a32(`PRTS_SIG_V1:${core}`).toString(16);
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.state) return createInitialState();
    const base = createInitialState();
    const state = { ...base, ...parsed.state };
    state.packInventory = { ...base.packInventory, ...(parsed.state.packInventory || {}) };
    state.claimedMilestones = { ...(parsed.state.claimedMilestones || {}) };
    state.stats = {
      totalPulls: parsed.state.stats?.totalPulls || 0,
      byRarity: { N: 0, R: 0, SR: 0, SSR: 0, UR: 0, ...(parsed.state.stats?.byRarity || {}) },
    };
    state._integrityOk = parsed.sig === computeIntegrity(parsed.state);
    syncStamina(state);
    return state;
  } catch {
    return createInitialState();
  }
}

export function saveState(state) {
  try {
    const sig = computeIntegrity(state);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state, sig }));
  } catch {
    // Ignore quota errors
  }
}

export function resetState() {
  localStorage.removeItem(STORAGE_KEY);
  return createInitialState();
}

export function syncStamina(state, now = Date.now()) {
  if (state.stamina >= STAMINA_MAX) {
    state.staminaUpdatedAt = now;
    return 0;
  }
  const elapsed = Math.max(0, now - (state.staminaUpdatedAt || now));
  const gained = Math.floor(elapsed / STAMINA_REGEN_MS);
  if (gained > 0) {
    state.stamina = Math.min(STAMINA_MAX, state.stamina + gained);
    if (state.stamina >= STAMINA_MAX) {
      state.staminaUpdatedAt = now;
      return 0;
    }
    state.staminaUpdatedAt += gained * STAMINA_REGEN_MS;
  }
  return Math.max(0, STAMINA_REGEN_MS - (now - state.staminaUpdatedAt));
}

export function recordPulls(state, cards) {
  const summary = {
    newKeys: new Set(),
    expGained: 0,
    orundumGained: 0,
    goldGained: 0,
    staminaGained: 0,
    bonusPacks: [], // [{ id, qty }]
    leveledUp: false,
    oldLevel: state.level,
    newLevel: state.level,
    newMedals: [],
  };

  const rarityExp = { N: 10, R: 22, SR: 55, SSR: 140, UR: 360, EX: 650 };
  const rarityOrundum = { N: 22, R: 55, SR: 130, SSR: 360, UR: 900, EX: 2000 };
  const rarityGold = { N: 0, R: 0, SR: 1, SSR: 5, UR: 15, EX: 30 };

  const now = Date.now();
  for (const card of cards) {
    state.stats.totalPulls += 1;
    if (state.stats.byRarity[card.rarity] !== undefined) {
      state.stats.byRarity[card.rarity] += 1;
    }

    const existing = state.collection[card.key];
    const isNew = !existing;
    if (isNew) {
      summary.newKeys.add(card.key);
      state.collection[card.key] = {
        id: card.id,
        key: card.key,
        kind: card.kind,
        name: card.name,
        en: card.en,
        rarity: card.rarity,
        score: card.score,
        region: card.region,
        faction: card.faction,
        profession: card.profession,
        star: card.star,
        age: card.age,
        count: 1,
        firstAt: now,
      };
    } else {
      existing.count += 1;
      if (card.score > existing.score) {
        existing.score = card.score;
        existing.rarity = card.rarity;
      }
    }

    const expAdd = (rarityExp[card.rarity] || 10) + (isNew ? 12 : 0);
    const oruAdd = (rarityOrundum[card.rarity] || 20) + (isNew ? 30 : 0);
    const gAdd = (rarityGold[card.rarity] || 0) + (!isNew && (card.rarity === 'SR' || card.rarity === 'SSR' || card.rarity === 'UR') ? 2 : 0);

    summary.expGained += expAdd;
    summary.orundumGained += oruAdd;
    summary.goldGained += gAdd;

    state.history.unshift({
      id: card.id,
      age: card.age,
      key: card.key,
      kind: card.kind,
      name: card.name,
      rarity: card.rarity,
      score: card.score,
      region: card.region,
      at: now,
    });
  }
  if (state.history.length > 80) state.history.length = 80;

  state.exp += summary.expGained;
  state.orundum += summary.orundumGained;
  state.goldCerts += summary.goldGained;

  // Instant per-level-up refueling (just like 100bcards!) so leveling keeps the pulls flowing!
  while (state.exp >= expForNextLevel(state.level)) {
    state.exp -= expForNextLevel(state.level);
    state.level += 1;
    summary.leveledUp = true;

    // Every level grants +5 standard packs & +250 Orundum so players can keep pulling continuously!
    state.stamina += 5;
    state.orundum += 250;
    summary.staminaGained += 5;
    summary.orundumGained += 250;

    // Periodic bonus special packs on level-up!
    if (state.level % 10 === 0) {
      state.packInventory.gold = (state.packInventory.gold || 0) + 1;
      summary.bonusPacks.push({ id: 'gold', qty: 1 });
    } else if (state.level % 5 === 0) {
      state.packInventory.legend = (state.packInventory.legend || 0) + 1;
      summary.bonusPacks.push({ id: 'legend', qty: 1 });
    } else if (state.level % 3 === 0) {
      state.packInventory.senior = (state.packInventory.senior || 0) + 1;
      summary.bonusPacks.push({ id: 'senior', qty: 1 });
    } else if (state.level % 2 === 0) {
      const regPack = REGION_PACK_IDS[state.level % REGION_PACK_IDS.length];
      state.packInventory[regPack] = (state.packInventory[regPack] || 0) + 1;
      summary.bonusPacks.push({ id: regPack, qty: 1 });
    }
  }
  summary.newLevel = state.level;

  // Check all 36 etched medals
  for (const m of MEDALS) {
    if (!state.medals[m.id]) {
      const [cur, tgt] = m.progress(state);
      if (cur >= tgt) {
        state.medals[m.id] = now;
        state.orundum += m.rewardOrundum;
        if (m.rewardPack) {
          state.packInventory[m.rewardPack.id] = (state.packInventory[m.rewardPack.id] || 0) + m.rewardPack.qty;
        }
        summary.newMedals.push(m);
      }
    }
  }

  saveState(state);
  return summary;
}
