// ============================================================================
// Squad Doctrines / Tactical Formations (8 Upgradeable SRPG Doctrines, Lv.1..3)
// ============================================================================

import type { SquadDoctrineDef } from '../engine/types';

export const ALL_DOCTRINES: SquadDoctrineDef[] = [
  {
    id: 'turtle_phalanx',
    name: '铁壁龟甲阵',
    englishName: 'Iron Phalanx',
    description: '重装盾墙阵型，大幅提升全队物防、魔抗与整体免伤，适合正面死守隘口。',
    upgradeCosts: [90, 180],
    levels: [
      { summary: '双防 +12%，受到伤害 -6%', defResPct: 12, damageReductionPct: 6 },
      { summary: '双防 +20%，受到伤害 -11%', defResPct: 20, damageReductionPct: 11 },
      { summary: '双防 +30%，受到伤害 -16%', defResPct: 30, damageReductionPct: 16 },
    ],
  },
  {
    id: 'wedge_charge',
    name: '锋矢突击阵',
    englishName: 'Wedge Charge',
    description: '锥形骑步突击阵，强化物理穿透与大地图突进机动，撕裂敌军防线。',
    upgradeCosts: [90, 180],
    levels: [
      { summary: '物攻 +12%，大地图移动 +1', atkPct: 12, moveRangeBonus: 1 },
      { summary: '物攻 +20%，暴击 +6%，大地图移动 +1', atkPct: 20, critBonus: 6, moveRangeBonus: 1 },
      { summary: '物攻 +28%，暴击 +12%，大地图移动 +2', atkPct: 28, critBonus: 12, moveRangeBonus: 2 },
    ],
  },
  {
    id: 'echelon_volley',
    name: '雁行齐射阵',
    englishName: 'Echelon Volley',
    description: '梯次纵深火力阵，显著强化暴击率与远程火力覆盖，实现超视距点杀。',
    upgradeCosts: [90, 180],
    levels: [
      { summary: '物攻 +8%，暴击 +10%，有远程时射程 +1', atkPct: 8, critBonus: 10, rangedRangeBonus: 1 },
      { summary: '物攻 +15%，暴击 +16%，有远程时射程 +1', atkPct: 15, critBonus: 16, rangedRangeBonus: 1 },
      { summary: '物攻 +24%，暴击 +22%，有远程时射程 +1', atkPct: 24, critBonus: 22, rangedRangeBonus: 1 },
    ],
  },
  {
    id: 'sacred_choir',
    name: '圣光祈祷阵',
    englishName: 'Sacred Choir',
    description: '护佑战团的圣堂祷阵，每回合战斗结束自动治愈全队，越战越稳。',
    upgradeCosts: [90, 180],
    levels: [
      { summary: '每回合结束全队回血 7%，双防 +6%', roundEndHealPct: 7, defResPct: 6 },
      { summary: '每回合结束全队回血 12%，双防 +12%', roundEndHealPct: 12, defResPct: 12 },
      { summary: '每回合结束全队回血 18%，双防 +18%', roundEndHealPct: 18, defResPct: 18 },
    ],
  },
  {
    id: 'arcane_resonance',
    name: '秘术共鸣阵',
    englishName: 'Arcane Resonance',
    description: '法阵共鸣大幅放大魔强与灼烧/剧毒/流血持续伤害，专克高防重甲军团。',
    upgradeCosts: [90, 180],
    levels: [
      { summary: '魔强 +14%，持续异常伤害 +25%', magPct: 14, dotBonusPct: 25 },
      { summary: '魔强 +24%，持续异常伤害 +45%', magPct: 24, dotBonusPct: 45 },
      { summary: '魔强 +34%，持续异常伤害 +70%', magPct: 34, dotBonusPct: 70 },
    ],
  },
  {
    id: 'gale_skirmish',
    name: '疾风游击阵',
    englishName: 'Gale Skirmish',
    description: '轻装高速游击阵，抢占出手先机并显著拔高闪避率与大地图奔袭能力。',
    upgradeCosts: [90, 180],
    levels: [
      { summary: '速度 +12%，闪避 +8%，大地图移动 +1', spdPct: 12, evaBonus: 8, moveRangeBonus: 1 },
      { summary: '速度 +20%，闪避 +14%，大地图移动 +1', spdPct: 20, evaBonus: 14, moveRangeBonus: 1 },
      { summary: '速度 +30%，闪避 +20%，大地图移动 +2', spdPct: 30, evaBonus: 20, moveRangeBonus: 2 },
    ],
  },
  {
    id: 'last_stand',
    name: '背水死战阵',
    englishName: 'Last Stand',
    description: '血战死士阵法，全员生命值越低造成的爆发伤害越恐怖，残血反杀利器。',
    upgradeCosts: [90, 180],
    levels: [
      { summary: '攻击/魔强 +6%，低血量最高额外增伤 +28%', atkPct: 6, magPct: 6, lowHpDamagePct: 28 },
      { summary: '攻击/魔强 +12%，低血量最高额外增伤 +45%', atkPct: 12, magPct: 12, lowHpDamagePct: 45 },
      { summary: '攻击/魔强 +18%，低血量最高额外增伤 +65%', atkPct: 18, magPct: 18, lowHpDamagePct: 65 },
    ],
  },
  {
    id: 'iron_counter',
    name: '磐石反击阵',
    englishName: 'Iron Counter',
    description: '专精被动反击与追击连携，以静制动用反手刀刃碾碎敌军冲锋。',
    upgradeCosts: [90, 180],
    levels: [
      { summary: '反击/追击被动伤害 +22%，双防 +8%', counterDamagePct: 22, defResPct: 8 },
      { summary: '反击/追击被动伤害 +38%，双防 +14%', counterDamagePct: 38, defResPct: 14 },
      { summary: '反击/追击被动伤害 +58%，双防 +20%', counterDamagePct: 58, defResPct: 20 },
    ],
  },
  {
    id: 'flame_siege',
    name: '烈火焚城阵',
    englishName: 'Inferno Siege',
    description: '攻城火攻之阵，开战即向敌全军施加灼烧并巨幅放大异常持续伤害。',
    upgradeCosts: [95, 190],
    levels: [
      { summary: '开战敌全员灼烧，持续异常伤害 +30%，魔强 +10%', openingBurnEnemy: true, dotBonusPct: 30, magPct: 10 },
      { summary: '开战敌全员灼烧，持续异常伤害 +55%，魔强 +18%', openingBurnEnemy: true, dotBonusPct: 55, magPct: 18 },
      { summary: '开战敌全员灼烧，持续异常伤害 +85%，魔强 +26%', openingBurnEnemy: true, dotBonusPct: 85, magPct: 26 },
    ],
  },
  {
    id: 'thunder_cavalry',
    name: '铁骑奔雷阵',
    englishName: 'Thunder Cavalry',
    description: '极致速度与奇袭穿透的冲锋重骑阵，抢占全场先手并以暴击一击破阵。',
    upgradeCosts: [95, 190],
    levels: [
      { summary: '速度 +15%，暴击 +8%，大地图移动 +1', spdPct: 15, critBonus: 8, moveRangeBonus: 1 },
      { summary: '速度 +24%，暴击 +14%，物攻 +10%，移动 +1', spdPct: 24, critBonus: 14, atkPct: 10, moveRangeBonus: 1 },
      { summary: '速度 +34%，暴击 +20%，物攻 +18%，移动 +2', spdPct: 34, critBonus: 20, atkPct: 18, moveRangeBonus: 2 },
    ],
  },
  {
    id: 'blood_covenant',
    name: '血誓吸魂阵',
    englishName: 'Crimson Covenant',
    description: '以战养战的狂战血阵，全队输出附带强力生命汲取，越打血量越健康。',
    upgradeCosts: [95, 190],
    levels: [
      { summary: '全队 12% 生命汲取，物攻/魔强 +8%', lifestealPct: 0.12, atkPct: 8, magPct: 8 },
      { summary: '全队 20% 生命汲取，物攻/魔强 +14%', lifestealPct: 0.2, atkPct: 14, magPct: 14 },
      { summary: '全队 30% 生命汲取，物攻/魔强 +22%', lifestealPct: 0.3, atkPct: 22, magPct: 22 },
    ],
  },
  {
    id: 'apocalypse_judgment',
    name: '天启裁决阵',
    englishName: 'Apocalypse Judgment',
    description: '专为击穿高防重甲与高倍率强敌打造的终极破甲阵法，全员无视高额防御！',
    upgradeCosts: [100, 200],
    levels: [
      { summary: '全队无视 18% 防御/魔抗，双攻 +10%', ignoreDefPct: 0.18, atkPct: 10, magPct: 10 },
      { summary: '全队无视 30% 防御/魔抗，双攻 +16%，暴击 +8%', ignoreDefPct: 0.3, atkPct: 16, magPct: 16, critBonus: 8 },
      { summary: '全队无视 42% 防御/魔抗，双攻 +24%，暴击 +14%', ignoreDefPct: 0.42, atkPct: 24, magPct: 24, critBonus: 14 },
    ],
  },
];
