// ============================================================================
// Campaign Feats & Army Milestones (18 Trackable Challenges with Live Rewards)
// ============================================================================

import type {
  EquipmentInstance,
  FeatDef,
  RunStats,
  Squad,
  UnitInstance,
} from '../engine/types';
import { classRegistry } from '../engine/registries';

export const ALL_FEATS: FeatDef[] = [
  // Combat Feats
  {
    id: 'feat_first_blood',
    title: '铁誓初捷',
    description: '赢得本局第 1 场大地图战役胜利。',
    category: 'combat',
    rewardGold: 60,
  },
  {
    id: 'feat_veteran_commander',
    title: '百战统帅',
    description: '本局累计赢得 12 场战役胜利。',
    category: 'combat',
    rewardGold: 150,
    rewardXp: 120,
  },
  {
    id: 'feat_war_legend',
    title: '东境不败神话',
    description: '本局累计赢得 25 场战役胜利。',
    category: 'combat',
    rewardGold: 260,
    rewardEquipmentRarity: 'legendary',
  },
  {
    id: 'feat_heavy_strike_1500',
    title: '破阵雷霆',
    description: '单次 3×3 接战中，我方累计输出超过 1,500 点伤害。',
    category: 'combat',
    rewardGold: 110,
  },
  {
    id: 'feat_heavy_strike_4000',
    title: '天崩地裂',
    description: '单次 3×3 接战中，我方累计输出超过 4,000 点伤害。',
    category: 'combat',
    rewardGold: 220,
    rewardEquipmentRarity: 'legendary',
  },
  {
    id: 'feat_siege_artillery',
    title: '攻城弩炮大师',
    description: '使用占领的攻城弩炮台齐射累计击溃至少 3 名敌兵。',
    category: 'combat',
    rewardGold: 120,
    rewardEquipmentRarity: 'rare',
  },

  // Army Building Feats
  {
    id: 'feat_first_tier2',
    title: '初入高阶',
    description: '军团中拥有至少 1 名 2 阶职业成员。',
    category: 'army',
    rewardGold: 120,
    rewardXp: 100,
  },
  {
    id: 'feat_six_tier2',
    title: '精锐铁军',
    description: '军团中拥有至少 6 名 2 阶或 3 阶成员。',
    category: 'army',
    rewardGold: 180,
    rewardEquipmentRarity: 'rare',
  },
  {
    id: 'feat_first_tier3',
    title: '三阶宗师降世',
    description: '军团中诞生首位 3 阶终极职业强者。',
    category: 'army',
    rewardGold: 280,
    rewardEquipmentRarity: 'legendary',
  },
  {
    id: 'feat_four_squads',
    title: '多路并进',
    description: '同时编成至少 4 支有效远征战团。',
    category: 'army',
    rewardGold: 100,
  },
  {
    id: 'feat_full_nine_squad',
    title: '九宫满编大将军',
    description: '封授【铁誓大将军】并组建 1 支 9 人满编战团！',
    category: 'army',
    rewardGold: 260,
    rewardEquipmentRarity: 'legendary',
  },
  {
    id: 'feat_doctrine_max',
    title: '阵法宗师',
    description: '将任意 1 支战团的战团阵法升至最高级 Lv.3。',
    category: 'army',
    rewardGold: 140,
    rewardXp: 100,
  },

  // Exploration & Forging Feats
  {
    id: 'feat_chest_hunter',
    title: '战地寻宝者',
    description: '在大地图上累计开启至少 4 个战地宝箱。',
    category: 'exploration',
    rewardGold: 130,
    rewardEquipmentRarity: 'rare',
  },
  {
    id: 'feat_barracks_breaker',
    title: '捣毁敌巢',
    description: '在大地图上累计摧毁至少 3 座敌军兵营。',
    category: 'exploration',
    rewardGold: 160,
    rewardEquipmentRarity: 'rare',
  },
  {
    id: 'feat_relic_collector',
    title: '圣物收藏家',
    description: '本局累计收集至少 12 件不同遗物。',
    category: 'exploration',
    rewardGold: 180,
    rewardXp: 130,
  },
  {
    id: 'feat_blacksmith_master',
    title: '神兵锻造师',
    description: '在军械库将任意一件武器或饰品精炼强化至 +3 以上。',
    category: 'exploration',
    rewardGold: 150,
    rewardEquipmentRarity: 'rare',
  },
  {
    id: 'feat_event_traveler',
    title: '见闻广博',
    description: '完成至少 3 次战地奇遇事件抉择。',
    category: 'exploration',
    rewardGold: 120,
    rewardXp: 110,
  },

  // Endless Abyss Feat
  {
    id: 'feat_enter_endless',
    title: '踏入无尽深渊',
    description: '通关第 12 幕主线并踏入第 13 幕及以上的无尽深渊远征！',
    category: 'endless',
    rewardGold: 350,
    rewardEquipmentRarity: 'legendary',
  },
];

export function createEmptyRunStats(): RunStats {
  return {
    battlesWon: 0,
    barracksDestroyed: 0,
    chestsOpened: 0,
    ballistaKills: 0,
    eventsResolved: 0,
    equipmentForged: 0,
    maxForgeLevel: 0,
    maxSingleBattleDmg: 0,
  };
}

export interface FeatEvaluationContext {
  act: number;
  isEndlessMode: boolean;
  units: Record<string, UnitInstance>;
  squads: Squad[];
  relicIds: string[];
  equipmentInventory: Record<string, EquipmentInstance>;
  runStats: RunStats;
}

export function evaluateFeatProgress(
  feat: FeatDef,
  ctx: FeatEvaluationContext
): { current: number; target: number; completed: boolean } {
  const unitList = Object.values(ctx.units);
  const tier2Plus = unitList.filter((u) => (classRegistry.get(u.classId)?.tier ?? 1) >= 2).length;
  const tier3Count = unitList.filter((u) => (classRegistry.get(u.classId)?.tier ?? 1) >= 3).length;
  const activeSquads = ctx.squads.filter((s) => s.unitIds.length > 0);
  const maxSquadSize = activeSquads.reduce((m, s) => Math.max(m, s.unitIds.length), 0);
  const hasMaxDoc = activeSquads.some((s) => (s.doctrineLevel ?? 1) >= 3);
  const maxEnh = Math.max(
    ctx.runStats.maxForgeLevel,
    ...Object.values(ctx.equipmentInventory).map((e) => e.enhanceLevel ?? 0),
    0
  );

  let current = 0;
  let target = 1;

  switch (feat.id) {
    case 'feat_first_blood':
      current = ctx.runStats.battlesWon;
      target = 1;
      break;
    case 'feat_veteran_commander':
      current = ctx.runStats.battlesWon;
      target = 12;
      break;
    case 'feat_war_legend':
      current = ctx.runStats.battlesWon;
      target = 25;
      break;
    case 'feat_heavy_strike_1500':
      current = ctx.runStats.maxSingleBattleDmg;
      target = 1500;
      break;
    case 'feat_heavy_strike_4000':
      current = ctx.runStats.maxSingleBattleDmg;
      target = 4000;
      break;
    case 'feat_siege_artillery':
      current = ctx.runStats.ballistaKills;
      target = 3;
      break;
    case 'feat_first_tier2':
      current = tier2Plus;
      target = 1;
      break;
    case 'feat_six_tier2':
      current = tier2Plus;
      target = 6;
      break;
    case 'feat_first_tier3':
      current = tier3Count;
      target = 1;
      break;
    case 'feat_four_squads':
      current = activeSquads.length;
      target = 4;
      break;
    case 'feat_full_nine_squad':
      current = maxSquadSize;
      target = 9;
      break;
    case 'feat_doctrine_max':
      current = hasMaxDoc ? 1 : 0;
      target = 1;
      break;
    case 'feat_chest_hunter':
      current = ctx.runStats.chestsOpened;
      target = 4;
      break;
    case 'feat_barracks_breaker':
      current = ctx.runStats.barracksDestroyed;
      target = 3;
      break;
    case 'feat_relic_collector':
      current = ctx.relicIds.length;
      target = 12;
      break;
    case 'feat_blacksmith_master':
      current = maxEnh;
      target = 3;
      break;
    case 'feat_event_traveler':
      current = ctx.runStats.eventsResolved;
      target = 3;
      break;
    case 'feat_enter_endless':
      current = ctx.isEndlessMode || ctx.act > 12 ? 1 : 0;
      target = 1;
      break;
  }

  return { current: Math.min(current, target), target, completed: current >= target };
}
