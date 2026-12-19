// ============================================================================
// Pure TypeScript Roster, 3x3 Squad Formation, Mobility & 3-Tier Promotion Manager
// ============================================================================

import type {
  BaseStats,
  EquipmentDef,
  EquipmentInstance,
  Faction,
  GridCol,
  GridRow,
  OfficerRankId,
  Squad,
  TerrainType,
  UnitGender,
  UnitInstance,
} from './types';
import {
  classRegistry,
  doctrineRegistry,
  equipmentRegistry,
  getCustomDifficultyConfig,
  relicRegistry,
} from './registries';
import { getOfficerRankDef, getRankQuotaForChapter } from '../data/ranks';
import {
  computeUnitStats,
  getClassMaxLevel,
  TIER_MAX_LEVEL,
  xpNeededForLevel,
} from './statCalculator';

export const MAX_PLAYER_SQUADS = 16;

/** 全员皆可担任队长，带队上限由队长的「官职」决定（无官3人，旗官4人…铁誓大将军9人满编） */
export function canUnitBeCaptain(unit: UnitInstance | undefined): boolean {
  return Boolean(unit);
}

export function getSquadMaxMembers(
  squad: Squad,
  unitsById: Record<string, UnitInstance>
): number {
  if (squad.faction === 'enemy') return 9;
  const leader =
    unitsById[squad.leaderUnitId] ??
    (squad.unitIds.length > 0 ? unitsById[squad.unitIds[0]] : undefined);
  return getOfficerRankDef(leader?.officerRank).maxMembers;
}

export function getUsedRankCounts(
  unitsById: Record<string, UnitInstance>
): Record<OfficerRankId, number> {
  const counts: Record<OfficerRankId, number> = {
    unranked: 0,
    banner_officer: 0,
    captain: 0,
    commandant: 0,
    deputy_general: 0,
    garrison_general: 0,
    grand_general: 0,
  };
  for (const u of Object.values(unitsById)) {
    const r = u.officerRank ?? 'unranked';
    counts[r] = (counts[r] ?? 0) + 1;
  }
  return counts;
}

export function canAssignOfficerRank(
  unitId: string,
  targetRank: OfficerRankId,
  chapter: number,
  unitsById: Record<string, UnitInstance>
): { ok: boolean; reason?: string; used: number; quota: number } {
  const quota = getRankQuotaForChapter(targetRank, chapter);
  const usedCounts = getUsedRankCounts(unitsById);
  const currentRank = unitsById[unitId]?.officerRank ?? 'unranked';
  const used = usedCounts[targetRank] ?? 0;
  if (targetRank === 'unranked' || currentRank === targetRank) {
    return { ok: true, used, quota };
  }
  if (quota <= 0) {
    const def = getOfficerRankDef(targetRank);
    return {
      ok: false,
      reason: `【${def.name}】将在第 ${def.unlockChapter} 章解锁封授名额`,
      used,
      quota,
    };
  }
  if (used >= quota) {
    const def = getOfficerRankDef(targetRank);
    return {
      ok: false,
      reason: `【${def.name}】编制已满（${used}/${quota}），可先卸任其他将领或推进章节扩编`,
      used,
      quota,
    };
  }
  return { ok: true, used, quota };
}

/** Scores how well an EquipmentDef fits a unit's role for One-Click Smart Auto-Equip */
export function scoreEquipmentForUnit(unit: UnitInstance, eq: EquipmentDef): number {
  const cls = classRegistry.get(unit.classId);
  const role = cls?.role ?? 'striker';
  let score = eq.rarity === 'legendary' ? 400 : eq.rarity === 'rare' ? 200 : 80;
  if (eq.roleAffinity && eq.roleAffinity.includes(role)) {
    score += 650;
  }
  const s = eq.statBonus ?? {};
  const isMagic = role === 'arcane' || role === 'support';
  const isTank = role === 'vanguard';
  score += (s.ap ?? 0) * 320 + (s.pp ?? 0) * (isTank || role === 'support' ? 260 : 180);
  score += (s.maxHp ?? 0) * (isTank ? 4.2 : 1.5);
  score += (s.def ?? 0) * (isTank ? 12 : 3.5);
  score += (s.res ?? 0) * (isTank || role === 'support' ? 10 : 3.5);
  score += (s.atk ?? 0) * (isMagic ? 0.5 : 14);
  score += (s.mag ?? 0) * (isMagic ? 15 : 0.5);
  score += (s.spd ?? 0) * (role === 'cavalry' || role === 'ranged' ? 11 : 6);
  score += (s.crit ?? 0) * (role === 'ranged' || role === 'striker' ? 8 : 3.5);
  score += (s.acc ?? 0) * 3 + (s.eva ?? 0) * 4;
  score += (eq.damageBonusPct ?? 0) * 10 + (eq.lifestealPct ?? 0) * 350 + (eq.ignoreDefPct ?? 0) * 300;
  if (eq.startingStatus) score += 85;
  return score;
}

/**
 * Hidden First-Priority Class Auto-Equip:
 * 1. ONLY distributes currently UNOWNED (unequipped) items — never strips or shuffles already-equipped gear!
 * 2. Matches each unowned item strictly to its hidden first-priority role (`primaryRole ?? roleAffinity[0]`,
 *    skipping universal 6-role items like Grand Marshal Seal so the player assigns those manually).
 * 3. Ranks candidate units strictly by: Protagonist -> Class Tier -> Level (descending).
 * 4. Equips to the highest-priority matching unit with an EMPTY slot; anything unmatched stays unowned for manual choice!
 */
export function computeSmartAutoEquip(
  targetUnitIds: string[],
  unitsById: Record<string, UnitInstance>,
  equipmentInventory: Record<string, EquipmentInstance>
): {
  assignments: Record<string, { weaponUid?: string; accessoryUid?: string }>;
  equippedCount: number;
  unassignedCount: number;
} {
  // Identify every item currently worn by ANY unit in the roster — NEVER touch already-equipped gear!
  const alreadyEquippedUids = new Set<string>();
  for (const u of Object.values(unitsById)) {
    if (u.weaponUid) alreadyEquippedUids.add(u.weaponUid);
    if (u.accessoryUid) alreadyEquippedUids.add(u.accessoryUid);
  }

  const rarityOrder: Record<EquipmentDef['rarity'], number> = {
    legendary: 3,
    rare: 2,
    common: 1,
  };

  const unownedItems = Object.values(equipmentInventory)
    .filter((inst) => !alreadyEquippedUids.has(inst.uid))
    .map((inst) => ({ uid: inst.uid, def: equipmentRegistry.get(inst.defId) }))
    .filter((entry): entry is { uid: string; def: EquipmentDef } => Boolean(entry.def))
    .sort((a, b) => {
      const rDiff = rarityOrder[b.def.rarity] - rarityOrder[a.def.rarity];
      if (rDiff !== 0) return rDiff;
      return b.def.price - a.def.price;
    });

  // Sort candidate units strictly by: Protagonist -> Tier -> Level descending
  const orderedUnits = targetUnitIds
    .map((id) => unitsById[id])
    .filter((u): u is UnitInstance => Boolean(u))
    .sort((a, b) => {
      const pDiff = Number(Boolean(b.isProtagonist)) - Number(Boolean(a.isProtagonist));
      if (pDiff !== 0) return pDiff;
      const tDiff =
        (classRegistry.get(b.classId)?.tier ?? 1) - (classRegistry.get(a.classId)?.tier ?? 1);
      if (tDiff !== 0) return tDiff;
      return b.level - a.level;
    });

  // Track currently occupied slots (preserving all existing gear on units)
  const slotFilled: Record<string, { weapon: boolean; accessory: boolean }> = {};
  for (const u of orderedUnits) {
    slotFilled[u.id] = {
      weapon: Boolean(u.weaponUid),
      accessory: Boolean(u.accessoryUid),
    };
  }

  const assignments: Record<string, { weaponUid?: string; accessoryUid?: string }> = {};
  let equippedCount = 0;
  let unassignedCount = 0;

  for (const item of unownedItems) {
    const def = item.def;
    // Resolve hidden first-priority role (universal 6-role items stay unassigned for player choice)
    const primaryRole =
      def.primaryRole ??
      (def.roleAffinity && def.roleAffinity.length > 0 && def.roleAffinity.length < 6
        ? def.roleAffinity[0]
        : undefined);

    if (!primaryRole) {
      unassignedCount++;
      continue;
    }

    const receiver = orderedUnits.find((u) => {
      const cls = classRegistry.get(u.classId);
      if (!cls || cls.role !== primaryRole) return false;
      return def.slot === 'weapon' ? !slotFilled[u.id].weapon : !slotFilled[u.id].accessory;
    });

    if (!receiver) {
      unassignedCount++;
      continue;
    }

    if (!assignments[receiver.id]) assignments[receiver.id] = {};
    if (def.slot === 'weapon') {
      assignments[receiver.id].weaponUid = item.uid;
      slotFilled[receiver.id].weapon = true;
    } else {
      assignments[receiver.id].accessoryUid = item.uid;
      slotFilled[receiver.id].accessory = true;
    }
    equippedCount++;
  }

  return { assignments, equippedCount, unassignedCount };
}

export interface CharacterPreset {
  name: string;
  gender: UnitGender;
  bio: string;
}

/** 我方全女性专属中式姓名与背景资料库（84 名不重名女将，零重复覆盖整局军团） */
export const CHINESE_PLAYER_PRESETS: CharacterPreset[] = [
  { name: '沈惊鸿', gender: 'female', bio: '出身江南剑门，身法如惊鸿掠影，誓以长剑斩破长夜。' },
  { name: '谢清漪', gender: 'female', bio: '北疆边关将门之女，熟谙重盾布防与长戟列阵。' },
  { name: '陆昭宁', gender: 'female', bio: '关中名门之后，临危不乱，擅以精准箭术压制敌方后阵。' },
  { name: '顾疏影', gender: 'female', bio: '博通兵法与秘术的才女，弃笔从戎以烈焰焚敌。' },
  { name: '白芷兰', gender: 'female', bio: '冷峻孤高的寒刃剑姬，曾独守残桥拒敌三日不退。' },
  { name: '燕无双', gender: 'female', bio: '铁骑世家传人，纵马冲阵时气势如雷霆万钧。' },
  { name: '江晚晴', gender: 'female', bio: '医家传人兼修圣光祷言，总在血战最烈处救死扶伤。' },
  { name: '霍青桐', gender: 'female', bio: '朔风轻骑女将，善千里奔袭直捣敌军中军大帐。' },
  { name: '楚云歌', gender: 'female', bio: '幽谷游侠，黑羽长弓百步穿杨，箭无虚发。' },
  { name: '萧寒玉', gender: 'female', bio: '身披玄铁重甲的沉默女卫，以坚盾筑起不破城墙。' },
  { name: '秦明月', gender: 'female', bio: '果决凛然的审判圣女，专以圣焰净化不死军团。' },
  { name: '温素问', gender: 'female', bio: '温润如玉的军中女司祭，危难之际总能稳住军心。' },
  { name: '傅青霜', gender: 'female', bio: '精研咒印与古籍的秘术师，擅长以诅咒瓦解强敌。' },
  { name: '程灵素', gender: 'female', bio: '通晓百草与圣愈秘法的医女，令战团续航倍增。' },
  { name: '凌霜华', gender: 'female', bio: '雪原弓弩名手，绞盘重弩可洞穿最厚重的铁甲。' },
  { name: '韩映雪', gender: 'female', bio: '身经百战的女佣兵统领，手持重戟专破敌方骑兵冲锋。' },
  { name: '唐婉清', gender: 'female', bio: '出身机巧世家，善用连弩与伏击战术击溃敌军。' },
  { name: '柳如烟', gender: 'female', bio: '掌控余烬之火的流浪炎术士，烈焰之下重甲尽熔。' },
  { name: '赵云舒', gender: 'female', bio: '银甲白马的常胜女枪将，七进七出护卫全军周全。' },
  { name: '司徒岚', gender: 'female', bio: '天生神力的破城女战将，挥舞重刃粉碎一切盾墙。' },
  { name: '上官仪', gender: 'female', bio: '礼法世家出身的骑士团女参谋，严谨而重信义。' },
  { name: '周疏桐', gender: 'female', bio: '性情洒脱的江湖女剑客，反击剑法出神入化。' },
  { name: '南宫婉', gender: 'female', bio: '圣堂高阶修女，祷词如晨光驱散血月阴霾。' },
  { name: '段语嫣', gender: 'female', bio: '身手矫健的轻步兵女将，总能险之又险避开致命斩击。' },
  { name: '孟凝霜', gender: 'female', bio: '黑石关守城女老兵，盾牌上的每道划痕都是勋章。' },
  { name: '苏清澜', gender: 'female', bio: '寒江渡口走出的女枪骑，枪出如龙破阵无双。' },
  { name: '魏知微', gender: 'female', bio: '礼贤下士的游侠女首领，麾下战团号令如一。' },
  { name: '姜玉衡', gender: 'female', bio: '聪慧过人的军中谋女，精通元素奥秘与阵法调度。' },
  { name: '沈南枝', gender: 'female', bio: '南境林海出身的女斥候，善在密林中布设致命伏击。' },
  { name: '谢流萤', gender: 'female', bio: '夜战成名的星辉法师，指尖流火照亮漆黑战场。' },
  { name: '陆知许', gender: 'female', bio: '镇守关隘的铁甲女旗手，誓死不让战旗倒下。' },
  { name: '顾轻舟', gender: 'female', bio: '江畔水师旧部女骑手，渡河突袭快若惊雷。' },
  { name: '白露霜', gender: 'female', bio: '北境寒霜弓手，极寒风雪中仍能精准命中百步目标。' },
  { name: '苏挽月', gender: 'female', bio: '月下独舞的弯刀女剑士，身姿轻盈却杀气凛然。' },
  { name: '江语冰', gender: 'female', bio: '冷静沉着的冰霜秘术师，以寒咒锁死敌军前排。' },
  { name: '楚听澜', gender: 'female', bio: '东海旧港出身的女长戟兵，稳如礁石不可撼动。' },
  { name: '秦画屏', gender: 'female', bio: '名门闺秀投身军旅，以精妙连弩守卫商道平安。' },
  { name: '温玉蝉', gender: 'female', bio: '轻功卓越的女游侠，专司绕后点杀敌方脆皮法师。' },
  { name: '傅晚照', gender: 'female', bio: '黄昏古堡的守夜女骑士，长枪所指敌阵溃散。' },
  { name: '程知夏', gender: 'female', bio: '烈日炎法学徒，以炽热火雨灼烧成片敌军。' },
  { name: '凌寒烟', gender: 'female', bio: '霜狼隘口走出的重甲女卫，盾撞之力撼动山岳。' },
  { name: '唐青瓷', gender: 'female', bio: '工坊女匠师兼弩手，亲手改良的钢弩威力惊人。' },
  { name: '柳扶疏', gender: 'female', bio: '山林草药世家出身，随军施展圣愈之风挽救伤员。' },
  { name: '萧画眉', gender: 'female', bio: '英姿飒爽的轻骑女校尉，冲锋陷阵总在最前。' },
  { name: '花辞树', gender: 'female', bio: '落花剑派传人，双剑交错间令强敌无从招架。' },
  { name: '花锦瑟', gender: 'female', bio: '以琴音配合圣堂祷文鼓舞士气的军中祭司。' },
  { name: '韩霜降', gender: 'female', bio: '秋末雪原成名的猎鹰女射手，专克敌方重骑。' },
  { name: '孟惊蛰', gender: 'female', bio: '雷厉风行的女突击手，总在开战瞬间撕破防线。' },
  { name: '裴若兰', gender: 'female', bio: '幽兰般沉静的重甲圣卫，以生命守护身旁同袍。' },
  { name: '裴初见', gender: 'female', bio: '年少成名的女铁骑，长枪直刺敌将面门毫不手软。' },
  { name: '叶采薇', gender: 'female', bio: '曾游历四方的治愈修女，仁心与勇毅并存。' },
  { name: '叶星遥', gender: 'female', bio: '观星塔秘术女学者，能召唤星落秘焰覆盖敌阵。' },
  { name: '叶枕书', gender: 'female', bio: '博览古战史的军团书记官，亲自持剑上阵指挥。' },
  { name: '林听雨', gender: 'female', bio: '雨夜伏击从未失手的神弩女将，沉稳如水。' },
  { name: '林暮雪', gender: 'female', bio: '长居北境雪原的女重骑，风雪之中势不可挡。' },
  { name: '陆清欢', gender: 'female', bio: '爽朗豪迈的女戟士，以大开大合的戟法横扫千军。' },
  { name: '陆寒酥', gender: 'female', bio: '精于防守反击的女盾士，常于绝境中反败为胜。' },
  { name: '沈辞忧', gender: 'female', bio: '温婉坚毅的圣堂医女，总能及时驱散致命诅咒。' },
  { name: '沈暮雪', gender: 'female', bio: '雪夜单骑破敌营的女先锋，令血月叛军闻风丧胆。' },
  { name: '楚明瑟', gender: 'female', bio: '擅长远程精准狙杀的女弓手，眼神锐利如鹰。' },
  { name: '楚云岫', gender: 'female', bio: '隐居山谷的秘法女术士，为守护黎民毅然出山。' },
  { name: '顾秋水', gender: 'female', bio: '剑光如秋水寒霜的女剑圣门徒，连斩迅捷无匹。' },
  { name: '顾烟波', gender: 'female', bio: '烟波浩渺水乡出身的女轻骑，机动灵巧难以捉摸。' },
  { name: '白栖梧', gender: 'female', bio: '凤栖梧桐般高洁的圣堂女审判官，圣光灼魔。' },
  { name: '白清商', gender: 'female', bio: '精研咒法与星象的秘术女导师，法力深不可测。' },
  { name: '苏锦书', gender: 'female', bio: '商队护卫出身的女刀客，实战经验老道沉稳。' },
  { name: '苏疏桐', gender: 'female', bio: '出身边城卫所的女重甲兵，铁盾所向坚不可摧。' },
  { name: '谢宛清', gender: 'female', bio: '举止优雅的贵族女骑士，冲阵时却凌厉非凡。' },
  { name: '谢琼华', gender: 'female', bio: '佩带祖传长弓的边疆女猎手，百发百中。' },
  { name: '秦语冰', gender: 'female', bio: '沉默冷静的秘术女战将，以炽焰熔解敌方堡垒。' },
  { name: '程素心', gender: 'female', bio: '慈悲济世的圣光修女，只要她在便无人轻易倒下。' },
  { name: '程月明', gender: 'female', bio: '月夜巡防的铁誓女斥候，轻步迅捷洞悉敌情。' },
  { name: '凌若虚', gender: 'female', bio: '身形灵动的女剑舞者，闪避如风反击致命。' },
  { name: '凌霄雪', gender: 'female', bio: '立誓光复故土的女龙骑，战旗高扬士气如虹。' },
  { name: '唐疏梅', gender: 'female', bio: '寒梅傲雪般坚韧的女弩手，越是逆境越发沉着。' },
  { name: '柳轻眉', gender: 'female', bio: '箭术精妙的女游侠，善用连射压制敌方阵线。' },
  { name: '柳依依', gender: 'female', bio: '看似柔弱实则法力惊人的女术士，咒印百试百灵。' },
  { name: '萧静姝', gender: 'female', bio: '镇静自若的盾墙女卫，替全队挡下无数箭雨。' },
  { name: '萧映月', gender: 'female', bio: '银甲映月的女圣骑，攻守兼备堪称军中楷模。' },
  { name: '花未眠', gender: 'female', bio: '彻夜守望营地的女枪兵，从未让夜袭得逞。' },
  { name: '花映月', gender: 'female', bio: '擅长圣焰净化的女祭司，驱暗迎光永不退缩。' },
  { name: '韩青黛', gender: 'female', bio: '出身书香门第的女法师，以典籍奥术焚尽强敌。' },
  { name: '孟听荷', gender: 'female', bio: '江南水乡女剑士，剑势连绵不绝如骤雨打荷。' },
  { name: '温婉仪', gender: 'female', bio: '端庄沉稳的女骑士队长，善于鼓舞士气协同作战。' },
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
    /** Optional set of already-used names in current roster/batch to prevent duplicate names */
    usedNames?: ReadonlySet<string>;
  }
): UnitInstance {
  const cls = classRegistry.getOrThrow(classId);
  const id = options?.id ?? `unit_${Date.now().toString(36)}_${unitSeq++}`;
  const faction: Faction = options?.faction ?? (cls.enemyOnly ? 'enemy' : 'player');
  const pool = faction === 'enemy' ? WESTERN_ENEMY_PRESETS : CHINESE_PLAYER_PRESETS;
  const presetIdx = options?.seedIndex ?? unitSeq;

  // Prefer unused names when usedNames is provided (zero duplicate player names!)
  let preset = pool[Math.abs(presetIdx) % pool.length];
  if (options?.usedNames && options.usedNames.size > 0 && !options.name) {
    const unused = pool.filter((p) => !options.usedNames!.has(p.name));
    if (unused.length > 0) {
      preset = unused[Math.abs(presetIdx) % unused.length];
    }
  }
  let resolvedName = options?.name ?? preset.name;
  if (faction === 'player' && options?.usedNames && options.usedNames.has(resolvedName) && !options.name) {
    // Fallback suffix only if all 84 unique names are exhausted
    const suffixes = ['·二', '·三', '·四', '·五', '·六'];
    for (const sfx of suffixes) {
      if (!options.usedNames.has(`${resolvedName}${sfx}`)) {
        resolvedName = `${resolvedName}${sfx}`;
        break;
      }
    }
  }

  // Player units obey 20/40/60 tier promotion caps; enemy units may freely exceed tier caps via custom levelOffset / Endless!
  const maxLvl = faction === 'enemy' ? 250 : getClassMaxLevel(classId);
  const clampedLevel = Math.max(1, Math.min(maxLvl, level));

  const temp: UnitInstance = {
    id,
    name: resolvedName,
    gender: faction === 'player' ? 'female' : (options?.gender ?? preset.gender),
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
 * 自动同步未手动改名的小队名称为 `${队长姓名}战团`，并自动去重防止重名
 */
export function syncSquadAutoNames(
  squads: Squad[],
  unitsById: Record<string, UnitInstance>
): Squad[] {
  const usedNames = new Set<string>();
  // Reserve custom names first
  for (const sq of squads) {
    if (sq.faction === 'player' && sq.customName && sq.name.trim()) {
      usedNames.add(sq.name.trim());
    }
  }

  const suffixes = ['', ' Ⅱ', ' Ⅲ', ' Ⅳ', ' Ⅴ', ' Ⅵ', ' Ⅶ', ' Ⅷ'];
  return squads.map((sq) => {
    if (sq.faction !== 'player' || sq.customName) return sq;
    const leader =
      unitsById[sq.leaderUnitId] ??
      (sq.unitIds.length > 0 ? unitsById[sq.unitIds[0]] : undefined);
    const baseName = leader ? `${leader.name}战团` : '待命战团';
    let candidate = baseName;
    for (let i = 0; i < suffixes.length; i++) {
      const attempt = `${baseName}${suffixes[i]}`;
      if (!usedNames.has(attempt)) {
        candidate = attempt;
        break;
      }
    }
    usedNames.add(candidate);
    if (candidate === sq.name) return sq;
    return { ...sq, name: candidate };
  });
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

  // Officer Rank & Squad Doctrine Mobility/Range bonuses
  let extraRangedRange = 0;
  if (squad.faction === 'player' && leader) {
    const rankDef = getOfficerRankDef(leader.officerRank);
    if (rankDef.aura.moveRangeBonus) {
      moveRange += rankDef.aura.moveRangeBonus;
      moveBreakdown.push(`${rankDef.name}光环 +${rankDef.aura.moveRangeBonus}`);
    }
    if (rankDef.aura.rangedRangeBonus) {
      extraRangedRange += rankDef.aura.rangedRangeBonus;
    }
  }
  if (squad.doctrineId) {
    const doc = doctrineRegistry.get(squad.doctrineId);
    const mod = doc?.levels[Math.max(0, Math.min(2, (squad.doctrineLevel ?? 1) - 1))];
    if (mod?.moveRangeBonus) {
      moveRange += mod.moveRangeBonus;
      moveBreakdown.push(`${doc?.name} +${mod.moveRangeBonus}`);
    }
    if (mod?.rangedRangeBonus) {
      extraRangedRange += mod.rangedRangeBonus;
    }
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

  if (extraRangedRange > 0 && (maxRange >= 2 || rangedMemberCount >= 1)) {
    maxRange += extraRangedRange;
    rangeBreakdown.push(`官职/阵法远程协同 +${extraRangedRange}`);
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
  relicIds: readonly string[] = [],
  equipmentByUid?: Record<string, EquipmentInstance>
): { unit: UnitInstance; leveledUp: boolean; readyToPromote: boolean } {
  let xpBonusPct = 0;
  for (const rId of relicIds) {
    xpBonusPct += relicRegistry.get(rId)?.modifiers.xpBonusPct ?? 0;
  }
  const customXpMult = getCustomDifficultyConfig()?.xpMult ?? 1.0;
  const scaledGain = Math.max(1, Math.round(xpGain * (1 + xpBonusPct / 100) * customXpMult));

  const maxLevel = getClassMaxLevel(unit.classId);
  const wasMax = unit.level >= maxLevel;
  if (wasMax) {
    return { unit: { ...unit, level: maxLevel, xp: 0 }, leveledUp: false, readyToPromote: false };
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

  const newStats = computeUnitStats(updated, relicIds, undefined, { equipmentByUid });
  const hpDelta = Math.max(0, newStats.maxHp - unit.maxHp);
  updated.maxHp = newStats.maxHp;
  if (updated.currentHp > 0) {
    updated.currentHp = Math.min(newStats.maxHp, updated.currentHp + hpDelta);
  }

  const cls = classRegistry.get(updated.classId);
  const readyToPromote =
    !wasMax && nextLevel >= maxLevel && Boolean(cls && cls.promotionTargets.length > 0);

  return { unit: updated, leveledUp, readyToPromote };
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
  unitsById: Record<string, UnitInstance>
): { ok: boolean; reason?: string } {
  const alreadyInSquad = squad.unitIds.includes(unit.id);

  const maxMembers = getSquadMaxMembers(squad, unitsById);
  if (!alreadyInSquad) {
    if (squad.unitIds.length >= maxMembers) {
      const leader = unitsById[squad.leaderUnitId];
      const rankDef = getOfficerRankDef(leader?.officerRank);
      return {
        ok: false,
        reason: `队长官职【${rankDef.name}】最多率领 ${maxMembers} 人（可在「官职封授」晋封更高官职，最高至 9 人满编）`,
      };
    }
  }

  const occupant = squad.unitIds
    .map((id) => unitsById[id])
    .find((u) => u && u.id !== unit.id && u.row === row && u.col === col);

  if (occupant && !alreadyInSquad) {
    return { ok: false, reason: '该格位已被其他成员占用' };
  }

  return { ok: true };
}
