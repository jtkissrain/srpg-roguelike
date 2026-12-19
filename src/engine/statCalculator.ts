// ============================================================================
// Pure Stat & Status Modifiers Calculator
// ============================================================================

import type {
  BaseStats,
  CombatStatusInstance,
  EquipmentInstance,
  OfficerRankId,
  RelicDef,
  SquadDoctrineId,
  StatusId,
  TerrainDef,
  UnitInstance,
} from './types';
import {
  classRegistry,
  doctrineRegistry,
  equipmentRegistry,
  relicRegistry,
} from './registries';
import { getOfficerRankDef } from '../data/ranks';

export interface StatusMeta {
  id: StatusId;
  name: string;
  isDebuff: boolean;
  description: string;
  color: string;
}

export const STATUS_METADATA: Record<StatusId, StatusMeta> = {
  burn: {
    id: 'burn',
    name: '灼烧',
    isDebuff: true,
    description: '回合结束时受到最大生命 9% 的火焰伤害',
    color: '#ea580c',
  },
  bleed: {
    id: 'bleed',
    name: '流血',
    isDebuff: true,
    description: '回合结束时受到最大生命 8% 的流血伤害',
    color: '#dc2626',
  },
  poison: {
    id: 'poison',
    name: '剧毒',
    isDebuff: true,
    description: '回合结束时受到最大生命 10% 的无视护甲毒素伤害',
    color: '#65a30d',
  },
  stun: {
    id: 'stun',
    name: '眩晕',
    isDebuff: true,
    description: '无法在下次主动行动时出手',
    color: '#eab308',
  },
  guard_up: {
    id: 'guard_up',
    name: '铁壁',
    isDebuff: false,
    description: '物理防御 +30%，魔法抗性 +25%',
    color: '#60a5fa',
  },
  might: {
    id: 'might',
    name: '奋勇',
    isDebuff: false,
    description: '物理攻击与魔法强度 +25%',
    color: '#f59e0b',
  },
  haste: {
    id: 'haste',
    name: '迅捷',
    isDebuff: false,
    description: '行动速度 +25%，闪避 +10%',
    color: '#38bdf8',
  },
  weakened: {
    id: 'weakened',
    name: '虚弱',
    isDebuff: true,
    description: '物理攻击与魔法强度 -25%',
    color: '#a78bfa',
  },
  sundered: {
    id: 'sundered',
    name: '破甲',
    isDebuff: true,
    description: '物理防御 -35%',
    color: '#f87171',
  },
  cursed: {
    id: 'cursed',
    name: '诅咒',
    isDebuff: true,
    description: '魔法抗性 -30%，受到治疗量 -30%',
    color: '#c084fc',
  },
  regen: {
    id: 'regen',
    name: '圣愈',
    isDebuff: false,
    description: '回合结束时回复最大生命 10%',
    color: '#34d399',
  },
};

export interface AggregateRelicBonuses {
  statBonus: BaseStats;
  damageBonusPct: number;
  firstHitDamageBonusPct: number;
  backRowDamageBonusPct: number;
  counterDamageBonusPct: number;
  lowHpDamageBonusPct: number;
  dotDamageBonusPct: number;
  guardBonusReductionPct: number;
  lifestealPct: number;
  overhealToShieldPct: number;
  killHealPct: number;
  killGainAp: number;
  xpBonusPct: number;
  goldBonusPct: number;
  captureGoldBonusPct: number;
  healAfterBattlePct: number;
  moveRangeBonus: number;
  attackRangeBonus: number;
  terrainDefMult: number;
  cheatDeathOnce: boolean;
  cleanseOnRoundEnd: boolean;
}

/**
 * Balanced Aggregate Relic Hard Caps:
 * Keeps Relics + Gear + Doctrine + Officer Rank combined power around 3x~4x of bare baseline
 * even when holding 25~50 relics, preventing infinite stat/AP/XP snowballing!
 */
export const RELIC_AGGREGATE_CAPS = {
  maxHp: 80,
  atk: 24,
  mag: 24,
  def: 20,
  res: 20,
  spd: 10,
  crit: 18,
  acc: 18,
  eva: 12,
  ap: 1,
  pp: 1,
  damageBonusPct: 30,
  firstHitDamageBonusPct: 30,
  backRowDamageBonusPct: 25,
  counterDamageBonusPct: 30,
  lowHpDamageBonusPct: 30,
  dotDamageBonusPct: 50,
  guardBonusReductionPct: 14,
  lifestealPct: 0.15,
  overhealToShieldPct: 50,
  killHealPct: 18,
  killGainAp: 1,
  xpBonusPct: 35,
  goldBonusPct: 45,
  captureGoldBonusPct: 60,
  healAfterBattlePct: 35,
  moveRangeBonus: 2,
  attackRangeBonus: 1,
  terrainDefMult: 1.6,
} as const;

export function computeAggregateRelicBonuses(relicIds: readonly string[]): {
  raw: AggregateRelicBonuses;
  capped: AggregateRelicBonuses;
} {
  const raw: AggregateRelicBonuses = {
    statBonus: { maxHp: 0, atk: 0, mag: 0, def: 0, res: 0, spd: 0, crit: 0, acc: 0, eva: 0, ap: 0, pp: 0 },
    damageBonusPct: 0,
    firstHitDamageBonusPct: 0,
    backRowDamageBonusPct: 0,
    counterDamageBonusPct: 0,
    lowHpDamageBonusPct: 0,
    dotDamageBonusPct: 0,
    guardBonusReductionPct: 0,
    lifestealPct: 0,
    overhealToShieldPct: 0,
    killHealPct: 0,
    killGainAp: 0,
    xpBonusPct: 0,
    goldBonusPct: 0,
    captureGoldBonusPct: 0,
    healAfterBattlePct: 0,
    moveRangeBonus: 0,
    attackRangeBonus: 0,
    terrainDefMult: 1.0,
    cheatDeathOnce: false,
    cleanseOnRoundEnd: false,
  };

  for (const rId of relicIds) {
    const relic: RelicDef | undefined = relicRegistry.get(rId);
    if (!relic) continue;
    const m = relic.modifiers;
    if (m.statBonus) {
      for (const key of Object.keys(m.statBonus) as Array<keyof BaseStats>) {
        const v = m.statBonus[key];
        if (typeof v === 'number') raw.statBonus[key] += v;
      }
    }
    raw.damageBonusPct += m.damageBonusPct ?? 0;
    raw.firstHitDamageBonusPct += m.firstHitDamageBonusPct ?? 0;
    raw.backRowDamageBonusPct += m.backRowDamageBonusPct ?? 0;
    raw.counterDamageBonusPct += m.counterDamageBonusPct ?? 0;
    raw.lowHpDamageBonusPct += m.lowHpDamageBonusPct ?? 0;
    raw.dotDamageBonusPct += m.dotDamageBonusPct ?? 0;
    raw.guardBonusReductionPct += m.guardBonusReductionPct ?? 0;
    raw.lifestealPct += m.lifestealPct ?? 0;
    raw.overhealToShieldPct = Math.max(raw.overhealToShieldPct, m.overhealToShieldPct ?? 0);
    raw.killHealPct += m.killHealPct ?? 0;
    raw.killGainAp += m.killGainAp ?? 0;
    raw.xpBonusPct += m.xpBonusPct ?? 0;
    raw.goldBonusPct += m.goldBonusPct ?? 0;
    raw.captureGoldBonusPct += m.captureGoldBonusPct ?? 0;
    raw.healAfterBattlePct += m.healAfterBattlePct ?? 0;
    raw.moveRangeBonus += m.moveRangeBonus ?? 0;
    raw.attackRangeBonus += m.attackRangeBonus ?? 0;
    if (m.terrainDefMult && m.terrainDefMult > raw.terrainDefMult) {
      raw.terrainDefMult = m.terrainDefMult;
    }
    if (m.cheatDeathOnce) raw.cheatDeathOnce = true;
    if (m.cleanseOnRoundEnd) raw.cleanseOnRoundEnd = true;
  }

  const c = RELIC_AGGREGATE_CAPS;
  const capped: AggregateRelicBonuses = {
    statBonus: {
      maxHp: Math.min(c.maxHp, raw.statBonus.maxHp),
      atk: Math.min(c.atk, raw.statBonus.atk),
      mag: Math.min(c.mag, raw.statBonus.mag),
      def: Math.min(c.def, raw.statBonus.def),
      res: Math.min(c.res, raw.statBonus.res),
      spd: Math.min(c.spd, raw.statBonus.spd),
      crit: Math.min(c.crit, raw.statBonus.crit),
      acc: Math.min(c.acc, raw.statBonus.acc),
      eva: Math.min(c.eva, raw.statBonus.eva),
      ap: Math.min(c.ap, raw.statBonus.ap),
      pp: Math.min(c.pp, raw.statBonus.pp),
    },
    damageBonusPct: Math.min(c.damageBonusPct, raw.damageBonusPct),
    firstHitDamageBonusPct: Math.min(c.firstHitDamageBonusPct, raw.firstHitDamageBonusPct),
    backRowDamageBonusPct: Math.min(c.backRowDamageBonusPct, raw.backRowDamageBonusPct),
    counterDamageBonusPct: Math.min(c.counterDamageBonusPct, raw.counterDamageBonusPct),
    lowHpDamageBonusPct: Math.min(c.lowHpDamageBonusPct, raw.lowHpDamageBonusPct),
    dotDamageBonusPct: Math.min(c.dotDamageBonusPct, raw.dotDamageBonusPct),
    guardBonusReductionPct: Math.min(c.guardBonusReductionPct, raw.guardBonusReductionPct),
    lifestealPct: Math.min(c.lifestealPct, raw.lifestealPct),
    overhealToShieldPct: Math.min(c.overhealToShieldPct, raw.overhealToShieldPct),
    killHealPct: Math.min(c.killHealPct, raw.killHealPct),
    killGainAp: Math.min(c.killGainAp, raw.killGainAp),
    xpBonusPct: Math.min(c.xpBonusPct, raw.xpBonusPct),
    goldBonusPct: Math.min(c.goldBonusPct, raw.goldBonusPct),
    captureGoldBonusPct: Math.min(c.captureGoldBonusPct, raw.captureGoldBonusPct),
    healAfterBattlePct: Math.min(c.healAfterBattlePct, raw.healAfterBattlePct),
    moveRangeBonus: Math.min(c.moveRangeBonus, raw.moveRangeBonus),
    attackRangeBonus: Math.min(c.attackRangeBonus, raw.attackRangeBonus),
    terrainDefMult: Math.min(c.terrainDefMult, raw.terrainDefMult),
    cheatDeathOnce: raw.cheatDeathOnce,
    cleanseOnRoundEnd: raw.cleanseOnRoundEnd,
  };

  return { raw, capped };
}

export interface ComputeStatsOptions {
  equipmentByUid?: Record<string, EquipmentInstance>;
  captainRankId?: OfficerRankId;
  doctrineId?: SquadDoctrineId;
  doctrineLevel?: 1 | 2 | 3;
}

export function computeUnitStats(
  unit: UnitInstance,
  relicIds: readonly string[] = [],
  terrain?: TerrainDef,
  options?: ComputeStatsOptions
): BaseStats {
  const cls = classRegistry.getOrThrow(unit.classId);
  const lvlBonus = Math.max(0, unit.level - 1);
  // Scaled per-level growth for 20 / 40 / 60 level caps so 117 total levels grow smoothly without overflow
  const tierGrowthScale = cls.tier === 1 ? 1.0 : cls.tier === 2 ? 0.68 : 0.56;

  const stats: BaseStats = {
    maxHp: Math.round(cls.baseStats.maxHp + cls.growth.maxHp * tierGrowthScale * lvlBonus),
    atk: Math.round(cls.baseStats.atk + cls.growth.atk * tierGrowthScale * lvlBonus),
    mag: Math.round(cls.baseStats.mag + cls.growth.mag * tierGrowthScale * lvlBonus),
    def: Math.round(cls.baseStats.def + cls.growth.def * tierGrowthScale * lvlBonus),
    res: Math.round(cls.baseStats.res + cls.growth.res * tierGrowthScale * lvlBonus),
    spd: Math.round(cls.baseStats.spd + cls.growth.spd * tierGrowthScale * lvlBonus),
    crit: cls.baseStats.crit,
    acc: cls.baseStats.acc,
    eva: cls.baseStats.eva,
    ap: cls.baseStats.ap,
    pp: cls.baseStats.pp,
  };

  if (unit.bonusStats) {
    for (const key of Object.keys(unit.bonusStats) as Array<keyof BaseStats>) {
      const v = unit.bonusStats[key];
      if (typeof v === 'number') {
        stats[key] += v;
      }
    }
  }

  // Personal Equipment (Weapon + Accessory, including Blacksmith +1..+5 Enhancement!)
  if (options?.equipmentByUid) {
    for (const uid of [unit.weaponUid, unit.accessoryUid]) {
      if (!uid) continue;
      const inst = options.equipmentByUid[uid];
      const def = inst ? equipmentRegistry.get(inst.defId) : undefined;
      if (!def?.statBonus) continue;
      const enh = Math.max(0, Math.min(5, inst.enhanceLevel ?? 0));
      for (const key of Object.keys(def.statBonus) as Array<keyof BaseStats>) {
        const v = def.statBonus[key];
        if (typeof v === 'number') {
          if (enh > 0 && key !== 'ap' && key !== 'pp') {
            stats[key] += Math.round(v * (1 + enh * 0.14));
          } else {
            stats[key] += v;
          }
        }
      }
    }
  }

  // Global Relics (capped flat bonuses + capped role-specific bonuses + terrain defense multiplier)
  const aggRelics = computeAggregateRelicBonuses(relicIds).capped;
  for (const key of Object.keys(aggRelics.statBonus) as Array<keyof BaseStats>) {
    stats[key] += aggRelics.statBonus[key];
  }

  const roleSums: Partial<BaseStats> = {};
  for (const rId of relicIds) {
    const relic: RelicDef | undefined = relicRegistry.get(rId);
    if (relic?.modifiers.roleStatBonus && relic.modifiers.roleStatBonus.role === cls.role) {
      const rs = relic.modifiers.roleStatBonus.stats;
      for (const key of Object.keys(rs) as Array<keyof BaseStats>) {
        const v = rs[key];
        if (typeof v === 'number') {
          roleSums[key] = (roleSums[key] ?? 0) + v;
        }
      }
    }
  }
  const roleCaps: Partial<BaseStats> = {
    maxHp: 40,
    atk: 14,
    mag: 14,
    def: 12,
    res: 12,
    spd: 6,
    crit: 12,
    acc: 10,
    eva: 8,
  };
  for (const key of Object.keys(roleSums) as Array<keyof BaseStats>) {
    const cap = roleCaps[key] ?? 12;
    stats[key] += Math.min(cap, roleSums[key] ?? 0);
  }
  const terrainDefMult = aggRelics.terrainDefMult;

  // Captain Officer Rank Command Aura
  if (options?.captainRankId) {
    const rank = getOfficerRankDef(options.captainRankId);
    const a = rank.aura;
    const allPct = a.allStatsPct ?? 0;
    const hpPct = (a.hpPct ?? 0) + allPct;
    const atkMagPct = (a.atkMagPct ?? 0) + allPct;
    const defResPct = (a.defResPct ?? 0) + allPct;
    if (hpPct > 0) stats.maxHp = Math.round(stats.maxHp * (1 + hpPct / 100));
    if (atkMagPct > 0) {
      stats.atk = Math.round(stats.atk * (1 + atkMagPct / 100));
      stats.mag = Math.round(stats.mag * (1 + atkMagPct / 100));
    }
    if (defResPct > 0) {
      stats.def = Math.round(stats.def * (1 + defResPct / 100));
      stats.res = Math.round(stats.res * (1 + defResPct / 100));
    }
    if (allPct > 0) stats.spd = Math.round(stats.spd * (1 + allPct / 100));
    if (a.spdBonus) stats.spd += a.spdBonus;
  }

  // Squad Doctrine Aura (Lv.1..3)
  if (options?.doctrineId) {
    const doc = doctrineRegistry.get(options.doctrineId);
    const lvlIdx = Math.max(0, Math.min(2, (options.doctrineLevel ?? 1) - 1));
    const mod = doc?.levels[lvlIdx];
    if (mod) {
      if (mod.defResPct) {
        stats.def = Math.round(stats.def * (1 + mod.defResPct / 100));
        stats.res = Math.round(stats.res * (1 + mod.defResPct / 100));
      }
      if (mod.atkPct) stats.atk = Math.round(stats.atk * (1 + mod.atkPct / 100));
      if (mod.magPct) stats.mag = Math.round(stats.mag * (1 + mod.magPct / 100));
      if (mod.spdPct) stats.spd = Math.round(stats.spd * (1 + mod.spdPct / 100));
      if (mod.critBonus) stats.crit += mod.critBonus;
      if (mod.evaBonus) stats.eva += mod.evaBonus;
    }
  }

  if (terrain) {
    const defGain = Math.round(terrain.defBonus * terrainDefMult);
    stats.def += defGain;
    stats.res += Math.floor(defGain * 0.6);
    stats.eva += terrain.evaBonus;
  }

  // Action economy & secondary stat sanity caps so stacked bonuses never break combat math
  stats.ap = Math.max(1, Math.min(3, stats.ap));
  stats.pp = Math.max(1, Math.min(3, stats.pp));
  stats.crit = Math.max(0, Math.min(65, stats.crit));
  stats.eva = Math.max(0, Math.min(48, stats.eva));

  return stats;
}

export function applyStatusModifiers(base: BaseStats, statuses: readonly CombatStatusInstance[]): BaseStats {
  const s: BaseStats = { ...base };
  const has = (id: StatusId) => statuses.some((st) => st.id === id && st.duration > 0);

  if (has('might')) {
    s.atk = Math.round(s.atk * 1.25);
    s.mag = Math.round(s.mag * 1.25);
  }
  if (has('weakened')) {
    s.atk = Math.round(s.atk * 0.75);
    s.mag = Math.round(s.mag * 0.75);
  }
  if (has('guard_up')) {
    s.def = Math.round(s.def * 1.3);
    s.res = Math.round(s.res * 1.25);
  }
  if (has('sundered')) {
    s.def = Math.round(s.def * 0.65);
  }
  if (has('cursed')) {
    s.res = Math.round(s.res * 0.7);
  }
  if (has('haste')) {
    s.spd = Math.round(s.spd * 1.25);
    s.eva += 10;
  }
  return s;
}

export const TIER_MAX_LEVEL: Record<1 | 2 | 3, number> = {
  1: 20,
  2: 40,
  3: 60,
};

export function getClassMaxLevel(classId: string): number {
  const cls = classRegistry.get(classId);
  if (!cls) return 20;
  return TIER_MAX_LEVEL[cls.tier] ?? 20;
}

export function xpNeededForLevel(level: number, tier: 1 | 2 | 3 = 1): number {
  if (tier === 2) {
    return Math.round(240 + (level - 1) * 34);
  }
  if (tier === 3) {
    return Math.round(420 + (level - 1) * 48);
  }
  return Math.round(90 + (level - 1) * 24);
}
