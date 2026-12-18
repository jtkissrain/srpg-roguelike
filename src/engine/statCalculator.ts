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
            stats[key] += Math.round(v * (1 + enh * 0.22)) + (v > 0 ? enh : 0);
          } else {
            stats[key] += v;
          }
        }
      }
    }
  }

  // Global Relics (flat bonuses + role-specific bonuses + terrain defense multiplier)
  let terrainDefMult = 1.0;
  for (const rId of relicIds) {
    const relic: RelicDef | undefined = relicRegistry.get(rId);
    if (!relic) continue;
    if (relic.modifiers.statBonus) {
      for (const key of Object.keys(relic.modifiers.statBonus) as Array<keyof BaseStats>) {
        const v = relic.modifiers.statBonus[key];
        if (typeof v === 'number') {
          stats[key] += v;
        }
      }
    }
    if (relic.modifiers.roleStatBonus && relic.modifiers.roleStatBonus.role === cls.role) {
      const rs = relic.modifiers.roleStatBonus.stats;
      for (const key of Object.keys(rs) as Array<keyof BaseStats>) {
        const v = rs[key];
        if (typeof v === 'number') {
          stats[key] += v;
        }
      }
    }
    if (relic.modifiers.terrainDefMult && relic.modifiers.terrainDefMult > terrainDefMult) {
      terrainDefMult = relic.modifiers.terrainDefMult;
    }
  }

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

export function xpNeededForLevel(level: number): number {
  return Math.round(65 + (level - 1) * 20);
}
