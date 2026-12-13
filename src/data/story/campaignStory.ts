// ============================================================================
// Campaign Narrative Data: Opening Prologue & Protagonist Reunion Stories
// ============================================================================

import type { StoryBeat } from '../../engine/types';

export const PROLOGUE_STORY: {
  title: string;
  subtitle: string;
  beats: StoryBeat[];
} = {
  title: '序章 · 血月之夜与残旗铁誓',
  subtitle: '灰烬边境 · 铁誓远征军再起之时',
  beats: [
    {
      speakerName: '战地纪年',
      speakerTitle: '血月历元年初冬',
      text: '猩红血月悬于圣城之巅的那一夜，驻守北境的「铁誓边防军团」遭血月叛军与不死死灵联手奇袭。灰烬关一夜沦陷，诸营被迫分路突围，昔日威震边疆的铁誓军团几乎全军覆没。',
    },
    {
      speakerName: '石明月',
      speakerTitle: '铁誓第一中队 · 盾墙队长',
      classId: 'iron_vanguard',
      text: '「听好了——只要这面染血的铁誓战旗还没倒下，铁誓军团就还没有覆灭！叛军以为拆散了我们的编队就能高枕无忧，今晚我们便从灰烬哨所杀回去。」',
    },
    {
      speakerName: '叶知秋',
      speakerTitle: '圣堂修女 · 战地医疗官',
      classId: 'acolyte',
      text: '「轻伤的弟兄我都已包扎妥当，圣光尚可支撑我们打赢突围后的第一场硬仗。只是……独孤绝、苏曼卿她们突围时被冲散在边境各处，我们必须尽快找到她们。」',
    },
    {
      speakerName: '慕容雪',
      speakerTitle: '破晓游骑队 · 先锋骑将',
      classId: 'squire_cavalier',
      text: '「我和林清秋刚探明前路：叛军斥候正在灰烬哨所与黑松林一带搜捕溃兵，几位同袍的烽火信号就在前方！兵力虽少，但我二人可从侧翼穿插牵制。」',
    },
    {
      speakerName: '林清秋',
      speakerTitle: '灰松林神射手',
      classId: 'longbowman',
      text: '「箭囊已满。先汇合失散的四位同袍、再沿途收编边疆义军壮大阵型——六道血月防线之后便是终末王座，这一次，我们亲手讨回这笔血债！」',
    },
  ],
};

export interface ProtagonistReunionStorySpec {
  heroId: string;
  title: string;
  subtitle: string;
  beats: StoryBeat[];
}

/**
 * 前 4 次战斗胜利后固定触发的 4 位主角团重逢剧情（顺序：独孤绝 -> 苏曼卿 -> 裴青鸾 -> 拓跋烈）
 */
export const PROTAGONIST_REUNION_STORIES: ProtagonistReunionStorySpec[] = [
  {
    heroId: 'p_unit_2',
    title: '同袍重逢 · 断剑不折',
    subtitle: '独孤绝 归队',
    beats: [
      {
        speakerName: '独孤绝',
        speakerTitle: '誓约剑士 · 铁誓先锋',
        classId: 'oath_footman',
        text: '「哈哈，老远就听见石队长盾牌撞碎叛军盔甲的动静！我在废墟里砍翻了两队追兵，正愁没人掩护后背呢——铁誓战旗还在，这把大剑就永远归你调遣！」',
      },
      {
        speakerName: '石明月',
        speakerTitle: '铁誓第一中队 · 盾墙队长',
        classId: 'iron_vanguard',
        text: '「来得正好！铁誓第一中队正空着前排破阵的位置，归列吧，让我们一起杀穿灰烬边境！」',
      },
    ],
  },
  {
    heroId: 'p_unit_7',
    title: '同袍重逢 · 余烬重燃',
    subtitle: '苏曼卿 归队',
    beats: [
      {
        speakerName: '苏曼卿',
        speakerTitle: '流浪炎术学徒',
        classId: 'hedge_mage',
        text: '「呼……那些血月教徒还想把我绑回异端祭坛，结果全被我的余烬火球烤成了焦炭！若不是你们及时击溃外围伏兵，我的魔力可真快见底了。」',
      },
      {
        speakerName: '叶知秋',
        speakerTitle: '圣堂修女',
        classId: 'acolyte',
        text: '「快喝口清水歇歇吧，有你的火焰法术融化敌方重甲，前排姐妹们的压力就能小一半了。」',
      },
    ],
  },
  {
    heroId: 'p_unit_6',
    title: '同袍重逢 · 铁砧如山',
    subtitle: '裴青鸾 归队',
    beats: [
      {
        speakerName: '裴青鸾',
        speakerTitle: '重铁卫士',
        classId: 'iron_vanguard',
        text: '「……石队长，属下奉命在黑松林断后，未丢一面盾牌，也未让一名敌军越过山口。既然主力已至，请下令吧，无论守阵还是另立新营，青鸾皆愿效死。」',
      },
      {
        speakerName: '慕容雪',
        speakerTitle: '破晓游骑队 · 先锋骑将',
        classId: 'squire_cavalier',
        text: '「稳如泰山！有你坐镇前排或统领新军，我们的 3×3 战阵终于能全面铺开了。」',
      },
    ],
  },
  {
    heroId: 'p_unit_8',
    title: '同袍重逢 · 八杰聚首',
    subtitle: '拓跋烈 归队 · 铁誓主角团全员集结',
    beats: [
      {
        speakerName: '拓跋烈',
        speakerTitle: '誓约剑士 · 自由战将',
        classId: 'oath_footman',
        text: '「痛快！我一路顺着叛军溃兵的脚印追杀过来，果然在这里撞见你们了！听说大伙儿一个都没少——好，从今天起，铁誓八杰全员归位，该让血月军团见识真正的钢铁洪流了！」',
      },
      {
        speakerName: '石明月',
        speakerTitle: '铁誓第一中队 · 盾墙队长',
        classId: 'iron_vanguard',
        text: '「八人既已聚齐，此后便可广募义军、免费组建更多精锐战团！整军备战，向血月圣城与终末王座进军！」',
      },
    ],
  },
];
