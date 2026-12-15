import type { RelicDef } from '../engine/types';

export const ALL_RELICS: RelicDef[] = [
  // ==================== COMMON RELICS (9) ====================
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
    id: 'veteran_whetstone',
    name: '老兵磨刀石',
    englishName: 'Veteran Whetstone',
    description: '全军精准度 +8%，物理攻击 +4。',
    rarity: 'common',
    icon: 'dagger',
    modifiers: {
      statBonus: { acc: 8, atk: 4 },
    },
  },
  {
    id: 'silver_spurs',
    name: '疾风银马刺',
    englishName: 'Quicksilver Spurs',
    description: '我方所有部队大地图移动力 +1，全军速度 +3。',
    rarity: 'common',
    icon: 'banner',
    modifiers: {
      moveRangeBonus: 1,
      statBonus: { spd: 3 },
    },
  },
  {
    id: 'scholar_chronicle',
    name: '先贤战史抄本',
    englishName: 'Chronicle of Tactics',
    description: '全体成员战斗后获得的实战经验值 +40%，加速转职进阶。',
    rarity: 'common',
    icon: 'tome',
    modifiers: {
      xpBonusPct: 40,
    },
  },
  {
    id: 'iron_ration_crate',
    name: '铁誓行军干粮',
    englishName: 'Iron Oath Rations',
    description: '全军生命上限 +16，战后额外回复 10% 生命值。',
    rarity: 'common',
    icon: 'chalice',
    modifiers: {
      statBonus: { maxHp: 16 },
      healAfterBattlePct: 10,
    },
  },
  {
    id: 'hawk_feather_quiver',
    name: '猎鹰羽箭袋',
    englishName: 'Hawkfeather Quiver',
    description: '全军闪避 +6%，暴击率 +6%，速度 +2。',
    rarity: 'common',
    icon: 'dagger',
    modifiers: {
      statBonus: { eva: 6, crit: 6, spd: 2 },
    },
  },

  // ==================== RARE RELICS (9) ====================
  {
    id: 'iron_oath_banner',
    name: '铁誓军旗',
    englishName: 'Banner of the Iron Oath',
    description: '全军物理防御 +6，魔法抗性 +4，生命上限 +14。',
    rarity: 'rare',
    icon: 'banner',
    modifiers: {
      statBonus: { def: 6, res: 4, maxHp: 14 },
    },
  },
  {
    id: 'vanguard_bulwark_crest',
    name: '堡垒铁狮纹章',
    englishName: 'Lionheart Bulwark Crest',
    description: '所有重装前排职业（Vanguard）开战即获得 2 回合「铁壁」，全军生命上限 +18。',
    rarity: 'rare',
    icon: 'shield',
    modifiers: {
      statBonus: { maxHp: 18 },
      startingStatus: { statusId: 'guard_up', duration: 2, roleFilter: 'vanguard' },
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
  {
    id: 'eagle_eye_spyglass',
    name: '帝国瞭望望远镜',
    englishName: 'Imperial Spyglass',
    description: '我方所有部队大地图接战攻击射程 +1，精准度 +6%。',
    rarity: 'rare',
    icon: 'lantern',
    modifiers: {
      attackRangeBonus: 1,
      statBonus: { acc: 6 },
    },
  },
  {
    id: 'crimson_warhorn',
    name: '猩红突击号角',
    englishName: 'Crimson Warhorn',
    description: '所有近战步兵（Striker）开战即获得 2 回合「奋勇」，全军攻击 +4。',
    rarity: 'rare',
    icon: 'banner',
    modifiers: {
      statBonus: { atk: 4 },
      startingStatus: { statusId: 'might', duration: 2, roleFilter: 'striker' },
    },
  },
  {
    id: 'windstrider_pennant',
    name: '逐风铁骑锦旗',
    englishName: 'Windstrider Pennant',
    description: '所有骑兵（Cavalry）开战获得 2 回合「迅捷」，我方部队大地图移动力 +1。',
    rarity: 'rare',
    icon: 'banner',
    modifiers: {
      moveRangeBonus: 1,
      startingStatus: { statusId: 'haste', duration: 2, roleFilter: 'cavalry' },
    },
  },
  {
    id: 'sanctuary_censer',
    name: '大教堂圣烟炉',
    englishName: 'Cathedral Censer',
    description: '全军开战即获得 2 回合「圣愈」，魔法抗性 +7。',
    rarity: 'rare',
    icon: 'chalice',
    modifiers: {
      statBonus: { res: 7 },
      startingStatus: { statusId: 'regen', duration: 2 },
    },
  },
  {
    id: 'arcane_focus_prism',
    name: '秘术折射棱镜',
    englishName: 'Arcane Focus Prism',
    description: '全军魔法强度 +10，所有法师（Arcane）开战获得 2 回合「奋勇」。',
    rarity: 'rare',
    icon: 'lantern',
    modifiers: {
      statBonus: { mag: 10 },
      startingStatus: { statusId: 'might', duration: 2, roleFilter: 'arcane' },
    },
  },
  {
    id: 'tactician_signet',
    name: '统帅精铁印戒',
    englishName: 'Tactician Signet',
    description: '全军初始被动点数（PP）+1，行动速度 +3，精准度 +5%。',
    rarity: 'rare',
    icon: 'shield',
    modifiers: {
      statBonus: { pp: 1, spd: 3, acc: 5 },
    },
  },

  // ==================== LEGENDARY RELICS (6) ====================
  {
    id: 'crimson_tactician_tome',
    name: '猩红兵法典籍',
    englishName: 'Crimson War Codex',
    description: '【传说】全军初始行动点（AP）+1，行动速度 +4。',
    rarity: 'legendary',
    icon: 'tome',
    modifiers: {
      statBonus: { ap: 1, spd: 4 },
    },
  },
  {
    id: 'sovereign_iron_crown',
    name: '铁誓古王冠',
    englishName: 'Crown of the Iron Sovereign',
    description: '【传说】全军生命 +35、物攻 +8、魔强 +8、双防 +8、速度 +3。',
    rarity: 'legendary',
    icon: 'crown',
    modifiers: {
      statBonus: { maxHp: 35, atk: 8, mag: 8, def: 8, res: 8, spd: 3 },
    },
  },
  {
    id: 'bloodmoon_grail',
    name: '血月不朽圣杯',
    englishName: 'Grail of the Bloodmoon',
    description: '【传说】我方全体伤害 +18%，暴击率 +10%，战后额外回复 25% 生命。',
    rarity: 'legendary',
    icon: 'chalice',
    modifiers: {
      damageBonusPct: 18,
      healAfterBattlePct: 25,
      statBonus: { crit: 10 },
    },
  },
  {
    id: 'aegis_of_dawn',
    name: '黎明不破神盾',
    englishName: 'Aegis of Dawn',
    description: '【传说】全军初始被动点（PP）+1，物防 +10、魔抗 +10，开战全体获得「铁壁」。',
    rarity: 'legendary',
    icon: 'shield',
    modifiers: {
      statBonus: { pp: 1, def: 10, res: 10 },
      startingStatus: { statusId: 'guard_up', duration: 2 },
    },
  },
  {
    id: 'imperial_road_atlas',
    name: '帝国大远征舆图',
    englishName: 'Imperial Campaign Atlas',
    description: '【传说】全军大地图移动力 +2，攻击射程 +1，战斗金币 +30%，经验 +35%。',
    rarity: 'legendary',
    icon: 'tome',
    modifiers: {
      moveRangeBonus: 2,
      attackRangeBonus: 1,
      goldBonusPct: 30,
      xpBonusPct: 35,
    },
  },
  {
    id: 'asura_war_blade',
    name: '修罗断狱古刃',
    englishName: 'Asura Warblade',
    description: '【传说】全军物攻 +12、魔强 +12、暴击 +12%、速度 +6，开战全体获得「奋勇」。',
    rarity: 'legendary',
    icon: 'dagger',
    modifiers: {
      statBonus: { atk: 12, mag: 12, crit: 12, spd: 6 },
      startingStatus: { statusId: 'might', duration: 2 },
    },
  },
];
