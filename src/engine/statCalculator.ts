// ============================================================================
// Pure Stat & Status Modifiers Calculator
// ============================================================================

import type { BaseStats, CombatStatusInstance, RelicDef, StatusId, TerrainDef, UnitInstance } from './types';
import { classRegistry, relicRegistry } from './registries';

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

export function computeUnitStats(
  unit: UnitInstance,
  relicIds: readonly string[] = [],
  terrain?: TerrainDef
): BaseStats {
  const cls = classRegistry.getOrThrow(unit.classId);
  const lvlBonus = Math.max(0, unit.level - 1);

  const baseLeadership =
    cls.baseStats.leadership ?? (cls.tier === 1 ? 14 : cls.tier === 2 ? 18 : 22);
  const growthLeadership =
    cls.growth.leadership ?? (cls.tier === 1 ? 0.85 : cls.tier === 2 ? 1.0 : 1.15);
  const protagonistLeadGrowth = unit.isProtagonist ? 0.45 * lvlBonus : 0;

  const stats: BaseStats = {
    maxHp: Math.round(cls.baseStats.maxHp + cls.growth.maxHp * lvlBonus),
    atk: Math.round(cls.baseStats.atk + cls.growth.atk * lvlBonus),
    mag: Math.round(cls.baseStats.mag + cls.growth.mag * lvlBonus),
    def: Math.round(cls.baseStats.def + cls.growth.def * lvlBonus),
    res: Math.round(cls.baseStats.res + cls.growth.res * lvlBonus),
    spd: Math.round(cls.baseStats.spd + cls.growth.spd * lvlBonus),
    leadership: Math.round(baseLeadership + growthLeadership * lvlBonus + protagonistLeadGrowth),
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

  for (const rId of relicIds) {
    const relic: RelicDef | undefined = relicRegistry.get(rId);
    if (!relic?.modifiers.statBonus) continue;
    for (const key of Object.keys(relic.modifiers.statBonus) as Array<keyof BaseStats>) {
      const v = relic.modifiers.statBonus[key];
      if (typeof v === 'number') {
        stats[key] += v;
      }
    }
  }

  if (terrain) {
    stats.def += terrain.defBonus;
    stats.res += Math.floor(terrain.defBonus * 0.6);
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
  2: 20,
  3: 20,
};

export function getClassMaxLevel(classId: string): number {
  const cls = classRegistry.get(classId);
  if (!cls) return 20;
  return TIER_MAX_LEVEL[cls.tier] ?? 20;
}

export function xpNeededForLevel(level: number): number {
  return Math.round(52 + (level - 1) * 14);
}
