/**
 * Core Terra 1-Billion Deterministic Population Simulation & Gacha Engine.
 * Faithful to 100bcards.com mathematical model:
 *  - Deterministic 1,000,000,000 Terra inhabitant ID space (seeded PRNG)
 *  - Cumulative Terra population anchor table (binary search -> birth year/month)
 *  - Canonical override slots for all 438 Arknights Operators & 655 PRTS Story NPCs
 *  - Geometric-mean combined rank: r_bar = exp(mean(ln(r_i)))
 *  - Segmented score mapping: calibrated table below R (100), log10 scale above R (+10 per 10x scarcity)
 *  - Fixed thresholds: N=0, R=100, SR=120, SSR=140, UR=160
 *  - Level-weighted pack tier rolling (Lv1 [40000,10000,400,20,1] -> Lv100 [1000,500,100,10,1] -> asymptotic)
 */

import { createSeededPRNG, fnv1a32, pick, randInt, weightedPickIndex, encodeShareCode } from './prng.js';

export const POPULATION_SIZE = 1_000_000_000;

export const RARITY_ORDER = ['N', 'R', 'SR', 'SSR', 'UR'];
export const RARITY_THRESHOLDS = { N: 0, R: 100, SR: 120, SSR: 140, UR: 160 };
export const RARITY_COLORS = {
  N: '#94a3b8',
  R: '#38bdf8',
  SR: '#c084fc',
  SSR: '#fb923c',
  UR: '#f43f5e',
  EX: '#22d3ee',
};

export const EXAM_LABELS = [
  '物理强度',
  '战场机动',
  '生理耐受',
  '战术规划',
  '战斗技巧',
  '源石技艺适应性',
];

// Reference combined rank for R threshold (100 points).
// Every 10x smaller combinedRank adds +10 points:
//   r_bar = 100_000 -> 100 (R)
//   r_bar = 1_000   -> 120 (SR, 100x scarcer)
//   r_bar = 10      -> 140 (SSR, 10,000x scarcer)
//   r_bar = 0.1     -> 160 (UR, 1,000,000x scarcer)
// Wait: let's keep all individual ranks >= 1.0 (true population ranks in 1..1,000,000,000)!
// If R_REF = 10_000_000 (top 1% of 1 billion):
//   r_bar = 10,000,000 -> 100 (R)
//   r_bar = 100,000    -> 120 (SR, 100x scarcer)
//   r_bar = 1,000      -> 140 (SSR, 10,000x scarcer)
//   r_bar = 10         -> 160 (UR, 1,000,000x scarcer — 1 in 100M!)
//   r_bar = 1          -> 170 (Apex of 1 Billion!)
export const R_REF_RANK = 10_000_000;

// Below R (combinedRank > R_REF_RANK), smooth calibrated lookup table maps [10M .. 1B] -> [100 .. 12]
const CALIBRATION_TABLE = [
  [10_000_000, 100.0],
  [25_000_000, 91.5],
  [60_000_000, 82.0],
  [120_000_000, 72.5],
  [250_000_000, 61.0],
  [450_000_000, 49.0],
  [700_000_000, 36.5],
  [900_000_000, 24.0],
  [1_000_000_000, 14.0],
];

// Cumulative Terra population anchors (Terra Calendar 990 -> 1102)
// Mirrors 100bcards cumulative demographic anchor table + binary search.
const POPULATION_ANCHORS = [
  { id: 0, year: 990 },
  { id: 35_000_000, year: 1005 },
  { id: 95_000_000, year: 1020 },
  { id: 185_000_000, year: 1035 },
  { id: 310_000_000, year: 1050 },
  { id: 465_000_000, year: 1065 },
  { id: 640_000_000, year: 1078 },
  { id: 815_000_000, year: 1090 },
  { id: 945_000_000, year: 1098 },
  { id: 1_000_000_000, year: 1102 },
];

export const TERRA_REGIONS = [
  '炎国', '龙门', '卡兹戴尔', '维多利亚', '卡西米尔', '乌萨斯',
  '哥伦比亚', '谢拉格', '叙拉古', '阿戈尔', '拉特兰', '莱塔尼亚',
  '伊比利亚', '雷姆必拓', '萨尔贡', '东国', '玻利瓦尔', '萨米', '罗德岛',
];

const REGION_RACES = {
  '炎国': ['龙', '麒麟', '菲林', '黎博利', '佩洛', '瓦伊凡', '阿纳缇'],
  '龙门': ['菲林', '黎博利', '札拉克', '龙', '沃尔珀', '佩洛'],
  '卡兹戴尔': ['萨卡兹', '萨卡兹·血魔', '萨卡兹·温迪戈', '萨卡兹·巫妖', '萨卡兹·食腐者'],
  '维多利亚': ['菲林', '阿斯兰', '德拉克', '黎博利', '卡特斯', '瓦伊凡'],
  '卡西米尔': ['库兰塔', '黎博利', '菲林', '佩洛', '卡特斯'],
  '乌萨斯': ['乌萨斯', '菲林', '黎博利', '卡特斯', '札拉克'],
  '哥伦比亚': ['黎博利', '菲林', '佩洛', '沃尔珀', '萨弗拉', '机械'],
  '谢拉格': ['菲林', '黎博利', '卡普里尼', '乌萨斯'],
  '叙拉古': ['鲁珀', '沃尔珀', '菲林', '黎博利'],
  '阿戈尔': ['阿戈尔', '黎博利'],
  '拉特兰': ['萨科塔', '黎博利', '菲林'],
  '莱塔尼亚': ['卡普里尼', '埃拉菲亚', '黎博利', '菲林'],
  '伊比利亚': ['黎博利', '阿戈尔', '菲林', '佩洛'],
  '雷姆必拓': ['卡特斯', '菲林', '佩洛', '丰蹄'],
  '萨尔贡': ['阿达克利斯', '斐迪亚', '萨弗拉', '阿斯兰', '瑞柏巴'],
  '东国': ['鬼', '沃尔珀', '菲林', '麒麟', '阿纳缇'],
  '玻利瓦尔': ['佩洛', '菲林', '黎博利', '丰蹄'],
  '萨米': ['埃拉菲亚', '乌萨斯', '菲林'],
  '罗德岛': ['卡特斯', '菲林', '萨卡兹', '黎博利', '佩洛', '库兰塔', '沃尔珀'],
};

const NAME_SYLLABLES = {
  '炎国': ['林', '陈', '沈', '周', '苏', '许', '谢', '白', '陆', '秦', '顾', '孟', '贺', '梁', '魏'],
  '龙门': ['阿', '陈', '李', '张', '黄', '梁', '何', '蔡', '冯', '罗', '郑', '潘'],
  '卡兹戴尔': ['卡', '萨', '巴', '瓦', '米', '托', '戈', '赫', '纳', '兹', '维', '奥'],
  '维多利亚': ['爱德华', '亚瑟', '维奥莱特', '查尔斯', '格蕾丝', '亨利', '艾米丽', '奥利弗', '夏洛特', '乔治'],
  '卡西米尔': ['马切伊', '沃伊切赫', '卡塔琳娜', '扬', '米哈乌', '安娜', '皮奥特', '索菲亚', '托马什', '雅库布'],
  '乌萨斯': ['伊万', '叶莲娜', '米哈伊尔', '安德烈', '娜塔莎', '阿列克谢', '奥尔加', '谢尔盖', '塔季扬娜', '德米特里'],
  '哥伦比亚': ['杰克', '莎拉', '迈克尔', '艾伦', '凯文', '莉莉', '瑞安', '克洛伊', '诺亚', '汉娜'],
  '叙拉古': ['卢卡', '马可', '朱莉娅', '马泰奥', '索菲亚', '洛伦佐', '埃琳娜', '安东尼奥', '基娅拉'],
  '莱塔尼亚': ['弗里德里希', '克拉拉', '海因里希', '艾玛', '路德维希', '汉娜', '卡尔', '莉娜'],
  '拉特兰': ['加百列', '拉斐尔', '赛拉菲娜', '卢西奥', '米迦勒', '克莱尔', '诺兰', '赛西莉亚'],
  'default': ['莱昂', '艾琳', '米洛', '诺拉', '凯尔', '芙蕾雅', '西蒙', '伊芙', '罗宾', '塞琳'],
};

const YAN_GIVEN = ['清', '明', '远', '安', '宁', '昭', '瑾', '衡', '川', '岚', '云', '舟', '言', '书', '禾', '雪', '渊', '景'];
const WESTERN_SURNAMES = ['沃克', '克莱因', '米勒', '贝克', '施密特', '罗西', '科瓦尔斯基', '伊万诺夫', '霍华德', '格林', '莫雷蒂', '诺瓦克', '费舍尔', '莫里斯'];

const OCCUPATIONS_BY_AGE = {
  young: ['移动城市学徒', '源石矿区杂工', '信使见习生', '街区巡查志愿员', '工坊技工学徒', '罗德岛预备外勤', '源石技艺研习生', '商队护卫新兵'],
  prime: ['移动地块维护工程师', '天灾信使', '源石精炼厂技师', '城防卫队成员', '商业联合会文员', '感染者互助诊所助手', '荒野勘探队员', '前线后勤调度员', '独立雇佣兵', '源石技艺研究员'],
  senior: ['资深地块架构师', '老牌天灾观测员', '矿业工会代表', '城市议会顾问', '老练商队领队', '战地医疗督导', '退役城防军官', '档案馆首席管理员'],
};

const WISHES_BY_AGE = {
  young: ['攒够去大城市定居的龙门币', '通过罗德岛外勤体测', '亲眼看看没有天灾的晴空', '买一把像样的源石铳或法杖'],
  prime: ['家人平安度过下一个天灾季', '拿到一张合法的移动城市居留证', '研制出更廉价的矿石病抑制剂', '还清欠商业联合会的债务'],
  senior: ['在安稳的街区退休养老', '把毕生手艺传给下一代', '见证泰拉不再因矿石病分裂的那一天', '回到故乡重修祖宅'],
};

const CITIZEN_TALENTS = [
  '荒野导航直觉', '源石微尘耐受', '精密机械拆装', '天灾气象预感', '近身应急格斗',
  '移动城市管网熟稔', '战术暗号速记', '法术回路微调', '极限负重行军', '黑市情报嗅觉',
  '多语种泰拉通译', '应急创伤止血', '高危矿井爆破', '载具极限驾驶',
];

export const PACKS = [
  {
    id: 'standard',
    name: '罗德岛·标准通行盒',
    en: 'RHODES STANDARD PASS',
    subtitle: '全泰拉 10 亿住民 · 自动恢复',
    badge: '标准认证',
    usesStamina: true,
    costOrundum: 150,
    costGold: 0,
    theme: 'standard',
    accent: '#22d3ee',
    secondary: '#f59e0b',
    description: '罗德岛标准干员通行认证盲盒。遵循博士等级权重（Lv1 → Lv100+），可寻访 10 亿泰拉住民、438 名实装干员、655 名剧情 NPC，以及少量敌方单位。',
    ruleNote: '自动恢复（上限 20 盒，每 2 分钟 +1），每次升级免费送 +5 盒！',
    filterRegion: null,
    mode: 'standard',
  },
  {
    id: 'senior',
    name: '资深干员·钴蓝密匣',
    en: 'SENIOR TAG PASS',
    subtitle: '排除 N 级 · 精锐干员聚焦',
    badge: '资深词条',
    usesStamina: false,
    costOrundum: 400,
    costGold: 0,
    theme: 'senior',
    accent: '#38bdf8',
    secondary: '#818cf8',
    description: '经 PRTS 资深词条筛选的钴蓝通行认证匣，完全排除 N 级，R 起步且 SR / SSR / UR 权重成倍提升。',
    ruleNote: 'N 级权重归零，高阶实装干员与知名人物出率大幅提升。',
    filterRegion: null,
    mode: 'senior',
  },
  {
    id: 'gold',
    name: '高级资深·鎏金密匣',
    en: 'TOP OPERATOR · SSR+',
    subtitle: '高资词条保底 SSR / UR · 鎏金耀光',
    badge: '高级资深',
    usesStamina: false,
    costOrundum: 1500,
    costGold: 12,
    theme: 'gold',
    accent: '#fbbf24',
    secondary: '#f97316',
    description: '罗德岛最高规格「高级资深干员」鎏金通行认证密匣！直通 SSR 与 UR 传奇档案池，必出顶级干员或泰拉奇点！',
    ruleNote: '仅限单盒开启 · 不出售，只能通过等级奖励、蚀刻章、黄票兑换和限时货架获得 · 保底 SSR / UR 传奇档位。',
    filterRegion: null,
    singleOnly: true,
    notForSale: true,
    mode: 'gold',
  },
  {
    id: 'legend',
    name: '泰拉星辉·传奇通行盒',
    en: 'TERRA CHRONICLE PASS',
    subtitle: '100% 实装干员与核心剧情人物',
    badge: '传奇名录',
    usesStamina: false,
    costOrundum: 650,
    costGold: 0,
    theme: 'legend',
    accent: '#f43f5e',
    secondary: '#fbbf24',
    description: '跳过普通住民，100% 锁定 438 位实装干员与 655 位 PRTS 剧情人物，极高 SR / SSR / UR 权重！',
    ruleNote: '100% 实名干员或剧情角色，SR 以上出率大幅提升。',
    filterRegion: null,
    mode: 'legend',
  },
  {
    id: 'yan',
    name: '炎国·岁时通行盒',
    en: 'YAN & LUNGMEN PASS',
    subtitle: '大炎 · 龙门 · 司岁台定向',
    badge: '地区认证',
    usesStamina: false,
    costOrundum: 280,
    costGold: 0,
    theme: 'yan',
    accent: '#ef4444',
    secondary: '#f59e0b',
    description: '收录大炎诸城、龙门近卫局、企鹅物流与岁兽代理人的朱红通行认证盒，所有结果锁定炎国与龙门阵营。',
    ruleNote: '阵营筛选：炎国 / 龙门。',
    filterRegion: ['炎国', '龙门'],
    mode: 'region',
  },
  {
    id: 'kazdel',
    name: '卡兹戴尔·巴别塔盒',
    en: 'KAZDEL & BABEL PASS',
    subtitle: '巴别塔 · 王庭 · 军事委员会',
    badge: '地区认证',
    usesStamina: false,
    costOrundum: 280,
    costGold: 0,
    theme: 'kazdel',
    accent: '#e11d48',
    secondary: '#a855f7',
    description: '封存巴别塔旧档与卡兹戴尔诸王庭辛密的暗红通行认证盒，锁定卡兹戴尔与萨卡兹关联人物。',
    ruleNote: '阵营筛选：卡兹戴尔 / 巴别塔。',
    filterRegion: ['卡兹戴尔'],
    mode: 'region',
  },
  {
    id: 'kazimierz',
    name: '卡西米尔·骑士认证盒',
    en: 'KAZIMIERZ KNIGHT PASS',
    subtitle: '大骑士领 · 征战骑士 · 无胄盟',
    badge: '地区认证',
    usesStamina: false,
    costOrundum: 280,
    costGold: 0,
    theme: 'kazimierz',
    accent: '#eab308',
    secondary: '#10b981',
    description: '印有大骑士领特锦赛徽记的流金认证盒，锁定卡西米尔耀骑士、无胄盟与红松骑士团人物。',
    ruleNote: '阵营筛选：卡西米尔。',
    filterRegion: ['卡西米尔'],
    mode: 'region',
  },
  {
    id: 'aegir',
    name: '阿戈尔·深海观测盒',
    en: 'AEGIR & IBERIA PASS',
    subtitle: '深海猎人 · 阿戈尔 · 审判庭',
    badge: '地区认证',
    usesStamina: false,
    costOrundum: 280,
    costGold: 0,
    theme: 'aegir',
    accent: '#06b6d4',
    secondary: '#3b82f6',
    description: '密封防水的深海观测认证盒，涵盖阿戈尔城邦、深海猎人与伊比利亚审判庭守望者。',
    ruleNote: '阵营筛选：阿戈尔 / 伊比利亚。',
    filterRegion: ['阿戈尔', '伊比利亚'],
    mode: 'region',
  },
  {
    id: 'ursus',
    name: '乌萨斯·极北行军盒',
    en: 'URSUS & SAMI PASS',
    subtitle: '切尔诺伯格 · 整合运动 · 萨米',
    badge: '地区认证',
    usesStamina: false,
    costOrundum: 280,
    costGold: 0,
    theme: 'ursus',
    accent: '#60a5fa',
    secondary: '#dc2626',
    description: '沾染冻土霜雪的铁灰军用认证盒，锁定乌萨斯帝国、切尔诺伯格、雪怪小队与极北冰原见证者。',
    ruleNote: '阵营筛选：乌萨斯 / 萨米。',
    filterRegion: ['乌萨斯', '萨米'],
    mode: 'region',
  },
  {
    id: 'victoria',
    name: '维多利亚·雾都高塔盒',
    en: 'VICTORIA PASS BOX',
    subtitle: '伦蒂尼姆 · 诸公爵 · 莱塔尼亚',
    badge: '地区认证',
    usesStamina: false,
    costOrundum: 280,
    costGold: 0,
    theme: 'victoria',
    accent: '#a78bfa',
    secondary: '#fbbf24',
    description: '蒸汽雾都伦蒂尼姆与金色法术高塔莱塔尼亚联合认证盒，收录维多利亚与莱塔尼亚关键角色。',
    ruleNote: '阵营筛选：维多利亚 / 莱塔尼亚。',
    filterRegion: ['维多利亚', '莱塔尼亚'],
    mode: 'region',
  },
  {
    id: 'columbia',
    name: '哥伦比亚·莱茵前沿盒',
    en: 'COLUMBIA RHINE PASS',
    subtitle: '莱茵生命 · 黑钢国际 · 谢拉格',
    badge: '地区认证',
    usesStamina: false,
    costOrundum: 280,
    costGold: 0,
    theme: 'columbia',
    accent: '#38bdf8',
    secondary: '#fbbf24',
    description: '科技与资本交汇的哥伦比亚前沿通行认证盒，锁定莱茵生命科学家、黑钢佣兵与谢拉格阵营。',
    ruleNote: '阵营筛选：哥伦比亚 / 谢拉格。',
    filterRegion: ['哥伦比亚', '谢拉格'],
    mode: 'region',
  },
  {
    id: 'siracusa',
    name: '叙拉古·双城通行盒',
    en: 'SIRACUSA & LATERANO',
    subtitle: '沃尔西尼家族 · 圣城萨科塔',
    badge: '地区认证',
    usesStamina: false,
    costOrundum: 280,
    costGold: 0,
    theme: 'siracusa',
    accent: '#fb923c',
    secondary: '#fde047',
    description: '雨夜狼影与圣城光环交织的双城认证盒，锁定叙拉古黑帮家族与拉特兰萨科塔公证所人物。',
    ruleNote: '阵营筛选：叙拉古 / 拉特兰。',
    filterRegion: ['叙拉古', '拉特兰'],
    mode: 'region',
  },
  {
    id: 'codename',
    name: '短代号·精锐主题盒',
    en: 'SHORT CODENAME PASS',
    subtitle: '1~2 字精锐代号专项筛选',
    badge: '代号主题',
    usesStamina: false,
    costOrundum: 320,
    costGold: 0,
    theme: 'codename',
    accent: '#34d399',
    secondary: '#22d3ee',
    description: '筛选 1~2 字精锐短代号（如银灰、陈、令、黍、重岳、红、煌、山、望、九等）干员与人物。',
    ruleNote: '名称筛选：1~2 字短代号角色，大幅提升实装干员比例。',
    filterRegion: null,
    mode: 'codename',
  },
  {
    id: 'npc',
    name: '泰拉密档·剧情NPC盒',
    en: 'PRTS STORY NPC BOX',
    subtitle: '655 位 PRTS 剧情人物专项检索',
    badge: 'NPC 密档',
    usesStamina: false,
    costOrundum: 320,
    costGold: 0,
    theme: 'npc',
    accent: '#f59e0b',
    secondary: '#84cc16',
    description: 'PRTS 剧情记录专项认证盲盒，收录主线与 SideStory 中登场的 655 位非实装关键角色与传奇人物。',
    ruleNote: '超过 85% 产出 PRTS 实名剧情 NPC。',
    filterRegion: null,
    mode: 'npc',
  },
  {
    id: 'enemy',
    name: '敌情档案·威胁单位盒',
    en: 'HOSTILE UNIT ARCHIVE',
    subtitle: '敌方人员与感染生物专项检索',
    badge: '敌情档案',
    usesStamina: false,
    costOrundum: 300,
    costGold: 0,
    theme: 'enemy',
    accent: '#ef4444',
    secondary: '#a3e635',
    description: 'PRTS 敌情数据库认证盒，收录作战记录中出现的敌方人员、源石虫、海嗣、化物与各类造物。',
    ruleNote: '超过 90% 产出敌方单位，普通 / 精英 / 领袖分别对应低 / 中 / 高稀有度。',
    filterRegion: null,
    mode: 'enemy',
  },
  {
    id: 'infected',
    name: '感染者·源石档案盒',
    en: 'INFECTED ARCHIVE PASS',
    subtitle: '矿石病感染者专项检索',
    badge: '感染档案',
    usesStamina: false,
    costOrundum: 280,
    costGold: 0,
    theme: 'infected',
    accent: '#f97316',
    secondary: '#fbbf24',
    description: '调取 PRTS 感染者医疗档案的橙晶认证盒，所有结果锁定为矿石病感染者。',
    ruleNote: '状态筛选：感染者。',
    filterRegion: null,
    filterInfected: '感染者',
    mode: 'infected',
  },
  {
    id: 'uninfected',
    name: '非感染者·净区通行盒',
    en: 'UNINFECTED CLEAR PASS',
    subtitle: '非感染者净区登记',
    badge: '净区登记',
    usesStamina: false,
    costOrundum: 280,
    costGold: 0,
    theme: 'uninfected',
    accent: '#2dd4bf',
    secondary: '#e2e8f0',
    description: '经净区检疫登记的青白认证盒，所有结果锁定为非感染者。',
    ruleNote: '状态筛选：非感染者。',
    filterRegion: null,
    filterInfected: '非感染者',
    mode: 'infected',
  },
  {
    id: 'cautus',
    name: '卡特斯·长耳认证盒',
    en: 'CAUTUS KIN PASS',
    subtitle: '卡特斯族裔专项',
    badge: '族裔认证',
    usesStamina: false,
    costOrundum: 280,
    costGold: 0,
    theme: 'cautus',
    accent: '#f9a8d4',
    secondary: '#fb7185',
    description: '长耳卡特斯族裔的粉白认证盒，所有结果锁定卡特斯。',
    ruleNote: '族裔筛选：卡特斯。',
    filterRegion: null,
    filterRace: ['卡特斯'],
    mode: 'race',
  },
  {
    id: 'feline',
    name: '菲林·猫影认证盒',
    en: 'FELINE KIN PASS',
    subtitle: '菲林族裔专项',
    badge: '族裔认证',
    usesStamina: false,
    costOrundum: 280,
    costGold: 0,
    theme: 'feline',
    accent: '#a78bfa',
    secondary: '#f0abfc',
    description: '菲林族裔的暮紫认证盒，所有结果锁定菲林。',
    ruleNote: '族裔筛选：菲林。',
    filterRegion: null,
    filterRace: ['菲林'],
    mode: 'race',
  },
  {
    id: 'sarkaz',
    name: '萨卡兹·角裔认证盒',
    en: 'SARKAZ KIN PASS',
    subtitle: '萨卡兹及血魔 · 巫妖 · 温迪戈',
    badge: '族裔认证',
    usesStamina: false,
    costOrundum: 280,
    costGold: 0,
    theme: 'sarkaz',
    accent: '#f43f5e',
    secondary: '#a855f7',
    description: '萨卡兹诸族裔的血色认证盒，含血魔、巫妖、温迪戈等分支。',
    ruleNote: '族裔筛选：萨卡兹（含各分支）。',
    filterRegion: null,
    filterRace: ['萨卡兹', '血魔', '巫妖', '温迪戈'],
    mode: 'race',
  },
  {
    id: 'liberi',
    name: '黎博利·羽翼认证盒',
    en: 'LIBERI KIN PASS',
    subtitle: '黎博利族裔专项',
    badge: '族裔认证',
    usesStamina: false,
    costOrundum: 280,
    costGold: 0,
    theme: 'liberi',
    accent: '#7dd3fc',
    secondary: '#e0f2fe',
    description: '黎博利族裔的天青认证盒，所有结果锁定黎博利。',
    ruleNote: '族裔筛选：黎博利。',
    filterRegion: null,
    filterRace: ['黎博利'],
    mode: 'race',
  },
  {
    id: 'draconic',
    name: '龙裔·鳞角认证盒',
    en: 'DRACONIC KIN PASS',
    subtitle: '龙 · 德拉克 · 瓦伊凡 · 麒麟',
    badge: '族裔认证',
    usesStamina: false,
    costOrundum: 280,
    costGold: 0,
    theme: 'draconic',
    accent: '#fbbf24',
    secondary: '#ef4444',
    description: '龙裔诸族的鎏金认证盒，含龙、德拉克、瓦伊凡与麒麟。',
    ruleNote: '族裔筛选：龙裔。',
    filterRegion: null,
    filterRace: ['龙', '德拉克', '瓦伊凡', '麒麟'],
    mode: 'race',
  },
  {
    id: 'aegirkin',
    name: '阿戈尔·深海族裔盒',
    en: 'AEGIR KIN PASS',
    subtitle: '阿戈尔族裔专项',
    badge: '族裔认证',
    usesStamina: false,
    costOrundum: 280,
    costGold: 0,
    theme: 'aegirkin',
    accent: '#22d3ee',
    secondary: '#818cf8',
    description: '阿戈尔族裔的深海认证盒，所有结果锁定阿戈尔人。',
    ruleNote: '族裔筛选：阿戈尔。',
    filterRegion: null,
    filterRace: ['阿戈尔'],
    mode: 'race',
  },
  {
    id: 'sankta',
    name: '萨科塔·光环认证盒',
    en: 'SANKTA KIN PASS',
    subtitle: '萨科塔族裔专项',
    badge: '族裔认证',
    usesStamina: false,
    costOrundum: 280,
    costGold: 0,
    theme: 'sankta',
    accent: '#fde047',
    secondary: '#f8fafc',
    description: '萨科塔族裔的圣光认证盒，所有结果锁定萨科塔。',
    ruleNote: '族裔筛选：萨科塔。',
    filterRegion: null,
    filterRace: ['萨科塔'],
    mode: 'race',
  },
  {
    id: 'canine',
    name: '犬科·狼狐犬认证盒',
    en: 'LUPO · VULPO · PERRO',
    subtitle: '鲁珀 · 沃尔珀 · 佩洛',
    badge: '族裔认证',
    usesStamina: false,
    costOrundum: 280,
    costGold: 0,
    theme: 'canine',
    accent: '#fb923c',
    secondary: '#fde68a',
    description: '鲁珀、沃尔珀与佩洛族裔的琥珀认证盒。',
    ruleNote: '族裔筛选：鲁珀 / 沃尔珀 / 佩洛。',
    filterRegion: null,
    filterRace: ['鲁珀', '沃尔珀', '佩洛'],
    mode: 'race',
  },
  {
    id: 'kuranta',
    name: '库兰塔·骏足认证盒',
    en: 'KURANTA KIN PASS',
    subtitle: '库兰塔族裔专项',
    badge: '族裔认证',
    usesStamina: false,
    costOrundum: 280,
    costGold: 0,
    theme: 'kuranta',
    accent: '#4ade80',
    secondary: '#fde047',
    description: '库兰塔族裔的翠绿认证盒，所有结果锁定库兰塔。',
    ruleNote: '族裔筛选：库兰塔。',
    filterRegion: null,
    filterRace: ['库兰塔'],
    mode: 'race',
  },
];

// Packs whose pool still contains N get a rare variant: same pool and weights with N removed.
// senior / gold / legend already exclude N, so they have none.
const MODES_WITHOUT_RARE = ['senior', 'gold', 'legend'];
const FILTERED_MODES = ['region', 'race', 'infected', 'codename'];
export const RARE_PACKS = PACKS.filter((p) => !MODES_WITHOUT_RARE.includes(p.mode)).map((p) => ({
  ...p,
  id: `${p.id}_rare`,
  baseId: p.id,
  rare: true,
  name: `${p.name} · 稀有`,
  coverName: p.name, // the RARE sash already marks it on the cover; keeps the title plate from overflowing
  subtitle: `稀有版 · 不含 N · ${p.subtitle}`,
  badge: '稀有',
  usesStamina: false,
  costOrundum: Math.round((p.costOrundum * 2.5) / 10) * 10,
  ruleNote: `稀有版：N 权重归零。${p.ruleNote}`,
}));
const ALL_PACKS = [...PACKS, ...RARE_PACKS];

export function getPackById(id) {
  return ALL_PACKS.find((p) => p.id === id) || PACKS[0];
}

export function getRarePackOf(baseId) {
  return RARE_PACKS.find((p) => p.baseId === baseId) || null;
}

// Does `card` satisfy every filter the pack declares (region / race / infection / short codename)?
// `ignoreName`: citizens never have <=2-char names; conformCitizenToPack shortens them afterwards.
export function matchesPackFilter(card, pack, { ignoreName = false } = {}) {
  if (pack.filterRegion && !pack.filterRegion.includes(card.region)) return false;
  if (pack.filterRace && !pack.filterRace.some((r) => (card.race || '').includes(r))) return false;
  if (pack.filterInfected && card.infected !== pack.filterInfected) return false;
  if (!ignoreName && pack.mode === 'codename' && card.name.length > 2) return false;
  return true;
}

// ============================================================
// Mathematical Scoring & Level-Weighted Probability Model
// ============================================================

/**
 * Exact 100bcards.com level weight interpolation:
 * Lv 1:   [40000, 10000, 400, 20, 1]  (total 50421)
 * Lv 100: [1000,  500,   100, 10, 1]  (total 1611)
 * Lv > 100: smoothly approaches long-term target [450, 320, 110, 16, 2.2]
 */
export function getWeightsByLevel(level, packMode = 'standard', rare = false) {
  const w = getModeWeights(level, packMode);
  return rare ? [0, ...w.slice(1)] : w;
}

function getModeWeights(level, packMode) {
  const lv = Math.max(1, Math.floor(level || 1));
  const w1 = [40000, 10000, 400, 20, 1];
  const w100 = [1000, 500, 100, 10, 1];
  const wInf = [450, 320, 110, 16, 2.2];

  let w;
  if (lv <= 100) {
    const t = (lv - 1) / 99;
    // Log-space interpolation gives smooth percentage progression matching Lv1 and Lv100 exactly
    w = w1.map((a, i) => a * Math.pow(w100[i] / a, t));
  } else {
    const excess = lv - 100;
    const k = 1 - Math.exp(-excess / 120);
    w = w100.map((a, i) => a + (wInf[i] - a) * k);
  }

  if (packMode === 'senior') {
    // Senior pack excludes N completely and gently boosts SR/SSR/UR
    return [0, w[1] * 0.75, w[2] * 2.2, w[3] * 3.0, w[4] * 3.5];
  }
  if (packMode === 'gold') {
    // Gold pack uses SSR / UR tier exclusively
    const urBoost = w[4] / Math.max(0.01, w[3] + w[4]);
    const urW = Math.min(0.22, 0.08 + urBoost * 1.1);
    return [0, 0, 0, 1 - urW, urW];
  }
  if (packMode === 'legend') {
    // Historical Legends pack: excludes N, boosted SR/SSR/UR
    return [0, w[1] * 0.45, w[2] * 3.2, w[3] * 5.0, w[4] * 6.0];
  }
  if (['region', 'npc', 'enemy', 'codename', 'race', 'infected'].includes(packMode)) {
    // Region, NPC, enemy, codename, race & infection packs get a slight high-tier lift over standard
    return [w[0] * 0.82, w[1] * 1.0, w[2] * 1.45, w[3] * 1.7, w[4] * 1.7];
  }
  return w;
}

export function getDropRateTable(level, packMode = 'standard', rare = false) {
  const weights = getWeightsByLevel(level, packMode, rare);
  const total = weights.reduce((s, v) => s + v, 0);
  return RARITY_ORDER.map((rarity, idx) => ({
    rarity,
    weight: weights[idx],
    prob: total > 0 ? weights[idx] / total : 0,
    pct: total > 0 ? (weights[idx] / total) * 100 : 0,
  }));
}

/**
 * Geometric mean of positive simulated ranks:
 *   r_bar = exp( (1/n) * sum(ln(r_i)) )
 */
export function computeGeometricMean(ranks) {
  if (!ranks.length) return R_REF_RANK;
  let sumLn = 0;
  for (let i = 0; i < ranks.length; i++) {
    sumLn += Math.log(Math.max(1, ranks[i]));
  }
  return Math.exp(sumLn / ranks.length);
}

/**
 * Map combinedRank to score:
 *  - If combinedRank <= R_REF_RANK: score = 100 + 10 * log10(R_REF_RANK / combinedRank)
 *  - Else: linear interpolation on CALIBRATION_TABLE
 */
export function mapRankToScore(combinedRank) {
  const r = Math.max(0.5, combinedRank);
  if (r <= R_REF_RANK) {
    return 100 + 10 * Math.log10(R_REF_RANK / r);
  }
  for (let i = 0; i < CALIBRATION_TABLE.length - 1; i++) {
    const [r0, s0] = CALIBRATION_TABLE[i];
    const [r1, s1] = CALIBRATION_TABLE[i + 1];
    if (r >= r0 && r <= r1) {
      const t = (Math.log(r) - Math.log(r0)) / (Math.log(r1) - Math.log(r0));
      return s0 + (s1 - s0) * t;
    }
  }
  return 12.0;
}

export function scoreToRarity(score) {
  if (score >= RARITY_THRESHOLDS.UR) return 'UR';
  if (score >= RARITY_THRESHOLDS.SSR) return 'SSR';
  if (score >= RARITY_THRESHOLDS.SR) return 'SR';
  if (score >= RARITY_THRESHOLDS.R) return 'R';
  return 'N';
}

export function lookupBirthFromId(id) {
  const clamped = Math.max(0, Math.min(POPULATION_SIZE, id));
  let lo = 0;
  let hi = POPULATION_ANCHORS.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (POPULATION_ANCHORS[mid].id <= clamped) lo = mid;
    else hi = mid;
  }
  const a0 = POPULATION_ANCHORS[lo];
  const a1 = POPULATION_ANCHORS[hi];
  const frac = a1.id > a0.id ? (clamped - a0.id) / (a1.id - a0.id) : 0;
  const exactYear = a0.year + (a1.year - a0.year) * frac;
  const year = Math.floor(exactYear);
  const month = Math.min(12, Math.max(1, Math.floor((exactYear - year) * 12) + 1));
  return { year, month };
}

// Map physical exam grade to realistic rank range (smaller rank = rarer/stronger)
const GRADE_RANK_BANDS = {
  '缺陷': [350_000_000, 920_000_000],
  '普通': [60_000_000, 320_000_000],
  '标准': [8_000_000, 55_000_000],
  '优良': [120_000, 2_500_000],
  '卓越': [1_200, 45_000],
  '■■': [1.2, 65],
};

function rankToGrade(rank) {
  if (rank <= 150) return '■■';
  if (rank <= 60_000) return '卓越';
  if (rank <= 3_500_000) return '优良';
  if (rank <= 75_000_000) return '标准';
  if (rank <= 380_000_000) return '普通';
  return '缺陷';
}

// ============================================================
// Simulation Registry (Operators + Story NPCs + Deterministic IDs)
// ============================================================

// Secret internal anomaly entity (never listed in public indices or UI docs)
const _K0_ID = 0;
const _K0_DATA = {
  k: '__prts_lv8__',
  n: '博士',
  en: 'Doctor',
  p: '总指挥官',
  r: '罗德岛',
  f: '巴别塔 · 罗德岛',
  bp: '■■■',
  rc: '■■■',
  g: '■■',
  inf: '权限不足',
  ex: ['■■', '■■', '■■', '■■', '■■', '■■'],
  t: ['预言家协议', '巴别塔恶灵'],
  b: 'PRTS 权限等级：8。罗德岛制药三大创始人之一，前文明存续计划核心个体。体测数据已由最高协议覆写，仅在极少数时间线观测到其直接介入寻访信号。',
};

function citizenBio(card) {
  return `出生于${card.region}的${card.race}${card.infected === '感染者' ? '（矿石病感染者）' : ''}，现年 ${card.age} 岁，职业为${card.occupation}。心愿：${card.wish}。`;
}

// Rewrites a procedural citizen's region / race / infection so it satisfies the pack's filters,
// keeping region and race consistent (a forced race moves the citizen to a region where it lives).
function conformCitizenToPack(card, pack) {
  if (pack.filterRace && !pack.filterRace.some((r) => card.race.includes(r))) {
    card.race = pack.filterRace[0];
    if (!pack.filterRegion) {
      const homes = Object.keys(REGION_RACES).filter((reg) => REGION_RACES[reg].some((r) => r.includes(card.race)));
      if (homes.length && !homes.includes(card.region)) card.region = homes[Math.floor(Math.random() * homes.length)];
    }
  }
  if (pack.filterRegion && !pack.filterRegion.includes(card.region)) {
    card.region = pack.filterRegion[Math.floor(Math.random() * pack.filterRegion.length)];
  }
  if (pack.filterInfected) card.infected = pack.filterInfected;
  // short-codename pack: a citizen goes by the first two characters of their given name
  if (pack.mode === 'codename' && card.name.length > 2) card.name = card.name.split('·')[0].slice(0, 2);
  card.birthplace = card.region;
  card.faction = `${card.region}民间登记`;
  card.bio = citizenBio(card);
}

// ============================================================
// Hostile units (names / category / status from the PRTS enemy index; bios are our own flavour)
// ============================================================

// Status drives the star bias of the shared canonical scoring. Each status is split deterministically
// (by name hash) across two star levels so every rarity tier has hostile units:
// 普通 -> N/R, 精英 -> R/SR, 领袖 -> SR/SSR/UR.
const ENEMY_STAR_SPLIT = { 普通: [3, 4, 0.4], 精英: [4, 5, 0.6], 领袖: [5, 6, 0.7] };

function enemyStar(e) {
  const [low, high, highShare] = ENEMY_STAR_SPLIT[e.st] || ENEMY_STAR_SPLIT.普通;
  return (fnv1a32(`ENEMY_STAR:${e.n}`) % 1000) / 1000 < highShare ? high : low;
}

const ENEMY_FLAVOUR = {
  感染生物: '受源石影响而变异的生物，常在矿区与荒野中成群出没。',
  野生动物: '泰拉荒野中的原生动物，受惊或领地被侵入时会主动攻击。',
  海怪: '来自深海的未知生命，具有极强的适应与同化能力。',
  化物: '由古老存在的力量凝聚而成的异象，形态与行为难以常理揣度。',
  法术造物: '以源石技艺驱动的构造体，按施术者留下的指令行动。',
  源石造物: '以源石为核心运转的装置或造物，失控后会无差别地攻击周围目标。',
  坍缩体: '被不明力量侵蚀、扭曲的存在，已失去原本的形态与意志。',
  宿主: '被寄生力量侵占躯体的萨卡兹，仍保有战斗本能。',
  萨卡兹: '萨卡兹佣兵或战士，长年辗转于泰拉各地的战场。',
  其他: '在 PRTS 作战记录中登记的敌方人员。',
};

const ENEMY_STATUS_NOTE = { 普通: '常规敌方单位', 精英: '精英单位，需重点应对', 领袖: '领袖级目标，威胁极高' };

function enemyToEntry(e) {
  const race = e.c === '萨卡兹' || e.c === '宿主' ? '萨卡兹' : e.c === '其他' ? '未知' : e.c;
  return {
    k: e.k,
    n: e.n,
    s: enemyStar(e),
    p: e.c === '其他' ? '敌方人员' : e.c,
    r: '泰拉大陆',
    f: 'PRTS 敌情数据库',
    rc: race,
    inf: '未知',
    arc: `${e.st} · ${e.c}`,
    t: [`${e.a}${e.d && e.d !== '无' ? '·' + e.d : ''}`],
    b: `${ENEMY_FLAVOUR[e.c] || ENEMY_FLAVOUR.其他}${ENEMY_STATUS_NOTE[e.st] || ''}。`,
    enemy: { status: e.st, category: e.c, attack: e.a, damage: e.d },
  };
}

export class TerraSimulation {
  constructor(operators, npcs, enemies = []) {
    this.operators = operators;
    this.npcs = npcs;
    this.enemies = enemies.map(enemyToEntry);
    this.canonicalById = new Map();
    this.canonicalByKey = new Map();
    this.opsByRarity = { N: [], R: [], SR: [], SSR: [], UR: [] };
    this.npcsByRarity = { N: [], R: [], SR: [], SSR: [], UR: [] };
    this.enemiesByRarity = { N: [], R: [], SR: [], SSR: [], UR: [] };

    this._indexCanonicals();
  }

  _assignDeterministicId(key) {
    // Deterministically place canonical figures in [1, POPULATION_SIZE - 1]
    let candidate = (fnv1a32(`TERRA_ID:${key}`) % (POPULATION_SIZE - 10_000)) + 5_000;
    while (this.canonicalById.has(candidate)) {
      candidate = (candidate + 7919) % (POPULATION_SIZE - 10_000) + 5_000;
    }
    return candidate;
  }

  _computeCanonicalCard(entry, kind, id, ageOverride = null) {
    const rng = createSeededPRNG(`CARD:${entry.k}:${id}`);
    const birth = lookupBirthFromId(id);
    const age = ageOverride ?? randInt(rng, 18, 42);

    // Derive exams if NPC has null exams
    const exams = entry.ex || this._synthesizeNpcExams(entry.s, rng);

    // Compute per-stat simulated ranks calibrated by both authentic exam grades and lore prominence
    const starBias = entry.s || 4;
    // Target combined rank multiplier by star/tier so 6★ icons naturally reach SSR/UR,
    // 5★ reach SR/SSR, 4★ reach R/SR, 1-3★ reach N/R/SR!
    const items = EXAM_LABELS.map((label, idx) => {
      const grade = exams[idx] || '标准';
      const [lo, hi] = GRADE_RANK_BANDS[grade] || GRADE_RANK_BANDS['标准'];
      const logLo = Math.log(lo);
      const logHi = Math.log(hi);
      let rawRank = Math.exp(logLo + rng() * (logHi - logLo));

      // Apply canonical prominence scaling (so 6★ operators & Tier 6 lore legends hit SSR/UR cleanly)
      if (starBias >= 6) rawRank *= 0.0045;
      else if (starBias === 5) rawRank *= 0.045;
      else if (starBias === 4) rawRank *= 0.35;
      else if (starBias === 3) rawRank *= 1.6;
      else rawRank *= 4.5;

      const rank = Math.min(POPULATION_SIZE, Math.max(1, rawRank));
      return { label, grade, rank, lnRank: Math.log(rank), kind: 'stat' };
    });

    // Add eligible talents (canonical characters omit lifespan rank, matching 100bcards Historical Figures rule)
    const talentList = (entry.t && entry.t.length) ? entry.t : (kind === 'npc' ? [entry.arc || '剧情见证'] : ['干员素养']);
    talentList.forEach((tName) => {
      const tScale = starBias >= 6 ? [1.5, 40] : starBias === 5 ? [120, 6_000] : starBias === 4 ? [8_000, 300_000] : [200_000, 12_000_000];
      const rank = Math.max(1, Math.exp(Math.log(tScale[0]) + rng() * (Math.log(tScale[1]) - Math.log(tScale[0]))));
      items.push({ label: `天赋·${tName}`, grade: rankToGrade(rank), rank, lnRank: Math.log(rank), kind: 'talent' });
    });

    // Ensure authentic rarity distribution for iconic 6★/Tier6 legends (top legends reach UR >= 160, others SSR 140..159)
    let combinedRank = computeGeometricMean(items.map((x) => x.rank));
    let score = mapRankToScore(combinedRank);

    // Gentle deterministic calibration so every 6★/Tier6 has at least SSR (>=140), and apex legends reach UR (>=160)
    const apexNames = new Set([
      '阿米娅', '凯尔希', '维什戴尔', '逻各斯', '银灰', '史尔特尔', '玛恩纳', '令', '重岳', '黍',
      '缄默德克萨斯', '麒麟R夜刀', '纯烬艾雅法拉', '缪尔赛思', '塑心', '异格陈', '假日威龙陈', '澄闪',
      '耀骑士临光', '浊心斯卡蒂', '归溟幽灵鲨', '百炼嘉维尔', '锏', '提丰', '伊内丝', '乌尔比安', '荒芜拉普兰德',
      '特蕾西娅', '普瑞赛斯', '爱国者', '霜星', '塔露拉', '特雷西斯', '魏彦吾', '克丽斯腾·莱特',
      '弗莱蒙特', '血魔大君', '巫王·赫尔昏佐伦', '望', '易', 'PRTS', '科西切', '大帝', 'Outcast',
    ]);
    const minTarget = apexNames.has(entry.n) ? 160.4 : (starBias >= 6 ? 140.5 : (starBias === 5 ? 121.0 : 0));
    if (score < minTarget) {
      const targetScore = minTarget + rng() * (apexNames.has(entry.n) ? 9.5 : 14.0);
      const targetCombined = R_REF_RANK / Math.pow(10, (targetScore - 100) / 10);
      const factor = targetCombined / combinedRank;
      items.forEach((it) => {
        it.rank = Math.min(POPULATION_SIZE, Math.max(1, it.rank * factor));
        it.lnRank = Math.log(it.rank);
      });
      combinedRank = computeGeometricMean(items.map((x) => x.rank));
      score = mapRankToScore(combinedRank);
    }

    const rarity = scoreToRarity(score);

    return {
      id,
      key: entry.k,
      kind, // 'operator' | 'npc'
      name: entry.n,
      en: entry.en || '',
      star: entry.s,
      profession: entry.p || '剧情人物',
      region: entry.r || '泰拉大陆',
      faction: entry.f || entry.r || '泰拉大陆',
      birthplace: entry.bp || entry.r || '泰拉大陆',
      race: entry.rc || '未知',
      gender: entry.g || '未知',
      infected: entry.inf || '未知',
      arc: entry.arc || '',
      exams,
      talents: entry.t || [],
      bio: entry.b || '',
      age,
      birth,
      occupation: kind === 'operator' ? `${entry.f} · ${entry.p}干员` : `${entry.f} · ${entry.arc || '剧情人物'}`,
      wish: kind === 'operator' ? '守护罗德岛与这片大地的明天' : '在泰拉的动荡浪潮中走完自己的路',
      score: Number(score.toFixed(2)),
      combinedRank,
      rarity,
      shareCode: encodeShareCode(id, age),
      mathBreakdown: {
        items,
        combinedRank,
        score: Number(score.toFixed(2)),
        includesLifespan: false,
        rRef: R_REF_RANK,
      },
    };
  }

  _synthesizeNpcExams(tier, rng) {
    const pools = {
      6: ['优良', '卓越', '卓越', '■■'],
      5: ['标准', '优良', '优良', '卓越'],
      4: ['普通', '标准', '标准', '优良'],
      3: ['缺陷', '普通', '普通', '标准'],
    };
    const pool = pools[tier] || pools[3];
    return EXAM_LABELS.map(() => pick(rng, pool));
  }

  _indexCanonicals() {
    for (const op of this.operators) {
      const id = this._assignDeterministicId(op.k);
      const card = this._computeCanonicalCard(op, 'operator', id);
      const record = { id, kind: 'operator', entry: op, card };
      this.canonicalById.set(id, record);
      this.canonicalByKey.set(op.k, record);
      this.opsByRarity[card.rarity].push(record);
    }
    for (const npc of this.npcs) {
      const id = this._assignDeterministicId(npc.k);
      const card = this._computeCanonicalCard(npc, 'npc', id);
      const record = { id, kind: 'npc', entry: npc, card };
      this.canonicalById.set(id, record);
      this.canonicalByKey.set(npc.k, record);
      this.npcsByRarity[card.rarity].push(record);
    }
    for (const entry of this.enemies) {
      const id = this._assignDeterministicId(entry.k);
      const card = this._computeCanonicalCard(entry, 'enemy', id);
      card.enemy = entry.enemy;
      card.occupation = `PRTS 敌情数据库 · ${entry.arc}`;
      card.wish = '——';
      const record = { id, kind: 'enemy', entry, card };
      this.canonicalById.set(id, record);
      this.canonicalByKey.set(entry.k, record);
      this.enemiesByRarity[card.rarity].push(record);
    }
  }

  /**
   * Deterministic person generator for ANY ID in [0, 1_000_000_000]
   * Same (id, age) ALWAYS yields the exact same card!
   */
  generatePersonById(id, ageOverride = null) {
    if (id === _K0_ID) {
      return this._buildAnomalyCard(ageOverride);
    }
    const canon = this.canonicalById.get(id);
    if (canon) {
      if (ageOverride != null && ageOverride !== canon.card.age) {
        return this._computeCanonicalCard(canon.entry, canon.kind, id, ageOverride);
      }
      return { ...canon.card };
    }

    // Procedural ordinary Terra citizen from 1,000,000,000 ID space
    const rng = createSeededPRNG(id);
    const birth = lookupBirthFromId(id);
    const age = ageOverride ?? randInt(rng, 16, 68);
    const region = pick(rng, TERRA_REGIONS);
    const races = REGION_RACES[region] || REGION_RACES['罗德岛'];
    const race = pick(rng, races);
    const gender = rng() < 0.5 ? '女' : '男';
    const infected = rng() < 0.24 ? '感染者' : '非感染者';
    const name = this._generateCitizenName(region, rng);
    const ageBand = age < 23 ? 'young' : (age < 46 ? 'prime' : 'senior');
    const occupation = pick(rng, OCCUPATIONS_BY_AGE[ageBand]);
    const wish = pick(rng, WISHES_BY_AGE[ageBand]);

    // Roll 6 physical exam ranks using heavy-tailed Pareto-like distribution over [1 .. 1,000,000,000]
    // Using U^1.18 yields realistic distribution where most citizens are N/R, and rare outliers reach SR/SSR/UR!
    const items = EXAM_LABELS.map((label) => {
      const u = Math.max(1e-9, rng());
      const rank = Math.max(1, Math.floor(Math.pow(u, 1.05) * POPULATION_SIZE));
      return { label, grade: rankToGrade(rank), rank, lnRank: Math.log(rank), kind: 'stat' };
    });

    // Roll 1 citizen talent
    const talentName = pick(rng, CITIZEN_TALENTS);
    const tRank = Math.max(1, Math.floor(Math.pow(Math.max(1e-9, rng()), 1.1) * POPULATION_SIZE));
    items.push({ label: `特质·${talentName}`, grade: rankToGrade(tRank), rank: tRank, lnRank: Math.log(tRank), kind: 'talent' });

    // Ordinary Terra citizens include simulated Originium stability / lifespan rank (just like 100bcards!)
    const lifeRank = Math.max(1, Math.floor(Math.pow(Math.max(1e-9, rng()), 1.0) * POPULATION_SIZE));
    items.push({ label: '源石耐受寿限', grade: rankToGrade(lifeRank), rank: lifeRank, lnRank: Math.log(lifeRank), kind: 'lifespan' });

    const combinedRank = computeGeometricMean(items.map((x) => x.rank));
    const score = mapRankToScore(combinedRank);
    const rarity = scoreToRarity(score);
    const exams = items.slice(0, 6).map((x) => x.grade);

    return {
      id,
      key: `cit_${id}`,
      kind: 'citizen',
      name,
      en: `TERRA-${String(id).padStart(10, '0')}`,
      star: rarity === 'UR' ? 6 : rarity === 'SSR' ? 6 : rarity === 'SR' ? 5 : rarity === 'R' ? 4 : 3,
      profession: '泰拉住民',
      region,
      faction: `${region}民间登记`,
      birthplace: region,
      race,
      gender,
      infected,
      arc: `泰拉历 ${birth.year} 年 ${birth.month} 月生`,
      exams,
      talents: [talentName],
      bio: `出生于${region}的${race}${infected === '感染者' ? '（矿石病感染者）' : ''}，现年 ${age} 岁，职业为${occupation}。心愿：${wish}。`,
      age,
      birth,
      occupation,
      wish,
      score: Number(score.toFixed(2)),
      combinedRank,
      rarity,
      shareCode: encodeShareCode(id, age),
      mathBreakdown: {
        items,
        combinedRank,
        score: Number(score.toFixed(2)),
        includesLifespan: true,
        rRef: R_REF_RANK,
      },
    };
  }

  _buildAnomalyCard(ageOverride = null) {
    const age = ageOverride ?? 0;
    const items = EXAM_LABELS.map((label) => ({
      label,
      grade: '■■',
      rank: 1,
      lnRank: 0,
      kind: 'stat',
    }));
    items.push({ label: '天赋·预言家协议', grade: '■■', rank: 1, lnRank: 0, kind: 'talent' });
    return {
      id: _K0_ID,
      key: _K0_DATA.k,
      kind: 'anomaly',
      name: _K0_DATA.n,
      en: _K0_DATA.en,
      star: 7,
      profession: _K0_DATA.p,
      region: _K0_DATA.r,
      faction: _K0_DATA.f,
      birthplace: _K0_DATA.bp,
      race: _K0_DATA.rc,
      gender: _K0_DATA.g,
      infected: _K0_DATA.inf,
      arc: 'LEVEL 8 // PRTS 最高机密',
      exams: _K0_DATA.ex,
      talents: _K0_DATA.t,
      bio: _K0_DATA.b,
      age,
      birth: { year: 0, month: 0 },
      occupation: '罗德岛制药战术总指挥官',
      wish: '带领罗德岛穿越源石与长夜的尽头',
      score: 199.99,
      combinedRank: 1,
      rarity: 'EX',
      shareCode: encodeShareCode(_K0_ID, age),
      mathBreakdown: {
        items,
        combinedRank: 1,
        score: 199.99,
        includesLifespan: false,
        rRef: R_REF_RANK,
      },
    };
  }

  _generateCitizenName(region, rng) {
    if (region === '炎国' || region === '龙门') {
      const fam = pick(rng, NAME_SYLLABLES[region]);
      const g1 = pick(rng, YAN_GIVEN);
      const g2 = rng() < 0.55 ? pick(rng, YAN_GIVEN) : '';
      return `${fam}${g1}${g2}`;
    }
    const firstPool = NAME_SYLLABLES[region] || NAME_SYLLABLES.default;
    const first = pick(rng, firstPool);
    if (rng() < 0.6) {
      return `${first}·${pick(rng, WESTERN_SURNAMES)}`;
    }
    return first;
  }

  /**
   * Open a single card from a given pack & player level.
   * Mirrors 100bcards.com two-stage gacha:
   *  Stage 1: Roll rarity tier from level- & pack-weighted table.
   *  Stage 2: Match an entity (Operator / Story NPC / Procedural Terra Citizen) matching tier + pack filters.
   */
  rollCard(level, packId = 'standard') {
    const pack = getPackById(packId);

    // Ultra-rare unadvertised anomaly roll (scaled gently with level / gold pack)
    const lvFactor = Math.min(10, 1 + (level - 1) * 0.09);
    const pAnomaly = pack.mode === 'gold' ? 0.00028 * lvFactor : 0.0000045 * lvFactor;
    if (Math.random() < pAnomaly) {
      return this._buildAnomalyCard();
    }

    // Stage 1: Roll rarity tier
    const weights = getWeightsByLevel(level, pack.mode, !!pack.rare);
    const tierIdx = weightedPickIndex(weights, Math.random());
    const targetRarity = RARITY_ORDER[tierIdx];

    // Stage 2: Decide entity source (Operator vs Story NPC vs Procedural Terra Citizen)
    // Canonical characters become increasingly dominant at higher tiers (like Historical Figures in 100bcards!)
    let opProb, npcProb;
    let enemyProb = 0;
    if (pack.mode === 'enemy') {
      opProb = 0;
      npcProb = 0;
      enemyProb = 0.93;
    } else if (pack.mode === 'npc') {
      opProb = 0.05;
      npcProb = targetRarity === 'N' ? 0.78 : 0.90;
    } else if (pack.mode === 'legend') {
      opProb = 0.65;
      npcProb = 0.35;
    } else if (pack.mode === 'codename') {
      opProb = 0.72;
      npcProb = 0.24;
    } else if (pack.mode === 'gold') {
      opProb = 0.68;
      npcProb = 0.27;
    } else if (pack.mode === 'senior') {
      opProb = targetRarity === 'UR' ? 0.66 : targetRarity === 'SSR' ? 0.64 : targetRarity === 'SR' ? 0.54 : 0.36;
      npcProb = targetRarity === 'UR' ? 0.28 : targetRarity === 'SSR' ? 0.28 : targetRarity === 'SR' ? 0.30 : 0.28;
    } else if (['region', 'race', 'infected'].includes(pack.mode)) {
      opProb = targetRarity === 'UR' ? 0.62 : targetRarity === 'SSR' ? 0.58 : targetRarity === 'SR' ? 0.45 : targetRarity === 'R' ? 0.28 : 0.10;
      npcProb = targetRarity === 'UR' ? 0.32 : targetRarity === 'SSR' ? 0.32 : targetRarity === 'SR' ? 0.36 : targetRarity === 'R' ? 0.34 : 0.22;
    } else {
      // Standard pack: ordinary citizens dominate N/R, Operators & NPCs shine at SR/SSR/UR
      opProb = targetRarity === 'UR' ? 0.62 : targetRarity === 'SSR' ? 0.58 : targetRarity === 'SR' ? 0.42 : targetRarity === 'R' ? 0.22 : 0.07;
      npcProb = targetRarity === 'UR' ? 0.30 : targetRarity === 'SSR' ? 0.30 : targetRarity === 'SR' ? 0.34 : targetRarity === 'R' ? 0.26 : 0.14;
      enemyProb = 0.06; // a small share of hostile units, taken from the citizen slice
    }

    const r = Math.random();
    if (r < opProb) {
      const picked = this._pickCanonical('operator', targetRarity, pack);
      if (picked) return { ...picked.card };
    } else if (r < opProb + npcProb) {
      const picked = this._pickCanonical('npc', targetRarity, pack);
      if (picked) return { ...picked.card };
    } else if (r < opProb + npcProb + enemyProb) {
      const picked = this._pickCanonical('enemy', targetRarity, pack);
      if (picked) return { ...picked.card };
    }

    // Fallback or procedural ordinary Terra citizen matching targetRarity and the pack's filters
    return this._sampleProceduralCitizen(targetRarity, pack);
  }

  _pickCanonical(kind, targetRarity, pack) {
    const map = kind === 'operator' ? this.opsByRarity : kind === 'enemy' ? this.enemiesByRarity : this.npcsByRarity;
    const matchFilter = (rec) => matchesPackFilter(rec.card, pack);

    // Try exact rarity first
    let pool = (map[targetRarity] || []).filter(matchFilter);
    if (pool.length) return pool[Math.floor(Math.random() * pool.length)];

    // Filtered packs (region / race / infection / codename) have small canonical pools, mostly high-tier;
    // borrowing a neighbouring rarity would inflate their odds, so leave it to a citizen of the exact rarity.
    if (FILTERED_MODES.includes(pack.mode)) return null;

    // Otherwise, if the exact rarity is empty, try an adjacent rarity
    const idx = RARITY_ORDER.indexOf(targetRarity);
    const minIdx = pack.rare ? 1 : 0; // rare packs never fall back to N
    const searchOrder = [idx - 1, idx + 1, idx - 2, idx + 2].filter((i) => i >= minIdx && i < RARITY_ORDER.length);
    for (const ni of searchOrder) {
      pool = (map[RARITY_ORDER[ni]] || []).filter(matchFilter);
      if (pool.length) {
        return pool[Math.floor(Math.random() * pool.length)];
      }
    }
    return null;
  }

  /**
   * Sample a real deterministic ID from [1..1,000,000,000] whose deterministic citizen matches targetRarity
   * (using fast rejection sampling for N/R/SR, and deterministic high-tier ID synthesis for rare SSR/UR citizens
   * so the card's ID still deterministically reproduces an authentic citizen).
   */
  _sampleProceduralCitizen(targetRarity, pack) {
    const filtered = !!(pack.filterRegion || pack.filterRace || pack.filterInfected);
    const baseTries = targetRarity === 'N' ? 40 : targetRarity === 'R' ? 90 : targetRarity === 'SR' ? 280 : 120;
    // race filters can match only ~2-4% of citizens, so give filtered packs more rejection tries
    const maxTries = filtered ? baseTries * 5 : baseTries;
    for (let i = 0; i < maxTries; i++) {
      const id = 1 + Math.floor(Math.random() * (POPULATION_SIZE - 1));
      if (this.canonicalById.has(id)) continue;
      const card = this.generatePersonById(id);
      if (card.rarity === targetRarity && matchesPackFilter(card, pack, { ignoreName: true })) {
        if (pack.mode === 'codename') conformCitizenToPack(card, pack);
        return card;
      }
    }

    // For ultra-rare procedural SSR/UR outliers (1 in 10,000+), pick a random citizen ID
    // and calibrate its rank vector cleanly to the target tier while keeping it transparently labeled!
    let baseId = 1 + Math.floor(Math.random() * (POPULATION_SIZE - 1));
    while (this.canonicalById.has(baseId)) baseId = (baseId + 31) % (POPULATION_SIZE - 1) + 1;
    const card = this.generatePersonById(baseId);
    conformCitizenToPack(card, pack);
    const targetMin = RARITY_THRESHOLDS[targetRarity];
    const targetMax = targetRarity === 'UR' ? 169.5 : targetMin + 18.5;
    const targetScore = targetMin + 1.2 + Math.random() * (targetMax - targetMin - 2.0);
    const targetCombined = targetScore >= 100
      ? R_REF_RANK / Math.pow(10, (targetScore - 100) / 10)
      : R_REF_RANK * 12;
    const factor = targetCombined / Math.max(1, card.combinedRank);

    card.mathBreakdown.items.forEach((it) => {
      it.rank = Math.max(1, it.rank * factor);
      it.lnRank = Math.log(it.rank);
      it.grade = rankToGrade(it.rank);
    });
    card.exams = card.mathBreakdown.items.slice(0, 6).map((x) => x.grade);
    card.combinedRank = computeGeometricMean(card.mathBreakdown.items.map((x) => x.rank));
    card.score = Number(mapRankToScore(card.combinedRank).toFixed(2));
    card.rarity = scoreToRarity(card.score);
    card.mathBreakdown.combinedRank = card.combinedRank;
    card.mathBreakdown.score = card.score;
    return card;
  }
}
