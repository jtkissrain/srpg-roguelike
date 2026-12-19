// ============================================================================
// Pure TypeScript Fixed 6-Chapter Story Campaign & Big-Map Battlefield Generator
// 9-Step Chapter Flow | 10 Procedural Big-Map Archetypes | Elite Affixes | Reinforcements
// ============================================================================

import type {
  ChapterCampaignState,
  ChapterStep,
  ClassDef,
  CustomDifficultyConfig,
  CustomStageDef,
  CustomStageEnemySpec,
  DifficultyLevel,
  EliteAffixId,
  GridCol,
  GridRow,
  MapFeature,
  MapTile,
  ReinforcementWave,
  ShopOffer,
  Squad,
  SquadAiRole,
  TacticalMapState,
  TerrainType,
  UnitInstance,
  VictoryReward,
} from './types';
import {
  classRegistry,
  equipmentRegistry,
  findStagesForChapterBattle,
  getCustomDifficultyConfig,
  relicRegistry,
} from './registries';
import { createUnitInstance, getSquadHpSummary } from './rosterManager';
import { SeededRNG } from './rng';

export interface DifficultyConfig {
  id: DifficultyLevel;
  name: string;
  englishName: string;
  description: string;
  enemyStatMult: number;
  postBattleHealPct: number;
  goldMult: number;
  levelOffset: number;
}

export const DIFFICULTY_CONFIGS: Record<DifficultyLevel, DifficultyConfig> = {
  standard: {
    id: 'standard',
    name: '标准战棋（推荐）',
    englishName: 'Standard',
    description: '均衡硬朗的日式战棋体验。中后期多军团合围、协同增援，战后自动回复 20% 生命。',
    enemyStatMult: 1.0,
    postBattleHealPct: 20,
    goldMult: 1.0,
    levelOffset: 0,
  },
  hardcore: {
    id: 'hardcore',
    name: '硬核铁誓（进阶）',
    englishName: 'Hardcore',
    description: '高强度指挥挑战。敌军属性 +15%、等级 +1、战后回血仅 10%（金币 +8%），考验多队协同与地形卡位。',
    enemyStatMult: 1.15,
    postBattleHealPct: 10,
    goldMult: 1.08,
    levelOffset: 1,
  },
  nightmare: {
    id: 'nightmare',
    name: '炼狱血月（极限）',
    englishName: 'Eclipse Nightmare',
    description: '最高挑战！敌军属性 +32%、等级 +2、额外敌军编队与精英双词缀，战后无自动回血（金币 +20%）。',
    enemyStatMult: 1.32,
    postBattleHealPct: 0,
    goldMult: 1.2,
    levelOffset: 2,
  },
};

export const TOTAL_CAMPAIGN_ACTS = 12;

export function createDefaultCustomDifficultyConfig(): CustomDifficultyConfig {
  return {
    enabled: false,
    xpMult: 1.0,
    goldMult: 1.0,
    globalEnemyHpMult: 1.0,
    enemyCarryoverFactor: 1.0,
    postBattleHealOverride: null,
    endlessStatGrowthPerAct: 0.14,
    endlessLevelStepPerAct: 6,
    chapters: {
      1: { statMult: 1.05, hpMult: 1.1, levelOffset: 0, squadCountDelta: 0, maxSquadSize: 4 },
      2: { statMult: 1.24, hpMult: 1.24, levelOffset: 0, squadCountDelta: 0, maxSquadSize: 4 },
      3: { statMult: 1.36, hpMult: 1.34, levelOffset: 0, squadCountDelta: 0, maxSquadSize: 5 },
      4: { statMult: 1.46, hpMult: 1.44, levelOffset: 0, squadCountDelta: 0, maxSquadSize: 6 },
      5: { statMult: 1.56, hpMult: 1.54, levelOffset: 0, squadCountDelta: 0, maxSquadSize: 6 },
      6: { statMult: 1.66, hpMult: 1.64, levelOffset: 0, squadCountDelta: 0, maxSquadSize: 7 },
      7: { statMult: 1.76, hpMult: 1.74, levelOffset: 0, squadCountDelta: 0, maxSquadSize: 7 },
      8: { statMult: 1.86, hpMult: 1.84, levelOffset: 0, squadCountDelta: 0, maxSquadSize: 8 },
      9: { statMult: 1.96, hpMult: 1.94, levelOffset: 0, squadCountDelta: 0, maxSquadSize: 8 },
      10: { statMult: 2.08, hpMult: 2.05, levelOffset: 0, squadCountDelta: 0, maxSquadSize: 9 },
      11: { statMult: 2.2, hpMult: 2.16, levelOffset: 0, squadCountDelta: 0, maxSquadSize: 9 },
      12: { statMult: 2.32, hpMult: 2.28, levelOffset: 0, squadCountDelta: 0, maxSquadSize: 9 },
    },
  };
}

export const CHAPTER_METADATA: Record<number, { name: string; subtitle: string; theme: string }> = {
  1: { name: '第一章 · 灰烬边境', subtitle: '集结铁誓八杰，收复灰烬双桥关隘', theme: 'ashfront' },
  2: { name: '第二章 · 枯骨荒原', subtitle: '穿越腐毒沼泽，破除白骨陵寝死灵阵', theme: 'marsh' },
  3: { name: '第三章 · 铁誓古堡', subtitle: '老兵晋升二阶，三桥强攻光复古堡', theme: 'citadel' },
  4: { name: '第四章 · 血月圣城', subtitle: '二阶大军会战圣城广场与大教堂', theme: 'cathedral' },
  5: { name: '第五章 · 日蚀深渊', subtitle: '雪岭要塞坚守合围，精锐纵横驰骋', theme: 'snow' },
  6: { name: '第六章 · 终末王座', subtitle: '封授铁誓大将军，击破血月双王开启北伐', theme: 'throne' },
  7: { name: '第七章 · 霜狼北境', subtitle: '挺进极北冰川，克复霜狼关解放北境联军', theme: 'snow' },
  8: { name: '第八章 · 铁炉山城', subtitle: '攻入群山熔炉，锻造神兵迈向三阶晋升', theme: 'citadel' },
  9: { name: '第九章 · 星港海峡', subtitle: '三阶统帅横扫千军，强渡星港双桥解海上之围', theme: 'ashfront' },
  10: { name: '第十章 · 永夜秘塔', subtitle: '踏破古老奥术尖塔，拔除血月秘术中枢', theme: 'cathedral' },
  11: { name: '第十一章 · 猩红王都外城', subtitle: '九宫大军合围王都三道城墙，总攻前夕决战', theme: 'citadel' },
  12: { name: '第十二章 · 晨曦圣殿终局', subtitle: '铁誓军团最终决战，迎来盛大和平与凯旋', theme: 'throne' },
};

export const ELITE_AFFIX_METADATA: Record<
  EliteAffixId,
  { id: EliteAffixId; name: string; description: string; color: string }
> = {
  frenzy: {
    id: 'frenzy',
    name: '狂暴战意',
    description: '敌军物攻/魔强 +18%，暴击率 +10%',
    color: '#f87171',
  },
  iron_wall: {
    id: 'iron_wall',
    name: '重甲铁壁',
    description: '敌军物防/魔抗 +22%',
    color: '#93c5fd',
  },
  regeneration: {
    id: 'regeneration',
    name: '不屈再生',
    description: '敌军生命上限 +12%，开战自带 3 回合再生',
    color: '#4ade80',
  },
  swift: {
    id: 'swift',
    name: '疾风强袭',
    description: '敌军速度 +22%，闪避 +8%',
    color: '#38bdf8',
  },
  reinforcement: {
    id: 'reinforcement',
    name: '后备增援',
    description: '第 3 回合将从侧翼涌入额外敌军增援小队',
    color: '#fbbf24',
  },
};

export type MapArchetypeId =
  | 'river_bridges'
  | 'highland_pass'
  | 'twin_forts'
  | 'dark_woods'
  | 'village_defense'
  | 'siege_breach'
  | 'canyon_ambush'
  | 'marsh_causeway'
  | 'frozen_ridge'
  | 'cathedral_courtyard';

export const MAP_ARCHETYPE_LABELS: Record<MapArchetypeId, string> = {
  river_bridges: '双桥河谷',
  highland_pass: '山脊隘口',
  twin_forts: '双堡防线',
  dark_woods: '黑松密林',
  village_defense: '边境村落',
  siege_breach: '石墙攻防',
  canyon_ambush: '峡谷伏击',
  marsh_causeway: '腐毒沼道',
  frozen_ridge: '霜寒雪岭',
  cathedral_courtyard: '古殿广场',
};

const CHAPTER_ARCHETYPES: Record<number, MapArchetypeId[]> = {
  1: ['village_defense', 'river_bridges', 'dark_woods', 'highland_pass', 'twin_forts'],
  2: ['marsh_causeway', 'dark_woods', 'river_bridges', 'canyon_ambush', 'village_defense'],
  3: ['twin_forts', 'siege_breach', 'river_bridges', 'highland_pass', 'village_defense'],
  4: ['cathedral_courtyard', 'siege_breach', 'twin_forts', 'village_defense', 'river_bridges'],
  5: ['frozen_ridge', 'canyon_ambush', 'highland_pass', 'siege_breach', 'marsh_causeway'],
  6: ['cathedral_courtyard', 'siege_breach', 'frozen_ridge', 'twin_forts', 'river_bridges'],
  7: ['frozen_ridge', 'highland_pass', 'twin_forts', 'canyon_ambush', 'village_defense'],
  8: ['siege_breach', 'canyon_ambush', 'twin_forts', 'highland_pass', 'dark_woods'],
  9: ['river_bridges', 'village_defense', 'twin_forts', 'marsh_causeway', 'siege_breach'],
  10: ['cathedral_courtyard', 'dark_woods', 'canyon_ambush', 'siege_breach', 'frozen_ridge'],
  11: ['siege_breach', 'twin_forts', 'cathedral_courtyard', 'river_bridges', 'highland_pass'],
  12: ['cathedral_courtyard', 'siege_breach', 'twin_forts', 'frozen_ridge', 'highland_pass'],
};

/**
 * 生成固定剧情章节 9 步进度：
 * 0: 小型战1 -> 1: 小型战2 -> 2: 整备(商店/营地二选一) -> 3: 精英战(带词缀)
 * -> 4: 铁誓祭坛 -> 5: 小型战3 -> 6: 小型战4 -> 7: 决战前整备(营地+商店) -> 8: 大型剧情战
 */
export function generateChapterCampaign(
  chapter: number,
  baseSeed: number
): ChapterCampaignState {
  const rng = new SeededRNG(baseSeed + chapter * 7919);
  const isEndless = chapter > TOTAL_CAMPAIGN_ACTS;
  const cycleChapter = ((chapter - 1) % TOTAL_CAMPAIGN_ACTS) + 1;
  const endlessCycle = Math.floor((chapter - 1) / TOTAL_CAMPAIGN_ACTS);
  const baseMeta = CHAPTER_METADATA[cycleChapter] ?? CHAPTER_METADATA[1];
  const meta = isEndless
    ? {
        name: `无尽第 ${chapter} 幕 · ${baseMeta.name.split('·')[1]?.trim() ?? '深渊裂隙'}（深渊 ${endlessCycle + 1} 阶）`,
        subtitle: `无尽深渊远征 · 三阶 Lv.60 突破、9 人满编史诗大会战与传说神装掉落`,
        theme: baseMeta.theme,
      }
    : baseMeta;

  const pool = [...(CHAPTER_ARCHETYPES[cycleChapter] ?? CHAPTER_ARCHETYPES[1])];
  const pickArchetype = (): MapArchetypeId => {
    const idx = rng.int(0, pool.length - 1);
    const chosen = pool[idx];
    if (pool.length > 1) pool.splice(idx, 1);
    return chosen;
  };

  const allAffixes: EliteAffixId[] = [
    'frenzy',
    'iron_wall',
    'regeneration',
    'swift',
    'reinforcement',
  ];
  const affixCount = chapter >= 9 ? 3 : chapter >= 3 ? 2 : 1;
  const eliteAffixes: EliteAffixId[] = [];
  const affixPool = [...allAffixes];
  for (let i = 0; i < affixCount && affixPool.length > 0; i++) {
    const idx = rng.int(0, affixPool.length - 1);
    eliteAffixes.push(affixPool.splice(idx, 1)[0]);
  }

  const storyStages = findStagesForChapterBattle(cycleChapter, 'story');
  const storyStage = storyStages[0];

  const arch1 = pickArchetype();
  const arch2 = pickArchetype();
  const archElite = pickArchetype();
  const arch3 = pickArchetype();
  const arch4 = pickArchetype();

  const steps: ChapterStep[] = [
    {
      id: `ch${chapter}_s0`,
      index: 0,
      chapter,
      type: 'skirmish',
      title: `前哨小战 · ${MAP_ARCHETYPE_LABELS[arch1]}`,
      subtitle: '中型战场（16×12）· 肃清敌方先遣巡逻队',
      cleared: false,
      seed: rng.int(10000, 999999),
      archetype: arch1,
    },
    {
      id: `ch${chapter}_s1`,
      index: 1,
      chapter,
      type: 'skirmish',
      title: `遭遇小战 · ${MAP_ARCHETYPE_LABELS[arch2]}`,
      subtitle: '中型战场（16×12）· 夺取沿途村落与补给道',
      cleared: false,
      seed: rng.int(10000, 999999),
      archetype: arch2,
    },
    {
      id: `ch${chapter}_s2`,
      index: 2,
      chapter,
      type: 'interlude_choice',
      title: '行军整备 · 营地 / 商会二选一',
      subtitle: '择一休整回血训练，或前往黑市招募佣兵与遗物',
      cleared: false,
      seed: rng.int(10000, 999999),
    },
    {
      id: `ch${chapter}_s3`,
      index: 3,
      chapter,
      type: 'elite',
      title: `精锐强敌 · ${MAP_ARCHETYPE_LABELS[archElite]}`,
      subtitle: `大型前哨（20×14）· 精英词缀：${eliteAffixes.map((a) => ELITE_AFFIX_METADATA[a].name).join(' + ')}`,
      cleared: false,
      seed: rng.int(10000, 999999),
      archetype: archElite,
      affixes: eliteAffixes,
    },
    {
      id: `ch${chapter}_s4`,
      index: 4,
      chapter,
      type: 'shrine',
      title: '铁誓英灵祭坛',
      subtitle: '任选一件古老遗物，或接受英灵祈福回血增经验',
      cleared: false,
      seed: rng.int(10000, 999999),
    },
    {
      id: `ch${chapter}_s5`,
      index: 5,
      chapter,
      type: 'event',
      title: '战地奇遇 · 命运抉择',
      subtitle: '行军途中遭遇暗黑中世纪随机事件，抉择奇遇机缘与丰厚军备',
      cleared: false,
      seed: rng.int(10000, 999999),
    },
    {
      id: `ch${chapter}_s6`,
      index: 6,
      chapter,
      type: 'skirmish',
      title: `侧翼扫荡 · ${MAP_ARCHETYPE_LABELS[arch3]}`,
      subtitle: '中型战场（16×12）· 剪除敌军外围羽翼',
      cleared: false,
      seed: rng.int(10000, 999999),
      archetype: arch3,
    },
    {
      id: `ch${chapter}_s7`,
      index: 7,
      chapter,
      type: 'skirmish',
      title: `前线突破 · ${MAP_ARCHETYPE_LABELS[arch4]}`,
      subtitle: '中型战场（16×12）· 打开通往本章要塞的通道',
      cleared: false,
      seed: rng.int(10000, 999999),
      archetype: arch4,
    },
    {
      id: `ch${chapter}_s8`,
      index: 8,
      chapter,
      type: 'interlude_full',
      title: '决战前总整备（营地 + 黑市）',
      subtitle: '全军免费补给休整，并逛完黑市商会再发起总攻',
      cleared: false,
      seed: rng.int(10000, 999999),
    },
    {
      id: `ch${chapter}_s9`,
      index: 9,
      chapter,
      type: 'story_battle',
      title: storyStage?.title ?? `第 ${chapter} 章决战`,
      subtitle: storyStage?.subtitle ?? '大型多队会战，收复本章核心要塞',
      cleared: false,
      seed: rng.int(10000, 999999),
      customStageId: storyStage?.id,
    },
  ];

  return {
    chapter,
    chapterName: meta.name,
    chapterSubtitle: meta.subtitle,
    steps,
    currentStepIndex: 0,
  };
}

const CHAR_TO_TERRAIN: Record<string, TerrainType> = {
  '.': 'plains',
  F: 'forest',
  H: 'hill',
  R: 'road',
  U: 'ruins',
  C: 'fort',
  W: 'water',
  M: 'mountain',
  B: 'bridge',
  V: 'village',
  K: 'stronghold',
  S: 'swamp',
  I: 'snow',
};

function applyDifficultyScalingToEnemyUnit(
  unit: UnitInstance,
  difficulty: DifficultyLevel,
  chapter: number,
  enemyRank: 'normal' | 'elite' | 'boss' = 'normal'
): UnitInstance {
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  const custom = getCustomDifficultyConfig();
  const chKey = Math.min(TOTAL_CAMPAIGN_ACTS, Math.max(1, chapter));
  const endlessDepth = Math.max(0, chapter - TOTAL_CAMPAIGN_ACTS);

  // Calibrated default scaling curves so:
  // - Normal enemies = ~2.0x-2.5x bare player power
  // - Elite enemies  = ~2.5x-3.5x bare player power
  // - Boss enemies   = ~3.5x-4.5x bare player power (requires 2-3 player squads coordinating!)
  const defaultChapterFactors: Record<number, { stat: number; hp: number }> = {
    1: { stat: 1.05, hp: 1.1 },
    2: { stat: 1.24, hp: 1.24 },
    3: { stat: 1.36, hp: 1.34 },
    4: { stat: 1.46, hp: 1.44 },
    5: { stat: 1.56, hp: 1.54 },
    6: { stat: 1.66, hp: 1.64 },
    7: { stat: 1.76, hp: 1.74 },
    8: { stat: 1.86, hp: 1.84 },
    9: { stat: 1.96, hp: 1.94 },
    10: { stat: 2.08, hp: 2.05 },
    11: { stat: 2.2, hp: 2.16 },
    12: { stat: 2.32, hp: 2.28 },
  };
  const defCh = defaultChapterFactors[chKey] ?? { stat: 1.65, hp: 1.65 };
  const defaultChapterFactor =
    chapter <= TOTAL_CAMPAIGN_ACTS
      ? defCh.stat
      : 2.32 + endlessDepth * (custom?.endlessStatGrowthPerAct ?? 0.14);

  const chapterFactor =
    custom && chapter <= TOTAL_CAMPAIGN_ACTS && custom.chapters[chKey]
      ? custom.chapters[chKey].statMult
      : custom && endlessDepth > 0
      ? (custom.chapters[TOTAL_CAMPAIGN_ACTS]?.statMult ?? 2.32) +
        endlessDepth * custom.endlessStatGrowthPerAct
      : defaultChapterFactor;

  const rankStatMult = enemyRank === 'boss' ? 1.72 : enemyRank === 'elite' ? 1.36 : 1.0;
  const rankHpMult = enemyRank === 'boss' ? 2.3 : enemyRank === 'elite' ? 1.58 : 1.0;

  const cls = classRegistry.get(unit.classId);
  if (!cls) return unit;

  // Simulated prior-tier promotion carryover for enemy Tier 2 / Tier 3 veterans!
  const carryFactor = custom ? custom.enemyCarryoverFactor : 1.0;
  let carryHp = 0;
  let carryAtk = 0;
  let carryMag = 0;
  let carryDef = 0;
  let carryRes = 0;
  let carrySpd = 0;
  if (carryFactor > 0 && cls.tier >= 2) {
    const simLevels = cls.tier === 2 ? 16 : 36;
    carryHp = Math.round(cls.growth.maxHp * simLevels * 0.58 * carryFactor);
    carryAtk = Math.round(cls.growth.atk * simLevels * 0.54 * carryFactor);
    carryMag = Math.round(cls.growth.mag * simLevels * 0.54 * carryFactor);
    carryDef = Math.round(cls.growth.def * simLevels * 0.5 * carryFactor);
    carryRes = Math.round(cls.growth.res * simLevels * 0.5 * carryFactor);
    carrySpd = Math.round(cls.growth.spd * simLevels * 0.44 * carryFactor);
  }

  const mult = cfg.enemyStatMult * chapterFactor * rankStatMult;
  const chHpMult =
    custom && custom.chapters[chKey]?.hpMult
      ? custom.chapters[chKey].hpMult!
      : chapter <= TOTAL_CAMPAIGN_ACTS
      ? defCh.hp
      : 1.95 + endlessDepth * 0.14;
  const globalHpMult = custom?.globalEnemyHpMult ? custom.globalEnemyHpMult : 1.0;
  const totalHpMult = Math.max(0.25, Math.min(100, chHpMult * globalHpMult * rankHpMult));

  const lvlBonus = Math.max(0, unit.level - 1);
  const tierScale = cls.tier === 1 ? 1.0 : cls.tier === 2 ? 0.68 : 0.56;
  const curAtk = cls.baseStats.atk + cls.growth.atk * tierScale * lvlBonus;
  const curMag = cls.baseStats.mag + cls.growth.mag * tierScale * lvlBonus;
  const curDef = cls.baseStats.def + cls.growth.def * tierScale * lvlBonus;
  const curRes = cls.baseStats.res + cls.growth.res * tierScale * lvlBonus;
  const curSpd = cls.baseStats.spd + cls.growth.spd * tierScale * lvlBonus;

  const baseHpWithCarry = unit.maxHp + carryHp;
  const targetHp = Math.max(25, Math.round(baseHpWithCarry * mult * totalHpMult));
  const hpDelta = targetHp - unit.maxHp;
  const atkDelta = Math.round((curAtk + carryAtk) * (mult - 1)) + carryAtk;
  const magDelta = Math.round((curMag + carryMag) * (mult - 1)) + carryMag;
  const defDelta = Math.round((curDef + carryDef) * (mult - 1) * 0.85) + carryDef;
  const resDelta = Math.round((curRes + carryRes) * (mult - 1) * 0.85) + carryRes;
  // Scale speed moderately when statMult > 1 so high-difficulty enemies can act instead of being wiped before moving!
  const spdScaleDelta = mult > 1 ? Math.min(45, Math.round(curSpd * Math.min(1.5, (mult - 1) * 0.22))) : 0;
  const spdDelta = carrySpd + spdScaleDelta;

  const nextMaxHp = Math.max(25, unit.maxHp + hpDelta);
  return {
    ...unit,
    maxHp: nextMaxHp,
    currentHp: nextMaxHp,
    bonusStats: {
      ...unit.bonusStats,
      maxHp: (unit.bonusStats?.maxHp ?? 0) + hpDelta,
      atk: (unit.bonusStats?.atk ?? 0) + atkDelta,
      mag: (unit.bonusStats?.mag ?? 0) + magDelta,
      def: (unit.bonusStats?.def ?? 0) + defDelta,
      res: (unit.bonusStats?.res ?? 0) + resDelta,
      spd: (unit.bonusStats?.spd ?? 0) + spdDelta,
    },
  };
}

function buildEnemySquadFromSpec(
  spec: CustomStageEnemySpec,
  idPrefix: string,
  chapter: number,
  difficulty: DifficultyLevel,
  seedOffset: number,
  battleType: 'skirmish' | 'elite' | 'story' = 'story'
): { squad: Squad; units: Record<string, UnitInstance> } {
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  const custom = getCustomDifficultyConfig();
  const chKey = Math.min(TOTAL_CAMPAIGN_ACTS, Math.max(1, chapter));
  const customLvlOffset = custom?.chapters[chKey]?.levelOffset ?? 0;
  const endlessDepth = Math.max(0, chapter - TOTAL_CAMPAIGN_ACTS);
  const endlessLvlAdd = endlessDepth * (custom?.endlessLevelStepPerAct ?? 6);
  const enemyRank: 'normal' | 'elite' | 'boss' = spec.isBoss
    ? 'boss'
    : battleType === 'elite'
    ? 'elite'
    : 'normal';
  const units: Record<string, UnitInstance> = {};
  const unitIds: string[] = [];

  spec.units.forEach((uSpec, uIdx) => {
    // Allow custom levelOffset / endless scaling to exceed normal tier level caps cleanly (e.g. Lv.15 + offset 20 = Lv.35!)
    const resolvedLv = Math.max(
      1,
      Math.min(250, uSpec.level + cfg.levelOffset + customLvlOffset + endlessLvlAdd)
    );
    const raw = createUnitInstance(uSpec.classId, resolvedLv, {
      id: `${idPrefix}_u${uIdx}`,
      name: uSpec.name,
      faction: 'enemy',
      row: uSpec.row,
      col: uSpec.col,
      seedIndex: seedOffset + uIdx * 3,
    });
    const scaled = applyDifficultyScalingToEnemyUnit(raw, difficulty, chapter, enemyRank);
    units[scaled.id] = scaled;
    unitIds.push(scaled.id);
  });

  const squad: Squad = {
    id: idPrefix,
    name: spec.squadName,
    faction: 'enemy',
    leaderUnitId: unitIds[0] ?? '',
    unitIds,
    mapX: spec.mapX,
    mapY: spec.mapY,
    homeX: spec.mapX,
    homeY: spec.mapY,
    aiRole: spec.aiRole ?? (spec.isBoss ? 'boss' : 'aggressive'),
    enemyRank,
    hasMoved: false,
    hasActed: false,
    morale: 100,
    bannerColor: spec.isBoss ? '#7f1d1d' : enemyRank === 'elite' ? '#6b1d1d' : '#4a1d1d',
  };

  return { squad, units };
}

/** Spawns a reinforcement wave cleanly onto unoccupied passable tiles near target coordinates */
export function spawnReinforcementWave(
  map: TacticalMapState,
  wave: ReinforcementWave,
  difficulty: DifficultyLevel,
  waveIdx: number,
  occupiedCoords: Set<string>
): { enemySquads: Squad[]; enemyUnits: Record<string, UnitInstance> } {
  const newSquads: Squad[] = [];
  const newUnits: Record<string, UnitInstance> = {};

  wave.enemies.forEach((spec, idx) => {
    // Find nearest unoccupied passable tile to spec.mapX, spec.mapY
    let sx = Math.max(0, Math.min(map.width - 1, spec.mapX));
    let sy = Math.max(0, Math.min(map.height - 1, spec.mapY));
    if (occupiedCoords.has(`${sx},${sy}`) || map.tiles[sy][sx].terrain === 'water' || map.tiles[sy][sx].terrain === 'mountain') {
      let found = false;
      for (let rad = 1; rad <= 4 && !found; rad++) {
        for (let dy = -rad; dy <= rad && !found; dy++) {
          for (let dx = -rad; dx <= rad && !found; dx++) {
            const nx = sx + dx;
            const ny = sy + dy;
            if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) continue;
            const t = map.tiles[ny][nx].terrain;
            if (t === 'water' || t === 'mountain') continue;
            if (!occupiedCoords.has(`${nx},${ny}`)) {
              sx = nx;
              sy = ny;
              found = true;
            }
          }
        }
      }
    }
    occupiedCoords.add(`${sx},${sy}`);
    const built = buildEnemySquadFromSpec(
      { ...spec, mapX: sx, mapY: sy },
      `reinf_${map.id}_w${waveIdx}_${idx}`,
      map.chapter,
      difficulty,
      waveIdx * 31 + idx * 11
    );
    newSquads.push(built.squad);
    Object.assign(newUnits, built.units);
  });

  return { enemySquads: newSquads, enemyUnits: newUnits };
}

/** Generates zero-timer interactive battlefield props: Treasure Chests, Ballista Towers, Enemy Barracks */
function generateMapFeatures(
  tiles: MapTile[][],
  width: number,
  height: number,
  chapter: number,
  battleType: 'skirmish' | 'elite' | 'story',
  occupied: Set<string>,
  seed: number
): MapFeature[] {
  const rng = new SeededRNG(seed + 5151);
  const features: MapFeature[] = [];
  const used = new Set<string>(occupied);

  const pickPassableTile = (
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    preferTerrains?: TerrainType[]
  ): { x: number; y: number } | null => {
    const candidates: Array<{ x: number; y: number; score: number }> = [];
    for (let y = Math.max(1, minY); y <= Math.min(height - 2, maxY); y++) {
      for (let x = Math.max(1, minX); x <= Math.min(width - 2, maxX); x++) {
        const key = `${x},${y}`;
        if (used.has(key)) continue;
        const t = tiles[y][x].terrain;
        if (t === 'water' || t === 'mountain' || t === 'stronghold' || t === 'village') continue;
        const score = preferTerrains?.includes(t) ? 10 : 1;
        candidates.push({ x, y, score });
      }
    }
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => b.score - a.score);
    const topSlice = candidates.slice(0, Math.max(1, Math.min(12, candidates.length)));
    const chosen = rng.pick(topSlice);
    used.add(`${chosen.x},${chosen.y}`);
    return { x: chosen.x, y: chosen.y };
  };

  // 1. Treasure Chests (1 on Skirmish, 2 on Elite/Story) on flanks/ruins/highlands!
  const chestCount = battleType === 'skirmish' ? 1 : 2;
  for (let i = 0; i < chestCount; i++) {
    const minY = i === 0 ? 1 : Math.floor(height * 0.55);
    const maxY = i === 0 ? Math.floor(height * 0.45) : height - 2;
    const pos = pickPassableTile(
      Math.floor(width * 0.3),
      Math.floor(width * 0.85),
      minY,
      maxY,
      ['ruins', 'forest', 'hill']
    );
    if (pos) {
      features.push({
        id: `feat_chest_${i}_${seed}`,
        type: 'treasure_chest',
        x: pos.x,
        y: pos.y,
        owner: 'neutral',
        opened: false,
        label: i === 0 ? '古代战地宝箱' : '军团秘藏铁箱',
      });
    }
  }

  // 2. Tactical Ballista / Catapult Tower (Elite, Story, or 55% Skirmish) on strategic hill/fort
  if (battleType !== 'skirmish' || rng.chance(55)) {
    const pos = pickPassableTile(
      Math.floor(width * 0.28),
      Math.floor(width * 0.58),
      2,
      height - 3,
      ['hill', 'fort', 'ruins']
    );
    if (pos) {
      features.push({
        id: `feat_ballista_${seed}`,
        type: 'ballista_tower',
        x: pos.x,
        y: pos.y,
        owner: 'neutral',
        usedThisTurn: false,
        label: '战地重弩炮台',
      });
    }
  }

  // 3. Enemy Forward Barracks (Ch.2+ Elite & Story, plus Endless Skirmish) — spawns patrol every 3 turns until captured!
  const barracksCount =
    chapter >= 5 && battleType === 'story'
      ? 2
      : (chapter >= 2 && battleType !== 'skirmish') || chapter >= 7
      ? 1
      : 0;
  for (let b = 0; b < barracksCount; b++) {
    const minY = b === 0 ? 1 : Math.floor(height * 0.55);
    const maxY = b === 0 ? Math.floor(height * 0.45) : height - 2;
    const pos = pickPassableTile(
      Math.floor(width * 0.65),
      width - 2,
      minY,
      maxY,
      ['fort', 'road', 'plains']
    );
    if (pos) {
      features.push({
        id: `feat_barracks_${b}_${seed}`,
        type: 'enemy_barracks',
        x: pos.x,
        y: pos.y,
        owner: 'enemy',
        destroyed: false,
        spawnInterval: 3,
        lastSpawnTurn: 1,
        label: '敌军前线兵营',
      });
    }
  }

  return features;
}

function buildEncounterFromCustomStage(
  stage: CustomStageDef,
  chapter: number,
  battleType: 'skirmish' | 'elite' | 'story',
  playerSquads: Squad[],
  difficulty: DifficultyLevel,
  affixes: EliteAffixId[] = []
): { map: TacticalMapState; deployedSquadPositions: Record<string, { x: number; y: number }> } {
  const tiles: MapTile[][] = [];
  for (let y = 0; y < stage.height; y++) {
    const row: MapTile[] = [];
    const line = stage.layout[y] ?? '.'.repeat(stage.width);
    for (let x = 0; x < stage.width; x++) {
      const ch = line[x] ?? '.';
      const terrain = CHAR_TO_TERRAIN[ch] ?? 'plains';
      const isStronghold = terrain === 'stronghold';
      const isVillage = terrain === 'village';
      const isFort = terrain === 'fort';
      row.push({
        x,
        y,
        terrain,
        isObjective: isStronghold && stage.objective === 'capture_stronghold',
        owner: isStronghold ? 'enemy' : isVillage ? 'neutral' : isFort ? (x < stage.width / 2 ? 'neutral' : 'enemy') : undefined,
        captureGold: isVillage ? 45 + chapter * 10 : undefined,
      });
    }
    tiles.push(row);
  }

  // Build deployment zones (at least 8 passable tiles on player's side)
  const deploymentZones: Array<{ x: number; y: number }> = [];
  const usedZone = new Set<string>();
  for (const sp of stage.playerSpawns) {
    if (sp.x >= 0 && sp.x < stage.width && sp.y >= 0 && sp.y < stage.height) {
      const key = `${sp.x},${sp.y}`;
      if (!usedZone.has(key)) {
        usedZone.add(key);
        deploymentZones.push({ x: sp.x, y: sp.y });
        tiles[sp.y][sp.x].isDeploymentZone = true;
      }
    }
  }
  const eligiblePlayerSquads = playerSquads.filter((s) => s.unitIds.length > 0);
  const minZones = Math.max(10, eligiblePlayerSquads.length + 2);
  for (let x = 1; x <= Math.min(6, stage.width - 2) && deploymentZones.length < minZones; x++) {
    for (let y = 1; y < stage.height - 1 && deploymentZones.length < minZones; y++) {
      const t = tiles[y][x].terrain;
      if (t === 'water' || t === 'mountain') continue;
      const key = `${x},${y}`;
      if (!usedZone.has(key)) {
        usedZone.add(key);
        deploymentZones.push({ x, y });
        tiles[y][x].isDeploymentZone = true;
      }
    }
  }

  const enemyUnits: Record<string, UnitInstance> = {};
  const enemySquads: Squad[] = [];
  let bossSquadId: string | undefined;

  stage.enemies.forEach((spec, idx) => {
    // In Story Battles, boss is 'boss', the last 1-2 inner-guard squads are 'elite', outer patrols are 'normal'
    const resolvedBattleType: 'skirmish' | 'elite' | 'story' =
      battleType === 'story' && !spec.isBoss && idx >= Math.max(1, stage.enemies.length - 3)
        ? 'elite'
        : battleType;
    const built = buildEnemySquadFromSpec(
      spec,
      `enemy_${stage.id}_${idx}`,
      chapter,
      difficulty,
      idx * 7 + 3,
      resolvedBattleType
    );
    if (spec.isBoss) bossSquadId = built.squad.id;
    enemySquads.push(built.squad);
    Object.assign(enemyUnits, built.units);
  });

  // Deploy ALL eligible player squads automatically (no artificial deployment cap!)
  const deployedSquadPositions: Record<string, { x: number; y: number }> = {};
  const initialDeployed = eligiblePlayerSquads;
  initialDeployed.forEach((sq, i) => {
    const sp = deploymentZones[i % deploymentZones.length] ?? { x: 1, y: 2 + i };
    deployedSquadPositions[sq.id] = { x: sp.x, y: sp.y };
  });

  const reinforcements: ReinforcementWave[] = (stage.reinforcements ?? []).map((w) => ({
    ...w,
    triggered: false,
  }));

  // Add flank reinforcement wave on Ch.2+ Elite templates or when 'reinforcement' affix is active!
  if ((affixes.includes('reinforcement') || (battleType === 'elite' && chapter >= 2)) && reinforcements.length === 0 && enemySquads.length > 0) {
    const templateSpec = stage.enemies[Math.min(1, stage.enemies.length - 1)];
    const templateSpec2 = stage.enemies[Math.min(2, stage.enemies.length - 1)];
    const waveEnemies: CustomStageEnemySpec[] = [
      {
        ...templateSpec,
        squadName: '东翼驰援突击队',
        isBoss: false,
        aiRole: 'flank',
        mapX: stage.width - 2,
        mapY: Math.max(2, Math.floor(stage.height * 0.3)),
      },
    ];
    if (chapter >= 3 || affixes.includes('reinforcement')) {
      waveEnemies.push({
        ...templateSpec2,
        squadName: '南翼驰援重兵营',
        isBoss: false,
        aiRole: 'aggressive',
        mapX: stage.width - 2,
        mapY: Math.min(stage.height - 3, Math.floor(stage.height * 0.72)),
      });
    }
    reinforcements.push({
      turn: 3,
      announcement: '敌军精锐增援部队从侧翼驿道杀入战场！',
      triggered: false,
      enemies: waveEnemies,
    });
  }

  const featureOccupied = new Set<string>([
    ...deploymentZones.map((z) => `${z.x},${z.y}`),
    ...enemySquads.map((e) => `${e.mapX},${e.mapY}`),
  ]);
  const features = generateMapFeatures(
    tiles,
    stage.width,
    stage.height,
    chapter,
    battleType,
    featureOccupied,
    stage.id.length * 997 + chapter * 31
  );

  return {
    map: {
      id: `map_${stage.id}_${Date.now().toString(36)}`,
      title: chapter > TOTAL_CAMPAIGN_ACTS ? `[无尽第${chapter}幕] ${stage.title}` : stage.title,
      subtitle: stage.subtitle,
      act: chapter,
      chapter,
      isEndless: chapter > TOTAL_CAMPAIGN_ACTS,
      battleType,
      nodeType: battleType === 'story' ? 'boss' : battleType,
      width: stage.width,
      height: stage.height,
      tiles,
      turn: 1,
      phase: 'deploy',
      objective: stage.objective,
      surviveTurnsTarget: stage.surviveTurnsTarget,
      bossSquadId,
      deploymentZones,
      affixes,
      reinforcements,
      features,
      enemySquads,
      enemyUnits,
      playerSquadsDeployed: initialDeployed.map((s) => s.id),
      battleLog: [
        `战前部署：${stage.title}（全军 ${initialDeployed.length} 支战团出战 · 敌军 ${enemySquads.length} 队 · 击破全敌即胜）`,
      ],
      isCustomStage: true,
      customRewardGold: stage.rewardGold,
    },
    deployedSquadPositions,
  };
}

/**
 * Big-Map Procedural Battlefield Generator (10 Distinct Archetypes + Endless Ch.7+!)
 */
export function generateChapterBattle(
  step: ChapterStep,
  playerSquads: Squad[],
  difficulty: DifficultyLevel = 'standard'
): { map: TacticalMapState; deployedSquadPositions: Record<string, { x: number; y: number }> } {
  const chapter = step.chapter;
  const cycleChapter = ((chapter - 1) % TOTAL_CAMPAIGN_ACTS) + 1;
  const battleType: 'skirmish' | 'elite' | 'story' =
    step.type === 'story_battle' ? 'story' : step.type === 'elite' ? 'elite' : 'skirmish';
  const rng = new SeededRNG(step.seed);
  const affixes = step.affixes ?? [];

  // 1. Story battles ALWAYS load curated big-map story stages (Endless cycles through them with scaled enemies!)
  const matchingTemplates = findStagesForChapterBattle(cycleChapter, battleType, step.customStageId);
  if (matchingTemplates.length > 0) {
    if (battleType === 'story' || step.customStageId || (chapter <= TOTAL_CAMPAIGN_ACTS && rng.chance(45))) {
      const picked = rng.pick(matchingTemplates);
      return buildEncounterFromCustomStage(
        picked,
        chapter,
        battleType,
        playerSquads,
        difficulty,
        affixes
      );
    }
  }

  // 2. Procedural Big-Map Generation (10 Archetypes)
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  const width = battleType === 'story' ? 24 : battleType === 'elite' ? 20 : 16;
  const height = battleType === 'story' ? 16 : battleType === 'elite' ? 14 : 12;

  const archetype: MapArchetypeId =
    (step.archetype as MapArchetypeId) ??
    rng.pick(CHAPTER_ARCHETYPES[cycleChapter] ?? CHAPTER_ARCHETYPES[1]);

  const baseTerrain: TerrainType = archetype === 'frozen_ridge' ? 'snow' : 'plains';
  const tiles: MapTile[][] = [];
  for (let y = 0; y < height; y++) {
    const row: MapTile[] = [];
    for (let x = 0; x < width; x++) {
      row.push({ x, y, terrain: baseTerrain });
    }
    tiles.push(row);
  }

  // Frame north & south edges with dramatic mountain ridges
  for (let x = 0; x < width; x++) {
    if (x < 2 || x >= width - 2 || rng.chance(70)) {
      tiles[0][x].terrain = 'mountain';
      tiles[height - 1][x].terrain = 'mountain';
    }
  }

  // Primary road network (2 lanes on large maps, 1 winding road on skirmish)
  const roadY1 = Math.max(2, Math.floor(height * 0.3));
  const roadY2 = Math.min(height - 3, Math.floor(height * 0.72));
  for (let x = 1; x < width - 1; x++) {
    tiles[roadY1][x].terrain = 'road';
    if (battleType !== 'skirmish' || archetype === 'river_bridges' || archetype === 'twin_forts') {
      tiles[roadY2][x].terrain = 'road';
    }
  }
  // Vertical connector roads
  const connX1 = 3;
  const connX2 = width - 4;
  for (let y = Math.min(roadY1, roadY2); y <= Math.max(roadY1, roadY2); y++) {
    tiles[y][connX1].terrain = 'road';
    tiles[y][connX2].terrain = 'road';
  }

  // Paint specific archetype landmarks
  if (archetype === 'river_bridges') {
    const riverX = Math.floor(width * 0.5);
    for (let y = 1; y < height - 1; y++) {
      tiles[y][riverX].terrain = y === roadY1 || y === roadY2 ? 'bridge' : 'water';
      if (width >= 20) {
        tiles[y][riverX + 1].terrain = y === roadY1 || y === roadY2 ? 'bridge' : 'water';
      }
    }
  } else if (archetype === 'highland_pass' || archetype === 'canyon_ambush') {
    for (let x = 4; x < width - 4; x++) {
      tiles[1][x].terrain = 'mountain';
      tiles[height - 2][x].terrain = 'mountain';
      if (tiles[2][x].terrain === baseTerrain) tiles[2][x].terrain = 'hill';
      if (tiles[height - 3][x].terrain === baseTerrain) tiles[height - 3][x].terrain = 'hill';
    }
    if (archetype === 'canyon_ambush') {
      const midX = Math.floor(width / 2);
      tiles[Math.floor(height / 2)][midX].terrain = 'ruins';
      tiles[Math.floor(height / 2)][midX - 1].terrain = 'hill';
      tiles[Math.floor(height / 2)][midX + 1].terrain = 'hill';
    }
  } else if (archetype === 'marsh_causeway') {
    for (let y = 2; y < height - 2; y++) {
      for (let x = 4; x < width - 4; x++) {
        if (tiles[y][x].terrain === baseTerrain && rng.chance(48)) {
          tiles[y][x].terrain = 'swamp';
        }
      }
    }
  } else if (archetype === 'dark_woods') {
    for (let y = 1; y < height - 1; y++) {
      for (let x = 3; x < width - 3; x++) {
        if (tiles[y][x].terrain === baseTerrain && rng.chance(42)) {
          tiles[y][x].terrain = 'forest';
        }
      }
    }
  } else if (archetype === 'siege_breach' || archetype === 'cathedral_courtyard') {
    const wallX = Math.floor(width * 0.62);
    for (let y = 1; y < height - 1; y++) {
      if (y !== roadY1 && y !== roadY2 && y !== Math.floor(height / 2)) {
        tiles[y][wallX].terrain = archetype === 'siege_breach' ? 'mountain' : 'ruins';
      } else {
        tiles[y][wallX].terrain = 'road';
      }
    }
    tiles[roadY1][wallX + 1].terrain = 'fort';
    tiles[roadY2][wallX + 1].terrain = 'fort';
  } else if (archetype === 'frozen_ridge') {
    for (let y = 1; y < height - 1; y++) {
      for (let x = 4; x < width - 4; x++) {
        if (tiles[y][x].terrain === 'snow' && rng.chance(24)) {
          tiles[y][x].terrain = rng.chance(55) ? 'hill' : 'forest';
        }
      }
    }
  }

  // Scatter complementary tactical cover
  for (let y = 1; y < height - 1; y++) {
    for (let x = 3; x < width - 3; x++) {
      if (tiles[y][x].terrain !== baseTerrain) continue;
      const roll = rng.next();
      if (roll < 0.14) tiles[y][x].terrain = 'forest';
      else if (roll < 0.22) tiles[y][x].terrain = 'hill';
      else if (roll < 0.28) tiles[y][x].terrain = 'ruins';
    }
  }

  // Place 2-3 capturable Villages & 2 Strategic Forts!
  const villageCount = battleType === 'skirmish' ? 2 : 3;
  for (let v = 0; v < villageCount; v++) {
    const vx = rng.int(4, width - 5);
    const vy = v % 2 === 0 ? rng.int(1, Math.floor(height / 2) - 1) : rng.int(Math.floor(height / 2) + 1, height - 2);
    if (tiles[vy][vx].terrain !== 'water' && tiles[vy][vx].terrain !== 'mountain') {
      tiles[vy][vx].terrain = 'village';
      tiles[vy][vx].owner = 'neutral';
      tiles[vy][vx].captureGold = 45 + chapter * 10;
    }
  }
  const fortX1 = Math.floor(width * 0.62);
  const fortY1 = roadY1;
  if (tiles[fortY1][fortX1].terrain !== 'water' && tiles[fortY1][fortX1].terrain !== 'mountain') {
    tiles[fortY1][fortX1].terrain = 'fort';
    tiles[fortY1][fortX1].owner = 'enemy';
  }
  if (battleType !== 'skirmish') {
    const fortY2 = roadY2;
    if (tiles[fortY2][fortX1].terrain !== 'water' && tiles[fortY2][fortX1].terrain !== 'mountain') {
      tiles[fortY2][fortX1].terrain = 'fort';
      tiles[fortY2][fortX1].owner = 'enemy';
    }
  }

  // Player Deployment Zones (West edge, x=1..4, enough slots for all player squads!)
  const eligiblePlayerSquads = playerSquads.filter((s) => s.unitIds.length > 0);
  const minZones = Math.max(10, eligiblePlayerSquads.length + 2);
  const deploymentZones: Array<{ x: number; y: number }> = [];
  const usedZone = new Set<string>();
  for (let x = 1; x <= 4 && deploymentZones.length < minZones; x++) {
    for (let y = 1; y < height - 1 && deploymentZones.length < minZones; y++) {
      const t = tiles[y][x].terrain;
      if (t === 'water' || t === 'mountain') continue;
      if ((x + y) % 2 === 0 || deploymentZones.length < minZones) {
        const key = `${x},${y}`;
        if (!usedZone.has(key)) {
          usedZone.add(key);
          deploymentZones.push({ x, y });
          tiles[y][x].isDeploymentZone = true;
        }
      }
    }
  }

  // Calibrated 12-Chapter + Endless (Ch.13+) Enemy Tier & Level Scaling:
  // Ch.1-3: T1 Lv.1->20 | Ch.4-7: T2 Lv.3->36 | Ch.8-12: T3 Lv.4->38 | Endless Ch.13+: T3 Lv.40->60+!
  const custom = getCustomDifficultyConfig();
  const chKey = Math.min(TOTAL_CAMPAIGN_ACTS, Math.max(1, chapter));
  const customLvlOffset = custom?.chapters[chKey]?.levelOffset ?? 0;
  const customSquadDelta = custom?.chapters[chKey]?.squadCountDelta ?? 0;
  const customMaxSize = custom?.chapters[chKey]?.maxSquadSize;
  const endlessDepth = Math.max(0, chapter - TOTAL_CAMPAIGN_ACTS);

  const maxTier: 1 | 2 | 3 =
    chapter >= 9
      ? 3
      : chapter === 8
      ? battleType === 'story' || battleType === 'elite'
        ? 3
        : 2
      : chapter === 7
      ? battleType === 'story'
        ? 3
        : 2
      : chapter >= 4
      ? 2
      : chapter === 3
      ? battleType === 'story' || (difficulty !== 'standard' && step.index >= 5)
        ? 2
        : 1
      : 1;

  const baseLevel =
    chapter === 1
      ? Math.min(8, 1 + Math.floor(step.index * 0.85))
      : chapter === 2
      ? Math.min(15, 8 + Math.floor(step.index * 0.85))
      : chapter === 3
      ? maxTier === 2
        ? Math.min(6, 2 + Math.floor(step.index * 0.5))
        : Math.min(20, 14 + Math.floor(step.index * 0.75))
      : chapter === 4
      ? Math.min(12, 3 + Math.floor(step.index * 1.0))
      : chapter === 5
      ? Math.min(20, 11 + Math.floor(step.index * 1.0))
      : chapter === 6
      ? Math.min(28, 19 + Math.floor(step.index * 1.0))
      : chapter === 7
      ? maxTier === 3
        ? Math.min(8, 2 + Math.floor(step.index * 0.7))
        : Math.min(36, 27 + Math.floor(step.index * 1.0))
      : chapter === 8
      ? maxTier === 3
        ? Math.min(12, 4 + Math.floor(step.index * 0.9))
        : Math.min(40, 33 + Math.floor(step.index * 0.8))
      : chapter <= 12
      ? Math.min(42, 8 + (chapter - 9) * 8 + Math.floor(step.index * 0.85))
      : Math.min(
          60,
          38 + endlessDepth * (custom?.endlessLevelStepPerAct ?? 6) + Math.floor(step.index * 0.9)
        );

  // Allow custom levelOffset to freely exceed tier cap (e.g., base 15 + offset 20 = actual Lv.35!)
  const enemyLevel = Math.max(1, Math.min(250, baseLevel + cfg.levelOffset + customLvlOffset));

  const allClasses = classRegistry.getAll();
  const buildPool = (roles: ClassDef['role'][]) => {
    const matching = allClasses.filter(
      (c) => roles.includes(c.role) && c.tier <= maxTier && !c.tags.includes('boss')
    );
    const highTier = matching.filter((c) => c.tier === maxTier);
    const preferred = highTier.length > 0 ? highTier : matching;
    const exclusive = preferred.filter((c) => c.enemyOnly);
    const shared = preferred.filter((c) => !c.enemyOnly);
    return { exclusive, shared, all: preferred };
  };
  const vanguardPools = buildPool(['vanguard']);
  const strikerCavPools = buildPool(['striker', 'cavalry']);
  const frontPools = buildPool(['vanguard', 'striker', 'cavalry']);
  const dpsBackPools = buildPool(['ranged', 'arcane']);
  const supportPools = buildPool(['support']);
  const backPools = buildPool(['ranged', 'arcane', 'support']);
  const pickFromPool = (pools: ReturnType<typeof buildPool>): ClassDef => {
    if (pools.exclusive.length > 0 && (pools.shared.length === 0 || rng.chance(72))) {
      return rng.pick(pools.exclusive);
    }
    if (pools.shared.length > 0) return rng.pick(pools.shared);
    return rng.pick(pools.all.length > 0 ? pools.all : allClasses);
  };

  // Multi-Squad Enemy Counts — Ch.1 gentle, Ch.2-12 progressive multi-squad armies, Endless up to 15 squads!
  const nightmareBonus = difficulty === 'nightmare' ? 1 : 0;
  const skirmishByChapter: Record<number, number> = {
    1: step.index === 0 ? 3 : 4,
    2: 5,
    3: 6,
    4: 7,
    5: 8,
    6: 8,
    7: 9,
    8: 9,
    9: 10,
    10: 10,
    11: 11,
    12: 11,
  };
  const eliteByChapter: Record<number, number> = {
    1: 5,
    2: 7,
    3: 8,
    4: 9,
    5: 10,
    6: 10,
    7: 11,
    8: 11,
    9: 12,
    10: 12,
    11: 13,
    12: 13,
  };
  const rawSquadCount =
    (battleType === 'elite'
      ? (eliteByChapter[chapter] ?? Math.min(15, 13 + Math.floor(endlessDepth * 0.5)))
      : (skirmishByChapter[chapter] ?? Math.min(13, 11 + Math.floor(endlessDepth * 0.5)))) +
    nightmareBonus +
    customSquadDelta;
  const squadCount = Math.max(2, Math.min(16, rawSquadCount));

  // Synchronized Squad Size Cap (supports up to 9-unit full 3x3 squads in Ch.10-12, Endless & Custom Difficulty!)
  const unitCountForSquad = (sIdx: number): number => {
    let baseSize: number;
    if (chapter === 1) {
      baseSize = step.index === 0 ? (sIdx === 0 ? 3 : 2) : Math.min(4, (battleType === 'elite' ? 3 : 2) + (sIdx < 2 ? 1 : 0));
    } else if (chapter === 2) {
      baseSize = Math.min(4, 3 + (sIdx < 3 || battleType === 'elite' ? 1 : 0));
    } else if (chapter === 3) {
      baseSize = Math.min(5, 4 + (battleType === 'elite' || sIdx < 2 ? 1 : 0));
    } else if (chapter === 4) {
      baseSize = Math.min(6, 4 + (sIdx < 3 || battleType === 'elite' ? 1 : 0) + (battleType === 'elite' && sIdx === 0 ? 1 : 0));
    } else if (chapter === 5) {
      baseSize = Math.min(6, 5 + (battleType === 'elite' || sIdx < 3 ? 1 : 0));
    } else if (chapter === 6) {
      baseSize = Math.min(7, 5 + (sIdx < 4 ? 1 : 0) + (battleType === 'elite' && sIdx < 2 ? 1 : 0));
    } else if (chapter === 7) {
      baseSize = Math.min(7, 6 + (battleType === 'elite' || sIdx < 3 ? 1 : 0));
    } else if (chapter === 8) {
      baseSize = Math.min(8, 6 + (sIdx < 4 ? 1 : 0) + (battleType === 'elite' && sIdx < 2 ? 1 : 0));
    } else if (chapter === 9) {
      baseSize = Math.min(8, 7 + (battleType === 'elite' || sIdx < 3 ? 1 : 0));
    } else if (chapter <= 12) {
      baseSize = Math.min(9, 7 + (sIdx < 4 ? 1 : 0) + (battleType === 'elite' || chapter >= 11 ? 1 : 0));
    } else {
      // Endless Ch.13+: full 8-9 unit 3x3 armies!
      baseSize = Math.min(9, 8 + (battleType === 'elite' || sIdx < 4 || endlessDepth >= 2 ? 1 : 0));
    }
    if (customMaxSize) {
      return Math.max(2, Math.min(9, Math.min(customMaxSize, baseSize + Math.max(0, customMaxSize - 6))));
    }
    return Math.max(2, Math.min(9, baseSize));
  };

  const enemySquads: Squad[] = [];
  const enemyUnits: Record<string, UnitInstance> = {};
  const occupiedEnemyPos = new Set<string>();
  const squadTitles = [
    '灰烬劫掠团',
    '白骨盾卫营',
    '黑鸦斥候队',
    '血月秘术营',
    '荒原狙杀连',
    '铁冠处刑营',
    '深渊重骑团',
    '猩红禁卫营',
    '永夜伏击队',
  ];
  const aiRoles: SquadAiRole[] = ['guard', 'aggressive', 'flank', 'aggressive', 'guard', 'flank', 'aggressive', 'flank', 'guard'];

  for (let s = 0; s < squadCount; s++) {
    const count = unitCountForSquad(s);
    const sqUnits: UnitInstance[] = [];
    const usedCells = new Set<string>();

    const procEnemyRank: 'normal' | 'elite' = battleType === 'elite' ? 'elite' : 'normal';
    const placeSlot = (preferredCols: GridCol[], pools: ReturnType<typeof buildPool>) => {
      const effectivePool = pools.all.length > 0 ? pools : frontPools;
      const cls = pickFromPool(effectivePool);
      const raw = createUnitInstance(cls.id, enemyLevel, {
        faction: 'enemy',
        seedIndex: rng.int(1, 300) + s * 13,
      });
      const scaled = applyDifficultyScalingToEnemyUnit(raw, difficulty, chapter, procEnemyRank);
      for (const c of preferredCols) {
        for (const r of [1, 0, 2] as GridRow[]) {
          const key = `${r},${c}`;
          if (!usedCells.has(key)) {
            usedCells.add(key);
            scaled.row = r;
            scaled.col = c;
            sqUnits.push(scaled);
            enemyUnits[scaled.id] = scaled;
            return;
          }
        }
      }
    };

    const frontNum = Math.ceil(count / 2);
    const backNum = count - frontNum;
    // Structured Enemy Squads from Ch.2+: guaranteed vanguard tank + striker/cavalry + healer/support + ranged/mage!
    if (chapter >= 2 && count >= 3) {
      placeSlot([2, 1], vanguardPools.all.length > 0 ? vanguardPools : frontPools);
      for (let f = 1; f < frontNum; f++) {
        placeSlot([2, 1], f === 1 && strikerCavPools.all.length > 0 ? strikerCavPools : frontPools);
      }
      if (backNum >= 2 && supportPools.all.length > 0) {
        placeSlot([0, 1], supportPools);
        for (let b = 1; b < backNum; b++) {
          placeSlot([0, 1], dpsBackPools.all.length > 0 ? dpsBackPools : backPools);
        }
      } else {
        for (let b = 0; b < backNum; b++) {
          placeSlot([0, 1], backPools);
        }
      }
    } else {
      for (let f = 0; f < frontNum; f++) placeSlot([2, 1], frontPools);
      for (let b = 0; b < backNum; b++) placeSlot([0, 1], backPools);
    }

    let ex = width - 2;
    let ey = Math.floor(height / 2);
    for (let tries = 0; tries < 80; tries++) {
      const cx = rng.int(Math.floor(width * 0.44), width - 2);
      const cy = rng.int(1, height - 2);
      const t = tiles[cy][cx].terrain;
      if (t !== 'water' && t !== 'mountain' && !occupiedEnemyPos.has(`${cx},${cy}`)) {
        ex = cx;
        ey = cy;
        break;
      }
    }
    occupiedEnemyPos.add(`${ex},${ey}`);

    enemySquads.push({
      id: `esquad_${step.id}_${s}`,
      name: `${squadTitles[(s + chapter) % squadTitles.length]} ${s + 1}号`,
      faction: 'enemy',
      leaderUnitId: sqUnits[0]?.id ?? '',
      unitIds: sqUnits.map((u) => u.id),
      mapX: ex,
      mapY: ey,
      homeX: ex,
      homeY: ey,
      aiRole: aiRoles[s % aiRoles.length],
      enemyRank: procEnemyRank,
      hasMoved: false,
      hasActed: false,
      morale: 100,
      bannerColor: battleType === 'elite' ? '#6b1d1d' : '#4a1d1d',
    });
  }

  // Mid-to-Late Game Tactical Reinforcements (Ch.2+ Elites & late Skirmishes, plus Elite 'reinforcement' affix)
  const reinforcements: ReinforcementWave[] = [];
  const makeReinfFromSquad = (
    srcSquad: Squad,
    squadName: string,
    aiRole: SquadAiRole,
    mapX: number,
    mapY: number
  ): CustomStageEnemySpec => ({
    squadName,
    aiRole,
    mapX,
    mapY,
    units: srcSquad.unitIds.map((uid) => {
      const u = enemyUnits[uid];
      return {
        classId: u.classId,
        level: enemyLevel,
        row: (u.row ?? 1) as GridRow,
        col: (u.col ?? 2) as GridCol,
      };
    }),
  });

  if (enemySquads.length > 0) {
    const sampleA = enemySquads[enemySquads.length - 1];
    const sampleB = enemySquads[Math.max(0, enemySquads.length - 2)];
    if (battleType === 'elite' && chapter >= 2) {
      const wave1Enemies: CustomStageEnemySpec[] = [
        makeReinfFromSquad(sampleA, '东翼驰援突击营', 'flank', width - 2, roadY1),
      ];
      if (chapter >= 3 || affixes.includes('reinforcement')) {
        wave1Enemies.push(
          makeReinfFromSquad(sampleB, '南翼驰援重兵营', 'aggressive', width - 2, roadY2)
        );
      }
      reinforcements.push({
        turn: 3,
        announcement: '敌军预备队从东侧驿道驰援合围！',
        triggered: false,
        enemies: wave1Enemies,
      });
      if (chapter >= 5) {
        reinforcements.push({
          turn: 5,
          announcement: '第二波血月精锐增援杀入战场！',
          triggered: false,
          enemies: [
            makeReinfFromSquad(sampleA, '二波增援铁骑团', 'flank', width - 2, Math.floor(height / 2)),
          ],
        });
      }
    } else if (affixes.includes('reinforcement')) {
      reinforcements.push({
        turn: 3,
        announcement: '精英词缀【后备增援】触发：敌军增援部队从东侧驿道驰援！',
        triggered: false,
        enemies: [makeReinfFromSquad(sampleA, '精英增援突击营', 'flank', width - 2, roadY1)],
      });
    } else if (battleType === 'skirmish' && chapter >= 2 && step.index >= 5) {
      reinforcements.push({
        turn: 3,
        announcement: '敌军巡逻援兵闻讯从东道赶来增援！',
        triggered: false,
        enemies: [makeReinfFromSquad(sampleA, '东道驰援巡逻队', 'flank', width - 2, roadY1)],
      });
    }
  }

  // Deploy ALL eligible non-empty player squads automatically
  const initialDeployed = eligiblePlayerSquads;
  const deployedSquadPositions: Record<string, { x: number; y: number }> = {};
  initialDeployed.forEach((sq, i) => {
    const sp = deploymentZones[i % deploymentZones.length] ?? { x: 1, y: 2 + i };
    deployedSquadPositions[sq.id] = { x: sp.x, y: sp.y };
  });

  const featureOccupied = new Set<string>([
    ...deploymentZones.map((z) => `${z.x},${z.y}`),
    ...enemySquads.map((e) => `${e.mapX},${e.mapY}`),
  ]);
  const features = generateMapFeatures(
    tiles,
    width,
    height,
    chapter,
    battleType,
    featureOccupied,
    step.seed
  );

  return {
    map: {
      id: `map_${step.id}_${step.seed}`,
      title: step.title,
      subtitle: `${MAP_ARCHETYPE_LABELS[archetype]}（${width}×${height}）· ${
        affixes.length > 0
          ? `精英词缀：${affixes.map((a) => ELITE_AFFIX_METADATA[a].name).join(' / ')}`
          : '全歼场上敌军即获胜，可探索宝箱、夺取弩炮台与摧毁敌军兵营'
      }`,
      act: chapter,
      chapter,
      isEndless: chapter > TOTAL_CAMPAIGN_ACTS,
      battleType,
      nodeType: battleType === 'story' ? 'boss' : battleType,
      width,
      height,
      tiles,
      turn: 1,
      phase: 'deploy',
      objective: 'rout',
      deploymentZones,
      affixes,
      reinforcements,
      features,
      enemySquads,
      enemyUnits,
      playerSquadsDeployed: initialDeployed.map((s) => s.id),
      battleLog: [
        `战前部署：${step.title}（${cfg.name} · 全军 ${initialDeployed.length} 队出战 · 敌军 ${enemySquads.length} 队）`,
      ],
      isCustomStage: false,
    },
    deployedSquadPositions,
  };
}

function pickWeightedRelicIds(
  rng: SeededRNG,
  chapter: number,
  isHigh: boolean,
  ownedRelicIds: readonly string[],
  count = 3
): string[] {
  const avail = relicRegistry.getAll().filter((r) => !ownedRelicIds.includes(r.id));
  if (avail.length === 0) return [];

  const weights: Record<'common' | 'rare' | 'legendary', number> =
    chapter >= 5
      ? isHigh
        ? { common: 0, rare: 35, legendary: 65 }
        : { common: 5, rare: 45, legendary: 50 }
      : chapter >= 4
      ? isHigh
        ? { common: 5, rare: 45, legendary: 50 }
        : { common: 15, rare: 50, legendary: 35 }
      : chapter === 3
      ? isHigh
        ? { common: 10, rare: 55, legendary: 35 }
        : { common: 30, rare: 55, legendary: 15 }
      : chapter === 2
      ? isHigh
        ? { common: 20, rare: 60, legendary: 20 }
        : { common: 50, rare: 42, legendary: 8 }
      : isHigh
      ? { common: 35, rare: 55, legendary: 10 }
      : { common: 70, rare: 25, legendary: 5 };

  const picked: string[] = [];
  const pool = [...avail];

  while (picked.length < count && pool.length > 0) {
    const totalW = pool.reduce((sum, r) => sum + Math.max(1, weights[r.rarity]), 0);
    let roll = rng.next() * totalW;
    let chosenIdx = 0;
    for (let i = 0; i < pool.length; i++) {
      roll -= Math.max(1, weights[pool[i].rarity]);
      if (roll <= 0) {
        chosenIdx = i;
        break;
      }
    }
    picked.push(pool[chosenIdx].id);
    pool.splice(chosenIdx, 1);
  }
  return picked;
}

export function pickWeightedEquipmentIds(
  rng: SeededRNG,
  chapter: number,
  isHigh: boolean,
  count = 3
): string[] {
  const all = equipmentRegistry.getAll();
  if (all.length === 0) return [];
  const weights: Record<'common' | 'rare' | 'legendary', number> =
    chapter >= 7
      ? { common: 0, rare: 35, legendary: 65 }
      : chapter >= 5
      ? isHigh
        ? { common: 5, rare: 45, legendary: 50 }
        : { common: 15, rare: 50, legendary: 35 }
      : chapter >= 3
      ? isHigh
        ? { common: 15, rare: 60, legendary: 25 }
        : { common: 35, rare: 55, legendary: 10 }
      : isHigh
      ? { common: 45, rare: 50, legendary: 5 }
      : { common: 75, rare: 23, legendary: 2 };

  const picked: string[] = [];
  const pool = [...all];
  while (picked.length < count && pool.length > 0) {
    const totalW = pool.reduce((sum, eq) => sum + Math.max(1, weights[eq.rarity]), 0);
    let roll = rng.next() * totalW;
    let chosenIdx = 0;
    for (let i = 0; i < pool.length; i++) {
      roll -= Math.max(1, weights[pool[i].rarity]);
      if (roll <= 0) {
        chosenIdx = i;
        break;
      }
    }
    picked.push(pool[chosenIdx].id);
    pool.splice(chosenIdx, 1);
  }
  return picked;
}

export function generateChapterVictoryReward(
  step: ChapterStep,
  ownedRelicIds: readonly string[],
  difficulty: DifficultyLevel = 'standard',
  playerMaxTier: 1 | 2 | 3 = 1,
  customRewardGold?: number,
  existingPlayerNames?: ReadonlySet<string>
): VictoryReward {
  const rng = new SeededRNG(step.seed + 4242);
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  const custom = getCustomDifficultyConfig();
  const chapter = step.chapter;
  const isStory = step.type === 'story_battle';
  const isElite = step.type === 'elite';

  const baseGold =
    customRewardGold
      ? Math.round(customRewardGold * 0.72)
      : isStory
      ? 150 + chapter * 45
      : isElite
      ? 100 + chapter * 28
      : 65 + chapter * 18;
  const gold = Math.round(baseGold * cfg.goldMult * (custom?.goldMult ?? 1.0));

  // Calibrated 12-Chapter + Endless XP curve matching Tier-scaled XP thresholds (T1=90+24L, T2=240+34L, T3=420+48L):
  // - Ch.1..Ch.3 end -> T1 Lv.20 (Promote to T2 Lv.1!)
  // - Ch.4 Step 7 (before Ch.4 finale) -> T2 Lv.5~6!
  // - Ch.5..Ch.8 -> T2 Lv.10..40 (Promote to T3 around Ch.8-9!)
  // - Ch.9..Ch.12 -> T3 Lv.1..35 -> Endless Ch.13+ climb to T3 Lv.60!
  const baseXp =
    chapter <= 3
      ? (isStory ? 280 : isElite ? 225 : 185) + (chapter - 1) * 48
      : chapter === 4
      ? isStory
        ? 360
        : isElite
        ? 295
        : 245
      : chapter <= 12
      ? (isStory ? 410 : isElite ? 335 : 280) + (chapter - 5) * 45
      : (isStory ? 750 : isElite ? 620 : 520) + (chapter - 13) * 65;
  const xpPerUnit = baseXp;

  const unlockTier3 = playerMaxTier >= 3 || chapter >= 8;
  const unlockTier2 =
    unlockTier3 ||
    playerMaxTier >= 2 ||
    chapter >= 4 ||
    (chapter === 3 && step.index >= 6);

  const playable = classRegistry.getAll().filter((c) => !c.enemyOnly);
  const t1 = playable.filter((c) => c.tier === 1);
  const t2 = playable.filter((c) => c.tier === 2);
  const t3 = playable.filter((c) => c.tier === 3);

  const pickedClasses: ClassDef[] = [];
  const usedIds = new Set<string>();
  const pickUnique = (pool: ClassDef[]) => {
    const avail = pool.filter((c) => !usedIds.has(c.id));
    if (avail.length === 0) return;
    const chosen = rng.pick(avail);
    usedIds.add(chosen.id);
    pickedClasses.push(chosen);
  };

  if (unlockTier3) {
    pickUnique(t3);
    pickUnique(chapter >= 9 || isStory ? t3 : t2);
    pickUnique(chapter >= 11 ? t3 : t2.length > 0 ? t2 : t3);
  } else if (unlockTier2) {
    pickUnique(t2);
    pickUnique(chapter >= 4 || isStory ? t2 : t1);
    pickUnique(chapter >= 5 ? t2 : t1);
  } else {
    for (let i = 0; i < 3; i++) pickUnique(t1);
  }

  const usedNames = new Set<string>(existingPlayerNames ?? []);
  const recruitChoices = pickedClasses.map((cls, i) => {
    const startLvl =
      cls.tier === 3
        ? Math.min(42, Math.max(1, (chapter - 8) * 6 + Math.floor(step.index / 2) + 1))
        : cls.tier === 2
        ? Math.min(34, Math.max(1, (chapter - 4) * 7 + Math.floor(step.index * 0.9) + 1))
        : Math.min(18, Math.max(1, (chapter - 1) * 6 + Math.floor(step.index * 0.7) + 1));
    const unit = createUnitInstance(cls.id, startLvl, {
      faction: 'player',
      seedIndex: rng.int(1, 500) + i * 7,
      usedNames,
    });
    usedNames.add(unit.name);
    return unit;
  });

  // Drop relics on Elite, Story Battles, and late-chapter skirmish #4 (index === 6)
  let relicChoices: string[] = [];
  if (isElite || isStory || step.index === 6) {
    relicChoices = pickWeightedRelicIds(rng, chapter, isElite || isStory, ownedRelicIds, 3);
  }

  // Drop personal Equipment on Elite, Story, and skirmish #2 / #3 (index === 1 or 5)
  let equipmentChoices: string[] = [];
  if (isElite || isStory || step.index === 1 || step.index === 5) {
    equipmentChoices = pickWeightedEquipmentIds(rng, chapter, isElite || isStory, 3);
  }

  return {
    gold,
    xpPerUnit,
    recruitChoices,
    relicChoices,
    equipmentChoices,
    claimedRecruit: false,
    claimedRelic: relicChoices.length === 0,
    claimedEquipment: equipmentChoices.length === 0,
    isActBoss: isStory,
    isEndlessChapter: chapter > TOTAL_CAMPAIGN_ACTS,
  };
}

export function generateShopOffers(
  chapter: number,
  seed: number,
  ownedRelicIds: readonly string[],
  stepIndex = 2,
  playerMaxTier: 1 | 2 | 3 = 1,
  existingPlayerNames?: ReadonlySet<string>
): ShopOffer[] {
  const rng = new SeededRNG(seed + 888);
  const offers: ShopOffer[] = [];

  const unlockTier3 = playerMaxTier >= 3 || chapter >= 8;
  const unlockTier2 = unlockTier3 || playerMaxTier >= 2 || chapter >= 4 || (chapter === 3 && stepIndex >= 6);

  const playable = classRegistry.getAll().filter((c) => !c.enemyOnly);
  const t1 = playable.filter((c) => c.tier === 1);
  const t2 = playable.filter((c) => c.tier === 2);
  const t3 = playable.filter((c) => c.tier === 3);

  const pickedClasses: ClassDef[] = [];
  const usedIds = new Set<string>();
  const pickUnique = (pool: ClassDef[]) => {
    const avail = pool.filter((c) => !usedIds.has(c.id));
    if (avail.length === 0) return;
    const chosen = rng.pick(avail);
    usedIds.add(chosen.id);
    pickedClasses.push(chosen);
  };

  if (unlockTier3) {
    pickUnique(t3);
    pickUnique(chapter >= 9 ? t3 : t2);
    pickUnique(chapter >= 11 ? t3 : t2);
  } else if (unlockTier2) {
    pickUnique(t2);
    pickUnique(chapter >= 4 ? t2 : t1);
    pickUnique(chapter >= 5 ? t2 : t1);
  } else {
    for (let i = 0; i < 3; i++) pickUnique(t1);
  }

  const usedNames = new Set<string>(existingPlayerNames ?? []);
  pickedClasses.forEach((cls, idx) => {
    const startLvl =
      cls.tier === 3
        ? Math.min(42, Math.max(1, (chapter - 8) * 6 + Math.floor(stepIndex / 2) + 1))
        : cls.tier === 2
        ? Math.min(34, Math.max(1, (chapter - 4) * 7 + Math.floor(stepIndex * 0.9) + 1))
        : Math.min(18, Math.max(1, (chapter - 1) * 6 + Math.floor(stepIndex * 0.7) + 1));
    const unit = createUnitInstance(cls.id, startLvl, {
      faction: 'player',
      seedIndex: rng.int(1, 500) + idx * 7,
      usedNames,
    });
    usedNames.add(unit.name);
    offers.push({
      id: `shop_unit_${idx}`,
      kind: 'unit',
      price: cls.recruitCost + Math.min(80, (chapter - 1) * 8),
      purchased: false,
      unit,
    });
  });

  // 3 Relic offers
  const relicIdsPicked = pickWeightedRelicIds(rng, chapter, stepIndex >= 7, ownedRelicIds, 3);
  relicIdsPicked.forEach((rId, idx) => {
    const relic = relicRegistry.get(rId);
    if (!relic) return;
    offers.push({
      id: `shop_relic_${idx}`,
      kind: 'relic',
      price: relic.rarity === 'legendary' ? 165 : relic.rarity === 'rare' ? 110 : 70,
      purchased: false,
      relicId: relic.id,
    });
  });

  // 3 Personal Equipment offers!
  const eqIdsPicked = pickWeightedEquipmentIds(rng, chapter, stepIndex >= 7, 3);
  eqIdsPicked.forEach((eqId, idx) => {
    const eq = equipmentRegistry.get(eqId);
    if (!eq) return;
    offers.push({
      id: `shop_equip_${idx}`,
      kind: 'equipment',
      price: eq.price,
      purchased: false,
      equipmentDefId: eq.id,
    });
  });

  return offers;
}

export function getAliveSquadCount(
  squads: Squad[],
  unitsById: Record<string, UnitInstance>
): number {
  return squads.filter((sq) => getSquadHpSummary(sq, unitsById).aliveCount > 0).length;
}
