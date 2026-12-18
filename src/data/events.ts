// ============================================================================
// Dark-Medieval Campaign Random Events (14 Branching Encounters)
// Pure data + deterministic picker for the 'event' step in every chapter!
// ============================================================================

import type { CampaignEventDef } from '../engine/types';
import { SeededRNG } from '../engine/rng';

export const ALL_CAMPAIGN_EVENTS: CampaignEventDef[] = [
  {
    id: 'evt_ancient_forge',
    title: '废墟中的矮人余炉',
    subtitle: 'BLACKSMITH REMNANT · 军械锻造机缘',
    narrative:
      '哨兵在塌陷的城墙角落发现一座仍在微弱燃烧的秘银矮人熔炉，铁砧旁整齐摆放着风箱与淬火油。只要投入少量军费，便可为全军最精良的兵器淬火升阶！',
    choices: [
      {
        id: 'forge_paid',
        label: '投入 65 金币淬火锻造',
        detail: '立即免费强化库存中 1 件最稀有军械（+1 精炼等级），提升其全部属性。',
        costGold: 65,
        effectKind: 'forge_best_equipment',
        value: 1,
      },
      {
        id: 'salvage_gold',
        label: '搜集散落的秘银矿渣',
        detail: '无需花费，直接获得 +95 金币军费。',
        effectKind: 'gain_gold',
        value: 95,
      },
      {
        id: 'rest_warmth',
        label: '借余炉炉火休整过夜',
        detail: '全军恢复满血，并获得 +85 实战经验。',
        effectKind: 'heal_all',
        value: 85,
      },
    ],
  },
  {
    id: 'evt_mist_gambler',
    title: '迷雾驿站的残局赌坊',
    subtitle: 'TRAVELING GAMBLER · 高风险高回报',
    narrative:
      '一位披着暗金斗篷的独眼旅人在驿站灯火下摆开古老的铁骰盘。“指挥官，敢不敢押上军饷？若掷出圣印，我箱子里的传说圣物归你！”',
    choices: [
      {
        id: 'gamble_high',
        label: '豪掷 80 金币对赌圣物',
        detail: '65% 概率赢得 1 件稀有/传说遗物或军械；35% 概率仅获安慰奖 +110 经验。',
        costGold: 80,
        effectKind: 'gamble_treasure',
        rarityHint: 'legendary',
      },
      {
        id: 'buy_intel',
        label: '花 40 金币买下敌军布防图',
        detail: '全军所有成员稳健获得 +165 实战经验值。',
        costGold: 40,
        effectKind: 'gain_xp',
        value: 165,
      },
      {
        id: 'walk_away',
        label: '礼貌谢绝并带走驿站补给',
        detail: '全军恢复满血并获得 +55 金币。',
        effectKind: 'gain_gold',
        value: 55,
      },
    ],
  },
  {
    id: 'evt_defector_knight',
    title: '夜雨中的叛逃骑将',
    subtitle: 'DEFECTOR KNIGHT · 战场招降',
    narrative:
      '一名浑身泥泞、折断血月徽章的精锐老兵单膝跪在营门外：“血月教团屠戮平民，我已受够了！若铁誓军团肯收留我，我愿以手中长刃赎罪。”',
    choices: [
      {
        id: 'accept_defector',
        label: '接纳老兵入伍（免费）',
        detail: '立即招降 1 名契合当前章节等级的精锐老兵加入预备营！',
        effectKind: 'recruit_veteran',
      },
      {
        id: 'take_arms',
        label: '遣其归乡，留下其精良兵甲',
        detail: '免费获得 1 件随机稀有军械装备！',
        effectKind: 'gain_random_equipment',
        rarityHint: 'rare',
      },
      {
        id: 'extract_tactics',
        label: '命其讲授敌军阵法破绽',
        detail: '随机将我军 1 支战团的当前阵法免费升 1 级（若满级则转为 +150 金币）。',
        effectKind: 'upgrade_random_doctrine',
      },
    ],
  },
  {
    id: 'evt_lost_codex',
    title: '失落的古帝国兵书阁',
    subtitle: 'IMPERIAL WAR CODEX · 阵法研习',
    narrative:
      '你们在一座被藤蔓覆盖的旧帝国烽燧地窖中，发掘出数卷保存完好的《铁骑步阵兵法》羊皮卷。',
    choices: [
      {
        id: 'study_doctrine',
        label: '全军研习古阵法',
        detail: '随机将我军 1 支主力战团的阵法免费提升 1 级！',
        effectKind: 'upgrade_random_doctrine',
      },
      {
        id: 'drill_troops',
        label: '抄录战技演练全军',
        detail: '全军所有成员获得 +150 实战经验值。',
        effectKind: 'gain_xp',
        value: 150,
      },
      {
        id: 'sell_codex',
        label: '封存孤本交由商会收购',
        detail: '立即获得 +125 金币军费。',
        effectKind: 'gain_gold',
        value: 125,
      },
    ],
  },
  {
    id: 'evt_smuggler_caravan',
    title: '月下黑市走私车队',
    subtitle: 'SHADOW CARAVAN · 折扣军火',
    narrative:
      '几辆包裹黑布的重载马车在林间小道被淤泥困住，商队首领见铁誓战旗连忙求援：“帮我们拉出泥潭，车上的稀世兵甲按成本价让给各位！”',
    choices: [
      {
        id: 'buy_legendary_box',
        label: '支付 110 金币买下密藏武器箱',
        detail: '必定获得 1 件【传说级】武器或饰品！',
        costGold: 110,
        effectKind: 'gain_random_equipment',
        rarityHint: 'legendary',
      },
      {
        id: 'escort_fee',
        label: '无偿协助脱困并收取护送酬金',
        detail: '获得 +130 金币军费。',
        effectKind: 'gain_gold',
        value: 130,
      },
      {
        id: 'take_relic_token',
        label: '婉拒金币，索取一件古董遗物',
        detail: '免费获得 1 件随机遗物！',
        effectKind: 'gain_random_relic',
        rarityHint: 'common',
      },
    ],
  },
  {
    id: 'evt_plague_abbey',
    title: '孤山圣疗修道院',
    subtitle: 'SANCTUARY ABBEY · 祈福与圣物',
    narrative:
      '山巅修道院的钟声在雾中回荡。老院长虽已物资匮乏，仍愿为抗击血月军团的铁誓将士敞开大门。',
    choices: [
      {
        id: 'donate_abbey',
        label: '捐赠 75 金币修缮圣坛',
        detail: '修道院回赠 1 件【稀有或传说】珍藏遗物！',
        costGold: 75,
        effectKind: 'gain_random_relic',
        rarityHint: 'rare',
      },
      {
        id: 'blessing_heal',
        label: '接受圣水洗礼与休整',
        detail: '全军恢复 100% 生命值并获得 +95 经验。',
        effectKind: 'heal_all',
        value: 95,
      },
    ],
  },
  {
    id: 'evt_sunken_vault',
    title: '古战场的秘藏地窖',
    subtitle: 'SUNKEN VAULT · 军械发掘',
    narrative:
      '河滩冲刷出一扇刻有旧王朝狮鹫纹章的青铜活板门，里面静静躺着前代远征军的武器架与钱箱。',
    choices: [
      {
        id: 'open_armory',
        label: '撬开武器封箱',
        detail: '免费获得 1 件随机稀有军械装备！',
        effectKind: 'gain_random_equipment',
        rarityHint: 'rare',
      },
      {
        id: 'collect_treasury',
        label: '清点旧王朝金币箱',
        detail: '直接获得 +140 金币军费。',
        effectKind: 'gain_gold',
        value: 140,
      },
    ],
  },
  {
    id: 'evt_veteran_tavern',
    title: '边疆老兵酒馆',
    subtitle: 'FRONTIER TAVERN · 豪饮招贤',
    narrative:
      '暴风雪夜里，路边木屋酒馆炉火通明，几名久经沙场的退休百夫长正围坐畅谈旧日战史。',
    choices: [
      {
        id: 'recruit_tavern',
        label: '以美酒相邀，请出一位老兵随军',
        detail: '免费招募 1 名精锐战士加入预备营！',
        effectKind: 'recruit_veteran',
      },
      {
        id: 'listen_tactics',
        label: '请教历代攻城经验',
        detail: '全军所有成员获得 +145 实战经验值。',
        effectKind: 'gain_xp',
        value: 145,
      },
      {
        id: 'warm_feast',
        label: '摆开全军热酒宴休整',
        detail: '全军生命恢复满值，并获得 +60 金币商旅赞助。',
        effectKind: 'heal_all',
        value: 60,
      },
    ],
  },
  {
    id: 'evt_arcane_spire',
    title: '废弃的星象秘术塔',
    subtitle: 'ARCANE SPIRE · 秘法灌注',
    narrative:
      '高塔顶层的星象仪仍在缓缓旋转，残留的以太魔力可为武器附魔，也可凝结为护佑全军的秘法遗物。',
    choices: [
      {
        id: 'infuse_weapon',
        label: '引动星象仪强化神兵（免费）',
        detail: '将库存中 1 件最稀有军械免费锻造 +1 精炼等级！',
        effectKind: 'forge_best_equipment',
        value: 1,
      },
      {
        id: 'harvest_relic',
        label: '花 90 金币稳定星象核心',
        detail: '获得 1 件【传说级】或【稀有级】强力遗物！',
        costGold: 90,
        effectKind: 'gain_random_relic',
        rarityHint: 'legendary',
      },
    ],
  },
  {
    id: 'evt_imperial_supply',
    title: '被遗弃的帝国补给车队',
    subtitle: 'SUPPLY CONVOY · 军需补给',
    narrative:
      '叛军撤退仓促，在峡谷道口丢下了整整三辆完好无损的帝国重装补给车。',
    choices: [
      {
        id: 'take_gold_chest',
        label: '押走军饷银箱',
        detail: '立即获得 +155 金币军费！',
        effectKind: 'gain_gold',
        value: 155,
      },
      {
        id: 'take_gear_crate',
        label: '开箱分发制式精良军械',
        detail: '免费获得 1 件随机稀有武器或饰品！',
        effectKind: 'gain_random_equipment',
        rarityHint: 'rare',
      },
      {
        id: 'medical_wagon',
        label: '征用随军医疗车整备',
        detail: '全军回复 100% 生命，并额外获得 +110 实战经验。',
        effectKind: 'heal_all',
        value: 110,
      },
    ],
  },
  {
    id: 'evt_crimson_altar',
    title: '血月残碑的低语',
    subtitle: 'ECLIPSE MONOLITH · 禁忌之力',
    narrative:
      '一块断裂的黑曜石碑散发着暗红光晕，碑文记载着血月军团的战斗秘法。',
    choices: [
      {
        id: 'seize_relic',
        label: '强行剥离石碑核心圣物',
        detail: '免费获得 1 件随机遗物（可能出传说）！',
        effectKind: 'gain_random_relic',
        rarityHint: 'rare',
      },
      {
        id: 'shatter_monolith',
        label: '击碎异端石碑鼓舞士气',
        detail: '全军获得 +160 实战经验值与高昂战意。',
        effectKind: 'gain_xp',
        value: 160,
      },
    ],
  },
  {
    id: 'evt_oath_banner_shrine',
    title: '先代铁誓军旗遗迹',
    subtitle: 'FIRST OATH BANNER · 军魂共鸣',
    narrative:
      '百年前镇守东境的第一代铁誓军团战旗仍插在断崖之上，迎风猎猎作响。',
    choices: [
      {
        id: 'inherit_formation',
        label: '参悟先代军团阵法精髓',
        detail: '免费提升 1 支战团的当前阵法等级 +1！',
        effectKind: 'upgrade_random_doctrine',
      },
      {
        id: 'salute_veterans',
        label: '在旗前举行授勋誓师',
        detail: '全军回复满血，并获得 +130 实战经验。',
        effectKind: 'heal_all',
        value: 130,
      },
    ],
  },
  {
    id: 'evt_dwarf_armorer',
    title: '流浪铁匠大师的马车',
    subtitle: 'MASTER ARMORER · 精工特卖',
    narrative:
      '来自北境山脉的铸剑宗师正推着炉车赶路：“给我一点工钱，我让你的兵器锋芒倍增，或者买下我刚出炉的得意之作！”',
    choices: [
      {
        id: 'master_forge',
        label: '支付 85 金币大师精炼',
        detail: '将库存中最稀有军械连续精炼 +2 级（上限 +5）！',
        costGold: 85,
        effectKind: 'forge_best_equipment',
        value: 2,
      },
      {
        id: 'buy_masterpiece',
        label: '支付 105 金币购入宗师神兵',
        detail: '直接获得 1 件【传说级】个人军械！',
        costGold: 105,
        effectKind: 'gain_random_equipment',
        rarityHint: 'legendary',
      },
      {
        id: 'trade_scrap',
        label: '出售缴获的破损敌甲',
        detail: '无需花费，获得 +115 金币。',
        effectKind: 'gain_gold',
        value: 115,
      },
    ],
  },
  {
    id: 'evt_abyss_echo',
    title: '深渊裂隙的时空回响',
    subtitle: 'ABYSSAL ECHO · 终末试炼机缘',
    narrative:
      '一道微小的银紫色裂隙悬浮在残破礼拜堂中央，从中隐约浮现出远古英雄的武器与传承。',
    minChapter: 3,
    choices: [
      {
        id: 'reach_weapon',
        label: '伸手夺取裂隙中的古神兵',
        detail: '免费获得 1 件【传说级】个人军械！',
        effectKind: 'gain_random_equipment',
        rarityHint: 'legendary',
      },
      {
        id: 'absorb_echo',
        label: '汲取远古战魂的战斗记忆',
        detail: '全军所有成员获得 +210 实战经验值！',
        effectKind: 'gain_xp',
        value: 210,
      },
    ],
  },
];

export function pickCampaignEventForStep(chapter: number, seed: number): CampaignEventDef {
  const rng = new SeededRNG(seed + chapter * 3571);
  const eligible = ALL_CAMPAIGN_EVENTS.filter((e) => (e.minChapter ?? 1) <= chapter);
  return rng.pick(eligible.length > 0 ? eligible : ALL_CAMPAIGN_EVENTS);
}
