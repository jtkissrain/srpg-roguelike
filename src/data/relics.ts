import type { RelicDef } from '../engine/types';

export const ALL_RELICS: RelicDef[] = [
  {
    id: 'iron_oath_banner',
    name: '铁誓军旗',
    englishName: 'Banner of the Iron Oath',
    description: '所有我方小队最大统御值 +10，全军物理防御 +4。',
    rarity: 'rare',
    icon: 'banner',
    modifiers: {
      leadershipBonus: 10,
      statBonus: { def: 4 },
    },
  },
  {
    id: 'ashen_chalice',
    name: '灰烬圣杯',
    englishName: 'Ashen Chalice',
    description: '每场战役胜利后，全体存活成员额外回复 20% 最大生命值。',
    rarity: 'common',
    icon: 'chalice',
    modifiers: {
      healAfterBattlePct: 20,
    },
  },
  {
    id: 'forge_master_anvil',
    name: '矮人锻造徽记',
    englishName: 'Forgemaster Sigil',
    description: '全军物理攻击 +5，暴击率 +5%。',
    rarity: 'common',
    icon: 'anvil',
    modifiers: {
      statBonus: { atk: 5, crit: 5 },
    },
  },
  {
    id: 'eclipse_lantern',
    name: '日蚀古灯',
    englishName: 'Lantern of the Eclipse',
    description: '全军魔法强度 +6，魔法抗性 +5。',
    rarity: 'common',
    icon: 'lantern',
    modifiers: {
      statBonus: { mag: 6, res: 5 },
    },
  },
  {
    id: 'vanguard_bulwark_crest',
    name: '堡垒铁狮纹章',
    englishName: 'Lionheart Bulwark Crest',
    description: '所有重装前排职业（Vanguard）开战即获得 2 回合「铁壁」，生命上限 +15。',
    rarity: 'rare',
    icon: 'shield',
    modifiers: {
      statBonus: { maxHp: 15 },
      startingStatus: { statusId: 'guard_up', duration: 2, roleFilter: 'vanguard' },
    },
  },
  {
    id: 'crimson_tactician_tome',
    name: '猩红兵法典籍',
    englishName: 'Crimson War Codex',
    description: '全军初始行动点（AP）+1，速度 +3（传说遗物）。',
    rarity: 'legendary',
    icon: 'tome',
    modifiers: {
      statBonus: { ap: 1, spd: 3 },
    },
  },
  {
    id: 'merchant_ledger',
    name: '黑市金币账簿',
    englishName: 'Gilded Ledger',
    description: '每场战斗获得的金币奖励 +35%。',
    rarity: 'common',
    icon: 'crown',
    modifiers: {
      goldBonusPct: 35,
    },
  },
  {
    id: 'executioner_fang',
    name: '处刑者之牙',
    englishName: 'Executioner Fang',
    description: '我方全体造成的所有伤害 +12%，精准度 +6%。',
    rarity: 'rare',
    icon: 'dagger',
    modifiers: {
      damageBonusPct: 12,
      statBonus: { acc: 6 },
    },
  },
];
