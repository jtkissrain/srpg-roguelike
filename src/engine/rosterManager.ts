// ============================================================================
// Pure TypeScript Roster, 3x3 Squad Formation & Promotion Manager
// ============================================================================

import type { GridCol, GridRow, Squad, UnitGender, UnitInstance } from './types';
import { classRegistry, relicRegistry } from './registries';
import { computeUnitStats, xpNeededForLevel } from './statCalculator';

export interface CharacterPreset {
  name: string;
  gender: UnitGender;
  bio: string;
}

/**
 * Default recruit name, gender, and background pool.
 * Edit this list to customize procedurally recruited mercenaries!
 */
export const MEDIEVAL_CHARACTER_PRESETS: CharacterPreset[] = [
  { name: '罗兰', gender: 'male', bio: '曾服役于铁誓边防军团的老兵，信守盾在人在的骑士信条。' },
  { name: '戈德里克', gender: 'male', bio: '北方高地铁匠之子，擅长挥舞双手长剑撕裂敌阵。' },
  { name: '艾琳娜', gender: 'female', bio: '出身灰松林的猎手，能在百步之外精准狙杀敌方施法者。' },
  { name: '西格蒙德', gender: 'male', bio: '经历过三次围城战的佣兵队长，性格沉稳寡言。' },
  { name: '玛尔塔', gender: 'female', bio: '黑石修道院的战地行者，总是在战火最烈处奔走施救。' },
  { name: '巴尔德温', gender: 'male', bio: '没落贵族的次子，怀揣家族骑枪踏上收复故土的征程。' },
  { name: '阿德里安', gender: 'male', bio: '曾游历诸国剑术学院的决斗士，崇尚迅捷凌厉的剑技。' },
  { name: '塞琳娜', gender: 'female', bio: '圣堂修女，能以坚定祷词抚平创伤并驱散黑暗诅咒。' },
  { name: '奥托', gender: 'male', bio: '沉默如铁砧的重甲盾卫，从未在冲锋面前后退半步。' },
  { name: '赫克托耳', gender: 'male', bio: '效忠于契约与金币的自由佣兵，但从不背弃并肩的战友。' },
  { name: '薇薇安', gender: 'female', bio: '被学院驱逐的火焰秘术师，痴迷于锻造灰烬与烈焰。' },
  { name: '卡斯帕', gender: 'male', bio: '在边境荒原摸爬滚打长大的斥候，熟悉一切伏击地形。' },
  { name: '特里斯坦', gender: 'male', bio: '誓言向血月教派复仇的流浪骑士，枪法狠辣。' },
  { name: '伊索尔德', gender: 'female', bio: '擅长咒文与药草的神秘女学者，洞悉敌军弱点。' },
  { name: '雷纳德', gender: 'male', bio: '久经沙场的长戟兵，专门克制冲锋的重骑兵团。' },
  { name: '阿格尼丝', gender: 'female', bio: '虔诚的审判庭见习官，誓要以净火焚尽不死军团。' },
  { name: '乌尔里希', gender: 'male', bio: '铁冠城旧部幸存者，身披带有刀痕的旧时代板甲。' },
  { name: '贝阿特丽丝', gender: 'female', bio: '出身弩手世家的神射手，精于调校绞盘重弩。' },
  { name: '莫德雷德', gender: 'male', bio: '背负污名的黑甲骑士，只求在血战中洗刷过往。' },
  { name: '克拉拉', gender: 'female', bio: '年轻却坚毅的游侠斥候，箭矢如黑羽般精准致命。' },
];

let unitSeq = 1;

export function createUnitInstance(
  classId: string,
  level = 1,
  options?: {
    id?: string;
    name?: string;
    gender?: UnitGender;
    bio?: string;
    row?: GridRow;
    col?: GridCol;
    seedIndex?: number;
  }
): UnitInstance {
  const cls = classRegistry.getOrThrow(classId);
  const id = options?.id ?? `unit_${Date.now().toString(36)}_${unitSeq++}`;
  const presetIdx = options?.seedIndex ?? unitSeq;
  const preset =
    MEDIEVAL_CHARACTER_PRESETS[Math.abs(presetIdx) % MEDIEVAL_CHARACTER_PRESETS.length];

  const temp: UnitInstance = {
    id,
    name: options?.name ?? preset.name,
    gender: options?.gender ?? preset.gender,
    bio: options?.bio ?? preset.bio,
    classId,
    level,
    xp: 0,
    currentHp: cls.baseStats.maxHp,
    maxHp: cls.baseStats.maxHp,
    row: options?.row,
    col: options?.col,
    skillIds: [...cls.defaultSkills],
  };

  const stats = computeUnitStats(temp);
  temp.maxHp = stats.maxHp;
  temp.currentHp = stats.maxHp;
  return temp;
}

export function getSquadLeadershipUsed(
  squad: Squad,
  unitsById: Record<string, UnitInstance>
): number {
  let total = 0;
  for (const uid of squad.unitIds) {
    const u = unitsById[uid];
    if (!u) continue;
    const cls = classRegistry.get(u.classId);
    total += cls?.leadershipCost ?? 10;
  }
  return total;
}

export function getEffectiveMaxLeadership(
  squad: Squad,
  relicIds: readonly string[]
): number {
  let bonus = 0;
  for (const rId of relicIds) {
    bonus += relicRegistry.get(rId)?.modifiers.leadershipBonus ?? 0;
  }
  return squad.maxLeadership + bonus;
}

export function getSquadMoveRange(
  squad: Squad,
  unitsById: Record<string, UnitInstance>
): number {
  const leader = unitsById[squad.leaderUnitId];
  if (leader) {
    const cls = classRegistry.get(leader.classId);
    if (cls) return cls.moveRange;
  }
  // Fallback: average move range
  const ranges = squad.unitIds
    .map((id) => {
      const u = unitsById[id];
      return u ? classRegistry.get(u.classId)?.moveRange ?? 4 : 4;
    });
  return ranges.length > 0 ? Math.min(...ranges) : 4;
}

export function getSquadAttackRange(
  squad: Squad,
  unitsById: Record<string, UnitInstance>
): { min: number; max: number } {
  let maxR = 1;
  for (const uid of squad.unitIds) {
    const u = unitsById[uid];
    if (!u || u.currentHp <= 0) continue;
    const cls = classRegistry.get(u.classId);
    if (cls && cls.attackRange.max > maxR) {
      maxR = cls.attackRange.max;
    }
  }
  return { min: 1, max: maxR };
}

export function getSquadHpSummary(
  squad: Squad,
  unitsById: Record<string, UnitInstance>,
  relicIds: readonly string[] = []
): { current: number; max: number; aliveCount: number; totalCount: number; pct: number } {
  let current = 0;
  let max = 0;
  let aliveCount = 0;
  let totalCount = 0;

  for (const uid of squad.unitIds) {
    const u = unitsById[uid];
    if (!u) continue;
    totalCount++;
    const stats = computeUnitStats(u, squad.faction === 'player' ? relicIds : []);
    max += stats.maxHp;
    const clamped = Math.min(stats.maxHp, Math.max(0, u.currentHp));
    current += clamped;
    if (clamped > 0) aliveCount++;
  }

  return {
    current,
    max: Math.max(1, max),
    aliveCount,
    totalCount,
    pct: Math.round((current / Math.max(1, max)) * 100),
  };
}

export function awardUnitXp(unit: UnitInstance, xpGain: number): { unit: UnitInstance; leveledUp: boolean } {
  let nextXp = unit.xp + xpGain;
  let nextLevel = unit.level;
  let leveledUp = false;

  while (nextXp >= xpNeededForLevel(nextLevel) && nextLevel < 20) {
    nextXp -= xpNeededForLevel(nextLevel);
    nextLevel += 1;
    leveledUp = true;
  }

  const updated: UnitInstance = {
    ...unit,
    level: nextLevel,
    xp: nextXp,
  };

  const newStats = computeUnitStats(updated);
  const hpDelta = Math.max(0, newStats.maxHp - unit.maxHp);
  updated.maxHp = newStats.maxHp;
  if (updated.currentHp > 0) {
    updated.currentHp = Math.min(newStats.maxHp, updated.currentHp + hpDelta);
  }

  return { unit: updated, leveledUp };
}

export function promoteUnit(
  unit: UnitInstance,
  targetClassId: string
): UnitInstance {
  const currentCls = classRegistry.getOrThrow(unit.classId);
  if (!currentCls.promotionTargets.includes(targetClassId)) {
    throw new Error(`Cannot promote ${unit.classId} to ${targetClassId}`);
  }
  const targetCls = classRegistry.getOrThrow(targetClassId);

  const promoted: UnitInstance = {
    ...unit,
    classId: targetClassId,
    skillIds: [...targetCls.defaultSkills],
  };

  const newStats = computeUnitStats(promoted);
  const hpRatio = unit.currentHp / Math.max(1, unit.maxHp);
  promoted.maxHp = newStats.maxHp;
  promoted.currentHp = Math.max(1, Math.round(newStats.maxHp * Math.max(hpRatio, 0.5)));

  return promoted;
}

export function canPlaceUnitInSquad(
  squad: Squad,
  unit: UnitInstance,
  row: GridRow,
  col: GridCol,
  unitsById: Record<string, UnitInstance>,
  relicIds: readonly string[]
): { ok: boolean; reason?: string } {
  const alreadyInSquad = squad.unitIds.includes(unit.id);
  const cls = classRegistry.getOrThrow(unit.classId);

  if (!alreadyInSquad) {
    if (squad.unitIds.length >= 9) {
      return { ok: false, reason: '小队已满（最多 9 名成员）' };
    }
    const used = getSquadLeadershipUsed(squad, unitsById);
    const maxL = getEffectiveMaxLeadership(squad, relicIds);
    if (used + cls.leadershipCost > maxL) {
      return {
        ok: false,
        reason: `统御值不足（需 ${cls.leadershipCost}，剩余 ${maxL - used}）`,
      };
    }
  }

  // Occupied cell check is allowed as swap when moving within same squad
  const occupant = squad.unitIds
    .map((id) => unitsById[id])
    .find((u) => u && u.id !== unit.id && u.row === row && u.col === col);

  if (occupant && !alreadyInSquad) {
    return { ok: false, reason: '该格位已被其他成员占用' };
  }

  return { ok: true };
}
