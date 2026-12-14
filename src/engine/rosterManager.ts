// ============================================================================
// Pure TypeScript Roster, 3x3 Squad Formation, Mobility & 3-Tier Promotion Manager
// ============================================================================

import type {
  BaseStats,
  Faction,
  GridCol,
  GridRow,
  Squad,
  TerrainType,
  UnitGender,
  UnitInstance,
} from './types';
import { classRegistry, relicRegistry } from './registries';
import {
  computeUnitStats,
  getClassMaxLevel,
  TIER_MAX_LEVEL,
  xpNeededForLevel,
} from './statCalculator';

export const MAX_PLAYER_SQUADS = 12;
export const MAX_GLOBAL_LEADERSHIP_BONUS = 10;

/** 按队长阶位严格限制单支小队最大人数：1阶 4人 / 2阶 5人 / 3阶 6人 */
export const TIER_MAX_SQUAD_MEMBERS: Record<1 | 2 | 3, number> = {
  1: 4,
  2: 5,
  3: 6,
};

/** 仅主角团成员可担任小队队长（普通 NPC 不可带队） */
export function canUnitBeCaptain(unit: UnitInstance | undefined): boolean {
  return Boolean(unit?.isProtagonist);
}

export function getSquadMaxMembers(
  squad: Squad,
  unitsById: Record<string, UnitInstance>
): number {
  if (squad.faction === 'enemy') return 6;
  const leader =
    unitsById[squad.leaderUnitId] ??
    (squad.unitIds.length > 0 ? unitsById[squad.unitIds[0]] : undefined);
  const tier = leader ? classRegistry.get(leader.classId)?.tier ?? 1 : 1;
  return TIER_MAX_SQUAD_MEMBERS[tier];
}

export interface CharacterPreset {
  name: string;
  gender: UnitGender;
  bio: string;
}

/** 我方专属中式姓名与背景资料库 */
export const CHINESE_PLAYER_PRESETS: CharacterPreset[] = [
  { name: '沈惊鸿', gender: 'female', bio: '出身江南剑门，身法如惊鸿掠影，誓以长剑斩破长夜。' },
  { name: '谢长风', gender: 'male', bio: '北疆边关旧部校尉，熟谙盾阵与长戟布防。' },
  { name: '陆昭宁', gender: 'female', bio: '将门之后，临危不乱，擅以精准箭术压制敌方后阵。' },
  { name: '顾明渊', gender: 'male', bio: '博通兵法与秘术的落魄书生，投笔从戎以火法焚敌。' },
  { name: '白玉京', gender: 'male', bio: '孤高剑客，剑锋所指无坚不摧，曾独守残桥三日。' },
  { name: '燕无双', gender: 'female', bio: '铁骑世家传人，纵马冲阵时气势如雷霆万钧。' },
  { name: '江晚晴', gender: 'female', bio: '医家传人兼修圣光祷言，总在血战最烈处救死扶伤。' },
  { name: '霍去病', gender: 'male', bio: '少年骁骑，善千里奔袭直捣敌军中军大帐。' },
  { name: '楚云歌', gender: 'female', bio: '幽谷游侠，黑羽长弓百步穿杨，从无虚发。' },
  { name: '萧寒衣', gender: 'male', bio: '身披玄铁重甲的沉默卫士，以血肉之躯筑起不破城墙。' },
  { name: '秦明月', gender: 'female', bio: '冷峻果决的审判圣女，专以圣焰净化不死军团。' },
  { name: '温如玉', gender: 'male', bio: '温润如玉的军中司祭，危难之际总能稳住军心。' },
  { name: '傅青书', gender: 'male', bio: '精研咒印与古籍的秘术师，擅长以诅咒瓦解强敌。' },
  { name: '程灵素', gender: 'female', bio: '通晓百草与圣愈秘法的医女，令小队续航倍增。' },
  { name: '凌霜华', gender: 'female', bio: '雪原弓弩名手，绞盘重弩可洞穿最厚重的铁甲。' },
  { name: '韩牧野', gender: 'male', bio: '老练的雇佣军统领，手持重戟专破敌方骑兵冲锋。' },
  { name: '唐婉清', gender: 'female', bio: '出身机巧世家，善用连弩与伏击战术击溃敌军。' },
  { name: '柳如烟', gender: 'female', bio: '掌控余烬之火的流浪炎术士，烈焰之下重甲尽熔。' },
  { name: '赵子龙', gender: 'male', bio: '银甲白马的常胜枪将，七进七出护卫全军周全。' },
  { name: '司徒烈', gender: 'male', bio: '力大无穷的破城猛士，挥舞战锤粉碎一切盾墙。' },
  { name: '上官仪', gender: 'female', bio: '礼法世家出身的骑士团参谋，严谨而重信义。' },
  { name: '周伯通', gender: 'male', bio: '性情洒脱的江湖老剑客，反击剑法出神入化。' },
  { name: '南宫婉', gender: 'female', bio: '圣堂高阶修女，祷词如晨光驱散血月阴霾。' },
  { name: '段誉之', gender: 'male', bio: '身手矫健的轻步兵，总能险之又险避开致命斩击。' },
  { name: '孟青阳', gender: 'male', bio: '黑石关守城老兵，盾牌上的每道划痕都是勋章。' },
  { name: '苏清澜', gender: 'female', bio: '寒江渡口走出的女枪骑，枪出如龙破阵无双。' },
  { name: '魏无忌', gender: 'male', bio: '礼贤下士的游侠领袖，麾下战团号令如一。' },
  { name: '姜子牙', gender: 'male', bio: '白发谋士，精通元素奥秘与阵法调度。' },
];

/** 敌方专属西幻世界观译名资料库 */
export const WESTERN_ENEMY_PRESETS: CharacterPreset[] = [
  { name: '巴尔萨泽', gender: 'male', bio: '血月军团的冷酷督军，以铁血手段统治灰烬边境。' },
  { name: '戈德里克', gender: 'male', bio: '背弃旧誓的堕落骑士，只效忠于猩红铁冠。' },
  { name: '瓦莱里安', gender: 'male', bio: '久经沙场的帝国叛军百夫长，甲胄沾满焦灰。' },
  { name: '莫德雷德', gender: 'male', bio: '背负诅咒的黑甲武士，嗜好在混战中斩杀强者。' },
  { name: '西格蒙德', gender: 'male', bio: '北方荒原的雇佣斧手头目，为赏金无恶不作。' },
  { name: '乌尔里希', gender: 'male', bio: '守卫古墓的亡灵重装卫士，不知疲倦与痛楚。' },
  { name: '维克托', gender: 'male', bio: '沉迷黑死病炼金术的疯狂药剂师。' },
  { name: '马拉凯', gender: 'male', bio: '血月教派的狂热布道者，以亵渎祈祷鼓动叛军。' },
  { name: '阿德里安', gender: 'male', bio: '冷血的荒原盗猎弩手，专挑伤员下手。' },
  { name: '卡斯帕', gender: 'male', bio: '黑鸦劫掠团的斥候骑兵，掠夺商道无数。' },
  { name: '奥古斯都', gender: 'male', bio: '旧王朝覆灭后沦为死灵领主的铁甲统帅。' },
  { name: '拉扎勒斯', gender: 'male', bio: '从白骨陵寝苏醒的古老死灵秘术师。' },
  { name: '海因里希', gender: 'male', bio: '挥舞断首巨斧的猩红处刑官。' },
  { name: '赛巴斯蒂安', gender: 'male', bio: '精通暗影咒印的堕落学院大法师。' },
  { name: '伊索尔德', gender: 'female', bio: '操纵幽冥灾厄的血月女巫，令生者胆寒。' },
  { name: '莉莉丝', gender: 'female', bio: '潜伏于枯骨密林的猩红神射手，箭矢淬有剧毒。' },
  { name: '卡米拉', gender: 'female', bio: '率领黑曜铁骑的吸血鬼女伯爵。' },
  { name: '贝阿特丽丝', gender: 'female', bio: '曾是圣堂修女，堕入血月教派成为异端祭司。' },
  { name: '莫甘娜', gender: 'female', bio: '以诅咒与虚弱折磨敌军的暗黑咒术师。' },
  { name: '弗拉德', gender: 'male', bio: '以长枪贯敌闻名的残忍重骑领主。' },
  { name: '罗德里克', gender: 'male', bio: '盘踞断桥关隘的雇佣兵队长。' },
  { name: '阿撒托斯', gender: 'male', bio: '血月教派的高阶审判异端执行官。' },
  { name: '克劳迪娅', gender: 'female', bio: '身着漆黑链甲的冷酷女佣兵。' },
  { name: '奥托冯', gender: 'male', bio: '坚守要塞废墟的铁甲狂战士。' },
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
    faction?: Faction;
    row?: GridRow;
    col?: GridCol;
    seedIndex?: number;
    bonusStats?: Partial<BaseStats>;
    isProtagonist?: boolean;
  }
): UnitInstance {
  const cls = classRegistry.getOrThrow(classId);
  const id = options?.id ?? `unit_${Date.now().toString(36)}_${unitSeq++}`;
  const faction: Faction = options?.faction ?? (cls.enemyOnly ? 'enemy' : 'player');
  const pool = faction === 'enemy' ? WESTERN_ENEMY_PRESETS : CHINESE_PLAYER_PRESETS;
  const presetIdx = options?.seedIndex ?? unitSeq;
  const preset = pool[Math.abs(presetIdx) % pool.length];

  const maxLvl = getClassMaxLevel(classId);
  const clampedLevel = Math.max(1, Math.min(maxLvl, level));

  const temp: UnitInstance = {
    id,
    name: options?.name ?? preset.name,
    gender: options?.gender ?? preset.gender,
    bio: options?.bio ?? preset.bio,
    classId,
    level: clampedLevel,
    xp: 0,
    currentHp: cls.baseStats.maxHp,
    maxHp: cls.baseStats.maxHp,
    row: options?.row,
    col: options?.col,
    skillIds: [...cls.defaultSkills],
    bonusStats: options?.bonusStats ? { ...options.bonusStats } : undefined,
    promotionHistory: [],
    isProtagonist: options?.isProtagonist,
  };

  const stats = computeUnitStats(temp);
  temp.maxHp = stats.maxHp;
  temp.currentHp = stats.maxHp;
  return temp;
}

/**
 * 单位占用的统御消耗：担任小队队长时仅占 50% 统御（向下取整）
 */
export function getUnitLeadershipCost(
  unit: UnitInstance,
  isLeader = false
): number {
  const cls = classRegistry.get(unit.classId);
  const base = cls?.leadershipCost ?? 8;
  return isLeader ? Math.floor(base * 0.5) : base;
}

export function getSquadLeadershipUsed(
  squad: Squad,
  unitsById: Record<string, UnitInstance>
): number {
  let total = 0;
  for (const uid of squad.unitIds) {
    const u = unitsById[uid];
    if (!u) continue;
    total += getUnitLeadershipCost(u, uid === squad.leaderUnitId);
  }
  return total;
}

/**
 * 小队有效统御上限：
 * 玩家方 = 队长当前统御属性 + 全局统御奖励(globalLeadershipBonus) + 遗物统御加成
 * 敌方 = 预设 squad.maxLeadership
 */
export function getEffectiveMaxLeadership(
  squad: Squad,
  unitsById: Record<string, UnitInstance>,
  globalLeadershipBonus = 0,
  relicIds: readonly string[] = []
): number {
  if (squad.faction === 'enemy') {
    return squad.maxLeadership;
  }
  const leader =
    unitsById[squad.leaderUnitId] ??
    (squad.unitIds.length > 0 ? unitsById[squad.unitIds[0]] : undefined);
  const leaderLeadership = leader ? computeUnitStats(leader, relicIds).leadership : 14;
  const clampedGlobal = Math.min(MAX_GLOBAL_LEADERSHIP_BONUS, Math.max(0, globalLeadershipBonus));
  let relicBonus = 0;
  for (const rId of relicIds) {
    relicBonus += relicRegistry.get(rId)?.modifiers.leadershipBonus ?? 0;
  }
  return Math.max(8, leaderLeadership + clampedGlobal + relicBonus);
}

export interface SquadLeadershipStatus {
  used: number;
  max: number;
  overcap: number;
  /** 超载惩罚百分比：每超出 1 点统御，全队攻/魔/防/抗/速/闪 -2%（上限 -50%） */
  penaltyPct: number;
}

export function getSquadLeadershipStatus(
  squad: Squad,
  unitsById: Record<string, UnitInstance>,
  globalLeadershipBonus = 0,
  relicIds: readonly string[] = []
): SquadLeadershipStatus {
  const used = getSquadLeadershipUsed(squad, unitsById);
  const max = getEffectiveMaxLeadership(squad, unitsById, globalLeadershipBonus, relicIds);
  const overcap = squad.faction === 'player' ? Math.max(0, used - max) : 0;
  const penaltyPct = Math.min(50, overcap * 2);
  return { used, max, overcap, penaltyPct };
}

export interface SquadMobilityDetails {
  moveRange: number;
  moveBreakdown: string[];
  attackRange: { min: number; max: number };
  rangeBreakdown: string[];
}

/**
 * 透明成体系的部队机动与射程规则：
 * 【移动力 Move】：
 *  1. 基础值 = 队长（Leader）职业的基础移动力（重甲4 / 步兵&弓手5 / 骑兵6 / 3阶铁骑7）
 *  2. 队长速度加成 = 队长有效 SPD 每满 18 点 +1 格（上限 +2）
 *  3. 编队协同：全队存活成员均为骑兵时「轻骑疾行 +1」；若超半数为重甲且队长非重甲则「重甲拖累 -1」
 *  4. 遗物加成：叠加 moveRangeBonus
 *
 * 【接战攻击射程 Range】：
 *  1. 基础值 = 队长职业的基础射程（近战1 / 远程法系1-2 / 3阶远程大法师1-3）
 *  2. 远程支援协同：若队长为近战（射程1），但队内存活的远程/施法成员 >= 2 人，解锁「远程掩护射程 1-2」
 *  3. 高地/堡垒地形加成：站在乱石高地(hill)或铁誓堡垒(fort)且队内有远程/施法单位时，最大射程 +1
 *  4. 遗物加成：叠加 attackRangeBonus
 */
export function getSquadMobilityDetails(
  squad: Squad,
  unitsById: Record<string, UnitInstance>,
  relicIds: readonly string[] = [],
  standingTerrain?: TerrainType
): SquadMobilityDetails {
  const activeRelics = squad.faction === 'player' ? relicIds : [];
  const aliveUnits = squad.unitIds
    .map((id) => unitsById[id])
    .filter((u): u is UnitInstance => Boolean(u && u.currentHp > 0));

  const leader =
    (unitsById[squad.leaderUnitId] && unitsById[squad.leaderUnitId].currentHp > 0
      ? unitsById[squad.leaderUnitId]
      : aliveUnits[0]) ?? unitsById[squad.leaderUnitId];

  const leaderCls = leader ? classRegistry.get(leader.classId) : undefined;
  const moveBreakdown: string[] = [];
  const rangeBreakdown: string[] = [];

  // ---- Move Range ----
  let moveRange = leaderCls?.moveRange ?? 4;
  moveBreakdown.push(`队长(${leaderCls?.name ?? '无'})基础 ${moveRange}`);

  if (leader) {
    const leaderStats = computeUnitStats(leader, activeRelics);
    const spdBonus = Math.min(2, Math.floor(leaderStats.spd / 18));
    if (spdBonus > 0) {
      moveRange += spdBonus;
      moveBreakdown.push(`队长速度(${leaderStats.spd}) +${spdBonus}`);
    }
  }

  if (aliveUnits.length > 0) {
    const classes = aliveUnits
      .map((u) => classRegistry.get(u.classId))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
    const allCavalry = classes.length > 0 && classes.every((c) => c.tags.includes('cavalry'));
    const armoredCount = classes.filter((c) => c.tags.includes('armored')).length;
    const leaderIsArmored = Boolean(leaderCls?.tags.includes('armored'));

    if (allCavalry) {
      moveRange += 1;
      moveBreakdown.push('全骑兵疾行 +1');
    } else if (!leaderIsArmored && armoredCount > classes.length / 2) {
      moveRange = Math.max(3, moveRange - 1);
      moveBreakdown.push('重甲过半拖累 -1');
    }
  }

  let relicMove = 0;
  let relicRange = 0;
  for (const rId of activeRelics) {
    const mod = relicRegistry.get(rId)?.modifiers;
    relicMove += mod?.moveRangeBonus ?? 0;
    relicRange += mod?.attackRangeBonus ?? 0;
  }
  if (relicMove !== 0) {
    moveRange += relicMove;
    moveBreakdown.push(`遗物机动 +${relicMove}`);
  }

  // ---- Attack Range ----
  let maxRange = leaderCls?.attackRange.max ?? 1;
  rangeBreakdown.push(`队长基础射程 1-${maxRange}`);

  const rangedMemberCount = aliveUnits.filter((u) => {
    const c = classRegistry.get(u.classId);
    return c && c.attackRange.max >= 2;
  }).length;

  if (maxRange === 1 && rangedMemberCount >= 2) {
    maxRange = 2;
    rangeBreakdown.push(`后排远程协同(${rangedMemberCount}人) → 2格`);
  }

  if (
    (standingTerrain === 'hill' || standingTerrain === 'fort') &&
    (maxRange >= 2 || rangedMemberCount >= 1)
  ) {
    maxRange += 1;
    rangeBreakdown.push(`${standingTerrain === 'fort' ? '堡垒' : '高地'}俯射 +1`);
  }

  if (relicRange > 0) {
    maxRange += relicRange;
    rangeBreakdown.push(`遗物射程 +${relicRange}`);
  }

  return {
    moveRange: Math.max(2, Math.min(10, moveRange)),
    moveBreakdown,
    attackRange: { min: 1, max: Math.max(1, Math.min(4, maxRange)) },
    rangeBreakdown,
  };
}

export function getSquadMoveRange(
  squad: Squad,
  unitsById: Record<string, UnitInstance>,
  relicIds: readonly string[] = []
): number {
  return getSquadMobilityDetails(squad, unitsById, relicIds).moveRange;
}

export function getSquadAttackRange(
  squad: Squad,
  unitsById: Record<string, UnitInstance>,
  relicIds: readonly string[] = [],
  standingTerrain?: TerrainType
): { min: number; max: number } {
  return getSquadMobilityDetails(squad, unitsById, relicIds, standingTerrain).attackRange;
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

export function awardUnitXp(
  unit: UnitInstance,
  xpGain: number,
  relicIds: readonly string[] = []
): { unit: UnitInstance; leveledUp: boolean } {
  let xpBonusPct = 0;
  for (const rId of relicIds) {
    xpBonusPct += relicRegistry.get(rId)?.modifiers.xpBonusPct ?? 0;
  }
  const scaledGain = Math.round(xpGain * (1 + xpBonusPct / 100));

  const maxLevel = getClassMaxLevel(unit.classId);
  if (unit.level >= maxLevel) {
    return { unit: { ...unit, level: maxLevel, xp: 0 }, leveledUp: false };
  }

  let nextXp = unit.xp + scaledGain;
  let nextLevel = unit.level;
  let leveledUp = false;

  while (nextLevel < maxLevel && nextXp >= xpNeededForLevel(nextLevel)) {
    nextXp -= xpNeededForLevel(nextLevel);
    nextLevel += 1;
    leveledUp = true;
  }

  if (nextLevel >= maxLevel) {
    nextXp = 0;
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

export function canPromoteUnit(
  unit: UnitInstance,
  targetClassId?: string
): { ok: boolean; reason?: string; requiredLevel: number } {
  const currentCls = classRegistry.get(unit.classId);
  if (!currentCls) {
    return { ok: false, reason: '未知职业', requiredLevel: 99 };
  }
  const requiredLevel = TIER_MAX_LEVEL[currentCls.tier];
  if (currentCls.promotionTargets.length === 0) {
    return { ok: false, reason: '已达最高阶位或不可转职', requiredLevel };
  }
  if (targetClassId && !currentCls.promotionTargets.includes(targetClassId)) {
    return { ok: false, reason: '不在当前职业的转职分支内', requiredLevel };
  }
  if (unit.level < requiredLevel) {
    return {
      ok: false,
      reason: `需先升至 ${currentCls.tier} 阶满级（Lv.${requiredLevel}）方可进阶`,
      requiredLevel,
    };
  }
  return { ok: true, requiredLevel };
}

/**
 * 体系化三阶转职进阶：
 * 1. 必须达到当前阶位满级（1阶 Lv.20 -> 2阶；2阶 Lv.20 -> 3阶）。
 * 2. 完整保留进阶前通过升级积累的全部成长属性（含统御力）与 bonusStats，并叠加高阶职业基础优势。
 * 3. 等级重置为 Lv.1、经验清零，从而在新阶位按更高成长率重新升级成长！
 */
export function promoteUnit(
  unit: UnitInstance,
  targetClassId: string,
  ignoreLevelCap = false
): UnitInstance {
  const currentCls = classRegistry.getOrThrow(unit.classId);
  if (!currentCls.promotionTargets.includes(targetClassId)) {
    throw new Error(`Cannot promote ${unit.classId} to ${targetClassId}`);
  }
  const check = canPromoteUnit(unit, targetClassId);
  if (!ignoreLevelCap && !check.ok) {
    throw new Error(check.reason ?? 'Promotion requirements not met');
  }

  const targetCls = classRegistry.getOrThrow(targetClassId);

  // Compute total pre-promotion stats (without external relics)
  const preStats = computeUnitStats(unit, []);

  // Preserve ALL earned growth & bonus stats from previous tier(s) cleanly!
  // New Lv.1 stat = targetCls.baseStats[k] + nextBonus[k], guaranteed >= preStats[k] + promotion boost.
  // Leadership does not infinitely stack across tiers; instead keep protagonist's initial
  // leadership advantage cleanly onto the new tier's leadership baseline (18->30->42)!
  const carryoverKeys: Array<keyof BaseStats> = [
    'maxHp',
    'atk',
    'mag',
    'def',
    'res',
    'spd',
    'crit',
    'acc',
    'eva',
  ];
  const nextBonus: Partial<BaseStats> = { ...(unit.bonusStats ?? {}) };
  for (const k of carryoverKeys) {
    const earnedAboveOldBase = Math.max(0, preStats[k] - currentCls.baseStats[k]);
    const minToKeepCurrent = Math.max(0, preStats[k] - targetCls.baseStats[k]);
    nextBonus[k] = Math.max(earnedAboveOldBase, minToKeepCurrent);
  }
  // Ensure leadership never drops on promotion while staying tightly bounded around tier curve
  const oldLead = preStats.leadership;
  const newBaseLead = targetCls.baseStats.leadership ?? 30;
  const protagonistInitialBonus = unit.bonusStats?.leadership ?? 0;
  nextBonus.leadership = Math.max(protagonistInitialBonus, oldLead - newBaseLead);

  const promoted: UnitInstance = {
    ...unit,
    classId: targetClassId,
    level: 1, // 等级清零重置为 1 级，开启新阶成长！
    xp: 0,
    skillIds: [...targetCls.defaultSkills],
    bonusStats: nextBonus,
    promotionHistory: [...(unit.promotionHistory ?? []), unit.classId],
  };

  const newStats = computeUnitStats(promoted, []);
  const hpRatio = unit.currentHp / Math.max(1, unit.maxHp);
  promoted.maxHp = newStats.maxHp;
  promoted.currentHp = Math.max(1, Math.round(newStats.maxHp * Math.max(hpRatio, 0.75)));

  return promoted;
}

export function canPlaceUnitInSquad(
  squad: Squad,
  unit: UnitInstance,
  row: GridRow,
  col: GridCol,
  unitsById: Record<string, UnitInstance>,
  globalLeadershipBonus = 0,
  relicIds: readonly string[] = []
): { ok: boolean; reason?: string; willOvercap?: boolean; overcapAmount?: number; penaltyPct?: number } {
  const alreadyInSquad = squad.unitIds.includes(unit.id);

  const maxMembers = getSquadMaxMembers(squad, unitsById);
  if (!alreadyInSquad) {
    if (squad.unitIds.length >= maxMembers) {
      const leader = unitsById[squad.leaderUnitId];
      const tier = leader ? classRegistry.get(leader.classId)?.tier ?? 1 : 1;
      return {
        ok: false,
        reason: `${tier}阶队长最多率领 ${maxMembers} 名成员（升阶可扩编至 ${Math.min(6, maxMembers + 1)} 人）`,
      };
    }
  }

  const occupant = squad.unitIds
    .map((id) => unitsById[id])
    .find((u) => u && u.id !== unit.id && u.row === row && u.col === col);

  if (occupant && !alreadyInSquad) {
    return { ok: false, reason: '该格位已被其他成员占用' };
  }

  const used = getSquadLeadershipUsed(squad, unitsById);
  const addedCost = alreadyInSquad
    ? 0
    : getUnitLeadershipCost(unit, squad.unitIds.length === 0);
  const maxL = getEffectiveMaxLeadership(squad, unitsById, globalLeadershipBonus, relicIds);
  const overcapAmount = Math.max(0, used + addedCost - maxL);
  const penaltyPct = Math.min(50, overcapAmount * 2);

  return {
    ok: true,
    willOvercap: overcapAmount > 0,
    overcapAmount,
    penaltyPct,
  };
}
