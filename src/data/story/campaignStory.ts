// ============================================================================
// Campaign Narrative Data: Upbeat, Resolute, Happy-Ending 6-Chapter Chronicle
// ============================================================================

import type { StoryBeat } from '../../engine/types';

export interface StoryDialogSpec {
  id: string;
  title: string;
  subtitle: string;
  beats: StoryBeat[];
}

export const PROLOGUE_STORY: StoryDialogSpec = {
  id: 'prologue',
  title: '序章 · 铁誓起航',
  subtitle: '灰烬边境 · 整军出发之时',
  beats: [
    {
      speakerName: '军团简报',
      speakerTitle: '帝国东境 · 初冬晴晨',
      text: '叛军趁着边境换防抢占了东境六座要塞，沿线商道与村庄暂时受阻。帝国议会当即下达敕令，命精锐的「铁誓先锋营」作为前军率先开拔，收复失地、重开商路。',
    },
    {
      speakerName: '石明月',
      speakerTitle: '铁誓第一中队 · 盾墙队长',
      classId: 'iron_vanguard',
      text: '「行军地图已经核对完毕。我们四人作为先锋先一步抵达灰烬边境，独孤绝、苏曼卿、裴青鸾和拓跋烈四支分队正在前方各处侦察接应，打通前哨就能陆续汇合。」',
    },
    {
      speakerName: '叶知秋',
      speakerTitle: '圣堂修女 · 战地医疗官',
      classId: 'acolyte',
      text: '「药箱与干粮都装满车了。前哨村庄的乡亲们听说铁誓军团来了，还悄悄留了热汤和补给——只要我们稳步推进、顺手光复村庄，后勤就一点都不愁。」',
    },
    {
      speakerName: '慕容雪',
      speakerTitle: '破晓游骑队 · 先锋骑将',
      classId: 'squire_cavalier',
      text: '「我和林清秋刚绕着灰烬河谷跑了一圈：敌军虽然铺得广，但各营各自为战。等我们八位队长汇合、把多支战团铺开协同包抄，拿下六座要塞绝对稳操胜券！」',
    },
    {
      speakerName: '林清秋',
      speakerTitle: '灰松林神射手',
      classId: 'longbowman',
      text: '「弓弦校好了，风向正好。各位，按计划稳扎稳打，把六座要塞一座座收回来，早点打完回王都领赏庆功！」',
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
 * 前 4 次战斗胜利后固定触发的 4 位主角团汇合剧情（顺序：独孤绝 -> 苏曼卿 -> 裴青鸾 -> 拓跋烈）
 */
export const PROTAGONIST_REUNION_STORIES: ProtagonistReunionStorySpec[] = [
  {
    heroId: 'p_unit_2',
    title: '同袍汇合 · 铁剑开道',
    subtitle: '独孤绝 归队（解锁第 3 位队长资格）',
    beats: [
      {
        speakerName: '独孤绝',
        speakerTitle: '誓约剑士 · 先锋队长',
        classId: 'oath_footman',
        text: '「石队长，你们来得比约定时间还早半个时辰！我刚顺手把哨所东侧的巡逻队收拾干净，顺带缴获了一批好铁料。大剑已经磨亮，随时可以另拉一队打头阵！」',
      },
      {
        speakerName: '石明月',
        speakerTitle: '铁誓第一中队 · 盾墙队长',
        classId: 'iron_vanguard',
        text: '「干得漂亮！正好接下来敌军防线更宽，你带第三支战团从侧翼突破，配合我们前后夹击。」',
      },
    ],
  },
  {
    heroId: 'p_unit_7',
    title: '同袍汇合 · 炽焰援军',
    subtitle: '苏曼卿 归队（解锁第 4 位队长资格）',
    beats: [
      {
        speakerName: '苏曼卿',
        speakerTitle: '流浪炎术学徒 · 法阵队长',
        classId: 'hedge_mage',
        text: '「猜猜我在古道高地上拦住了谁？一伙想偷运军械的叛军辎重队！两发火球下去他们就丢下货车跑得没影了。接下来碰到铁甲重兵，尽管交给我来烤！」',
      },
      {
        speakerName: '叶知秋',
        speakerTitle: '圣堂修女',
        classId: 'acolyte',
        text: '「有你的火焰法术坐镇中军，再厚的盾墙也挡不住咱们推进了，欢迎归队！」',
      },
    ],
  },
  {
    heroId: 'p_unit_6',
    title: '同袍汇合 · 不动如山',
    subtitle: '裴青鸾 归队（解锁第 5 位队长资格）',
    beats: [
      {
        speakerName: '裴青鸾',
        speakerTitle: '重铁卫士 · 守备队长',
        classId: 'iron_vanguard',
        text: '「石队长，黑松林南口的补给点已稳妥接管，沿途村庄安然无恙。铁盾完好无损，请分派阵线，我来为法术和弓弩手守住侧翼。」',
      },
      {
        speakerName: '慕容雪',
        speakerTitle: '破晓游骑队 · 先锋骑将',
        classId: 'squire_cavalier',
        text: '「最让人放心的铁壁到了！有你在正面钉死敌军，我的骑兵团就可以放心穿插敌后啦。」',
      },
    ],
  },
  {
    heroId: 'p_unit_8',
    title: '同袍汇合 · 八杰齐聚',
    subtitle: '拓跋烈 归队（铁誓八杰全员集结完毕）',
    beats: [
      {
        speakerName: '拓跋烈',
        speakerTitle: '誓约剑士 · 游击队长',
        classId: 'oath_footman',
        text: '「哈哈，正好赶在决战前到齐！我把叛军设在河谷的暗哨全拔干净了，现在方圆二十里都在咱们眼皮底下。八位队长全部到位，可以展开大军阵势正面推进了！」',
      },
      {
        speakerName: '石明月',
        speakerTitle: '铁誓第一中队 · 盾墙队长',
        classId: 'iron_vanguard',
        text: '「好！铁誓八杰全员集结！从现在起多路战团齐头并进，沿途招募精兵强将，一鼓作气收复东境六大要塞！」',
      },
    ],
  },
];

export interface ChapterStoryScript {
  chapter: number;
  chapterName: string;
  chapterSubtitle: string;
  opening: StoryDialogSpec;
  preStoryBattle: StoryDialogSpec;
  postStoryBattle: StoryDialogSpec;
}

export const CHAPTER_STORY_SCRIPTS: Record<number, ChapterStoryScript> = {
  1: {
    chapter: 1,
    chapterName: '第一章 · 灰烬边境',
    chapterSubtitle: '清扫边境哨卡，收复灰烬关隘与沿线村庄',
    opening: PROLOGUE_STORY,
    preStoryBattle: {
      id: 'ch1_pre',
      title: '第一章决战 · 灰烬关隘总攻',
      subtitle: '战前军议',
      beats: [
        {
          speakerName: '石明月',
          speakerTitle: '铁誓第一中队 · 盾墙队长',
          classId: 'iron_vanguard',
          text: '「前方就是灰烬河谷的关隘要塞。河道被两座石桥隔开，沿河还有三座被敌军占领的村庄。我们分路渡桥，先解放村庄获取补给，再合围拿下敌军本阵！」',
        },
        {
          speakerName: '慕容雪',
          speakerTitle: '破晓游骑队 · 先锋骑将',
          classId: 'squire_cavalier',
          text: '「侦察显示敌军在第 4 回合会从东岸调来增援，不必硬拼，抢占石桥和堡垒以逸待劳，就能漂漂亮亮拿下开门红！」',
        },
      ],
    },
    postStoryBattle: {
      id: 'ch1_post',
      title: '捷报 · 灰烬关光复',
      subtitle: '第一章凯旋',
      beats: [
        {
          speakerName: '叶知秋',
          speakerTitle: '圣堂修女',
          classId: 'acolyte',
          text: '「关隘战旗重新升起来了！周边村庄的乡亲们已经打开城门，送来了满满几车新鲜干粮和疗伤草药，全军士气高涨！」',
        },
        {
          speakerName: '石明月',
          speakerTitle: '铁誓第一中队 · 盾墙队长',
          classId: 'iron_vanguard',
          text: '「灰烬边境已经稳固，商道重开。大家好好休整一夜，明日清晨向东进军枯骨荒原，继续清扫叛军中军！」',
        },
      ],
    },
  },
  2: {
    chapter: 2,
    chapterName: '第二章 · 枯骨荒原',
    chapterSubtitle: '穿越沼泽古道，驱散荒原死灵法阵',
    opening: {
      id: 'ch2_open',
      title: '第二章 · 挺进枯骨荒原',
      subtitle: '沼泽与古陵防线',
      beats: [
        {
          speakerName: '苏曼卿',
          speakerTitle: '炎术队长',
          classId: 'hedge_mage',
          text: '「枯骨荒原多沼泽和古迹，敌方的死灵术士借着雾气摆开了阵势。好消息是他们最怕圣光和火焰，正好撞在咱们的拿手好戏上！」',
        },
        {
          speakerName: '裴青鸾',
          speakerTitle: '守备队长',
          classId: 'iron_vanguard',
          text: '「沼泽地势泥泞，行军时优先走古石驿道与高地，稳扎稳打推进即可。」',
        },
      ],
    },
    preStoryBattle: {
      id: 'ch2_pre',
      title: '第二章决战 · 白骨陵寝破阵',
      subtitle: '战前军议',
      beats: [
        {
          speakerName: '林清秋',
          speakerTitle: '神射手队长',
          classId: 'longbowman',
          text: '「枯骨主祭拉扎勒斯正躲在陵寝高台上指挥亡灵防线。只要我们的多支战团绕开沼泽、占稳东西两翼的堡垒，就能直接合围斩首！」',
        },
        {
          speakerName: '独孤绝',
          speakerTitle: '先锋队长',
          classId: 'oath_footman',
          text: '「交给我打正面吧！把那些白骨盾墙劈开缺口，让远程和骑兵一口气端掉主祭坛！」',
        },
      ],
    },
    postStoryBattle: {
      id: 'ch2_post',
      title: '捷报 · 荒原雾散',
      subtitle: '第二章凯旋',
      beats: [
        {
          speakerName: '叶知秋',
          speakerTitle: '圣堂修女',
          classId: 'acolyte',
          text: '「主祭坛一破，荒原上的阴雾立刻散得干干净净，阳光重新照进山谷了！沿途被困的商队也全部平安脱险。」',
        },
        {
          speakerName: '石明月',
          speakerTitle: '铁誓第一中队 · 盾墙队长',
          classId: 'iron_vanguard',
          text: '「军心正盛！下一站就是咱们最熟悉的铁誓古堡，加快脚步，把它完完整整夺回来！」',
        },
      ],
    },
  },
  3: {
    chapter: 3,
    chapterName: '第三章 · 铁誓古堡',
    chapterSubtitle: '老兵晋升二阶，强攻双桥光复铁誓古堡',
    opening: {
      id: 'ch3_open',
      title: '第三章 · 兵临铁誓古堡',
      subtitle: '晋升二阶精锐之时',
      beats: [
        {
          speakerName: '拓跋烈',
          speakerTitle: '游击队长',
          classId: 'oath_footman',
          text: '「久经前两章的历练，咱们的骨干老兵都快摸到一阶巅峰了！等大家晋升二阶，不仅战力飙升，每支战团还能扩编到 5 人，打古堡攻城战正合适！」',
        },
        {
          speakerName: '石明月',
          speakerTitle: '铁誓第一中队 · 盾墙队长',
          classId: 'iron_vanguard',
          text: '「古堡守军开始派出二阶黑骑士与处刑官了，大家记得在整备时合理晋升并配置好各支战团的兵种搭配。」',
        },
      ],
    },
    preStoryBattle: {
      id: 'ch3_pre',
      title: '第三章决战 · 铁誓古堡光复战',
      subtitle: '战前军议',
      beats: [
        {
          speakerName: '石明月',
          speakerTitle: '铁誓第一中队 · 盾墙队长',
          classId: 'iron_vanguard',
          text: '「古堡外城护城河宽阔，南北双桥直通执政庭本阵。我们多队分进合击，先夺外围双堡与村镇，再一举攻入执政庭升起铁誓旗帜！」',
        },
        {
          speakerName: '慕容雪',
          speakerTitle: '破晓游骑队 · 先锋骑将',
          classId: 'squire_cavalier',
          text: '「敌军南北两翼各有精锐驻守，别让残血小队孤军深入。互相掩护推进，今晚就在古堡大厅开庆功宴！」',
        },
      ],
    },
    postStoryBattle: {
      id: 'ch3_post',
      title: '捷报 · 古堡重归铁誓',
      subtitle: '第三章凯旋',
      beats: [
        {
          speakerName: '独孤绝',
          speakerTitle: '先锋队长',
          classId: 'oath_footman',
          text: '「痛快！执政庭完好无损，连古堡军械库里的精良铁甲都替咱们省下了一大笔开销！全军上下都焕然一新啦！」',
        },
        {
          speakerName: '石明月',
          speakerTitle: '铁誓第一中队 · 盾墙队长',
          classId: 'iron_vanguard',
          text: '「古堡既复，东境防线已经夺回一半。传令下去，明日直指血月圣城外庭！」',
        },
      ],
    },
  },
  4: {
    chapter: 4,
    chapterName: '第四章 · 血月圣城',
    chapterSubtitle: '二阶大军会战圣城外庭与大教堂广场',
    opening: {
      id: 'ch4_open',
      title: '第四章 · 进军血月圣城',
      subtitle: '二阶战团全面展开',
      beats: [
        {
          speakerName: '慕容雪',
          speakerTitle: '破晓游骑队 · 先锋骑将',
          classId: 'squire_cavalier',
          text: '「已经能望见血月圣城的高塔了！帝国主力援军也正沿着我们打通的商道陆续跟进，现在只需咱们打开圣城大门。」',
        },
        {
          speakerName: '林清秋',
          speakerTitle: '神射手队长',
          classId: 'longbowman',
          text: '「圣城守军清一色都是二阶精锐，不过咱们现在的战团规模与默契早已今非昔比。稳扎稳打，步步紧逼！」',
        },
      ],
    },
    preStoryBattle: {
      id: 'ch4_pre',
      title: '第四章决战 · 血月大教堂会战',
      subtitle: '战前军议',
      beats: [
        {
          speakerName: '裴青鸾',
          speakerTitle: '守备队长',
          classId: 'iron_vanguard',
          text: '「大教堂前广场开阔，敌军总帅阿撒托斯在正殿阶前布下了四路重兵。善用广场两侧石柱与堡垒掩护，逐个击破即可。」',
        },
        {
          speakerName: '苏曼卿',
          speakerTitle: '炎术队长',
          classId: 'hedge_mage',
          text: '「等总帅一倒，圣城守军自然群龙无首。大伙儿放开手脚，给圣城来场酣畅淋漓的大胜吧！」',
        },
      ],
    },
    postStoryBattle: {
      id: 'ch4_post',
      title: '捷报 · 血月圣城收复',
      subtitle: '第四章凯旋',
      beats: [
        {
          speakerName: '叶知秋',
          speakerTitle: '圣堂修女',
          classId: 'acolyte',
          text: '「圣城钟声重新敲响了！城中居民纷纷走上街头欢呼，圣堂医馆也全面向我军敞开，所有伤兵很快就能恢复如初！」',
        },
        {
          speakerName: '石明月',
          speakerTitle: '铁誓第一中队 · 盾墙队长',
          classId: 'iron_vanguard',
          text: '「叛军残部退守北境雪原的日蚀要塞，意图借地利负隅顽抗。趁热打铁，北上日蚀深渊彻底解决后患！」',
        },
      ],
    },
  },
  5: {
    chapter: 5,
    chapterName: '第五章 · 日蚀深渊',
    chapterSubtitle: '雪原要塞合围战，迎来三阶巅峰转职',
    opening: {
      id: 'ch5_open',
      title: '第五章 · 踏雪北上日蚀渊',
      subtitle: '三阶精锐蓄势待发',
      beats: [
        {
          speakerName: '拓跋烈',
          speakerTitle: '游击队长',
          classId: 'oath_footman',
          text: '「北境霜雪虽冷，可大伙儿的热血正旺！许多二阶老将马上就能突破至三阶绝巅，到时候每队 6 人齐装满员，放眼全帝国都是无双强军！」',
        },
        {
          speakerName: '石明月',
          speakerTitle: '铁誓第一中队 · 盾墙队长',
          classId: 'iron_vanguard',
          text: '「这一章敌军依托雪岭与深渊裂谷布防，我军主力大军团正从西翼包抄，只要我们前锋稳住阵脚，就能完成漂亮的大合围！」',
        },
      ],
    },
    preStoryBattle: {
      id: 'ch5_pre',
      title: '第五章决战 · 日蚀要塞坚守合围',
      subtitle: '战前军议',
      beats: [
        {
          speakerName: '石明月',
          speakerTitle: '铁誓第一中队 · 盾墙队长',
          classId: 'iron_vanguard',
          text: '「帝国合围主力 7 回合后便会从山脊抵达！枯骨大领主孤注一掷发动了全军反扑。我们依托要塞与雪岭坚守 7 回合——当然，若能直接全歼敌军，更是奇功一件！」',
        },
        {
          speakerName: '裴青鸾',
          speakerTitle: '守备队长',
          classId: 'iron_vanguard',
          text: '「盾阵已立，后方村镇与堡垒皆在我手。不管敌军来几波增援，都休想撼动防线一步！」',
        },
      ],
    },
    postStoryBattle: {
      id: 'ch5_post',
      title: '捷报 · 合围大捷，直指王座',
      subtitle: '第五章凯旋',
      beats: [
        {
          speakerName: '慕容雪',
          speakerTitle: '破晓游骑队 · 先锋骑将',
          classId: 'squire_cavalier',
          text: '「帝国合围军旗准时出现在山脊！两路夹击之下敌军全线溃退，通往终末王座的最后一道天堑彻底敞开了！」',
        },
        {
          speakerName: '石明月',
          speakerTitle: '铁誓第一中队 · 盾墙队长',
          classId: 'iron_vanguard',
          text: '「各位，前方就是最后一战。换上最精良的三阶阵型，一举终结这场动乱，带大家平平安安回家！」',
        },
      ],
    },
  },
  6: {
    chapter: 6,
    chapterName: '第六章 · 终末王座',
    chapterSubtitle: '八路三阶大军齐发，决战血月双王',
    opening: {
      id: 'ch6_open',
      title: '终章 · 铁誓八杰会师王座前',
      subtitle: '最后的辉煌征程',
      beats: [
        {
          speakerName: '石明月',
          speakerTitle: '铁誓总队长',
          classId: 'iron_vanguard',
          text: '「从灰烬边境的四人小队，到如今八路齐装满编的铁誓大军——我们一路走来一个都没掉队！眼前就是叛军最后的巢穴终末王座。」',
        },
        {
          speakerName: '独孤绝',
          speakerTitle: '先锋队长',
          classId: 'oath_footman',
          text: '「听说猩红督军和巫妖领主打算联手守城？正好省得咱们分头去找了，今天一锅端，完事正好回王都赶上冬日庆典！」',
        },
      ],
    },
    preStoryBattle: {
      id: 'ch6_pre',
      title: '最终决战 · 终末王座大决战',
      subtitle: '八路军团全员出击',
      beats: [
        {
          speakerName: '林清秋',
          speakerTitle: '神射手队长',
          classId: 'longbowman',
          text: '「王座内城三路大道畅通，双王坐镇最东端的王座殿台。八支战团全员出击，左中右三路并进，把我们的最强阵型尽情展现出来吧！」',
        },
        {
          speakerName: '石明月',
          speakerTitle: '铁誓总队长',
          classId: 'iron_vanguard',
          text: '「全军听令——铁誓所向，所向披靡！出击！」',
        },
      ],
    },
    postStoryBattle: {
      id: 'ch6_post',
      title: '捷报 · 终末王座外庭告破',
      subtitle: '第六章凯旋 · 北境远征揭幕',
      beats: [
        {
          speakerName: '战地纪年',
          speakerTitle: '东境光复纪',
          text: '随着东境六大要塞尽数收复，商道重开、百姓安居。然而斥候从更北方的霜狼雪原带回急报：血月教团真正的主力大营仍在北境皇城！',
        },
        {
          speakerName: '叶知秋',
          speakerTitle: '圣堂大司祭',
          classId: 'acolyte',
          text: '「帝国元老院正式授予我们北伐总帅节杖与全新官职编制！全军士气高涨，无人伤亡，随时可以挥师北上！」',
        },
        {
          speakerName: '石明月',
          speakerTitle: '铁誓军团总帅',
          classId: 'iron_vanguard',
          text: '「既然要一劳永逸还天下太平，咱们便一鼓作气直捣猩红皇城！第七章——霜狼雪原，出发！」',
        },
      ],
    },
  },
  7: {
    chapter: 7,
    chapterName: '第七章 · 霜狼雪原',
    chapterSubtitle: '北伐首战！横跨冰封雪原，直取霜狼公爵要塞',
    opening: {
      id: 'ch7_open',
      title: '第七章 · 挥师霜狼雪原',
      subtitle: '北伐征程全面开启',
      beats: [
        {
          speakerName: '慕容雪',
          speakerTitle: '先锋铁骑统领',
          classId: 'squire_cavalier',
          text: '「踏过东境关隘，北方的雪原一望无际！霜狼公爵芬里尔在这里经营了整整十年，正好拿他给咱们的新编制大军试刀！」',
        },
        {
          speakerName: '石明月',
          speakerTitle: '铁誓军团总帅',
          classId: 'iron_vanguard',
          text: '「雪地行军讲究步骑协同，注意占领沿途暖村与攻城弩炮台，稳步向霜狼冰封要塞推进。」',
        },
      ],
    },
    preStoryBattle: {
      id: 'ch7_pre',
      title: '第七章决战 · 霜狼冰封要塞',
      subtitle: '战前军议',
      beats: [
        {
          speakerName: '林清秋',
          speakerTitle: '神射手队长',
          classId: 'longbowman',
          text: '「要塞三路驿道已被我军探明，霜狼公爵亲率七人重甲精锐镇守东北主城。多路包抄，让他首尾难顾！」',
        },
      ],
    },
    postStoryBattle: {
      id: 'ch7_post',
      title: '捷报 · 霜狼要塞光复',
      subtitle: '第七章凯旋',
      beats: [
        {
          speakerName: '裴青鸾',
          speakerTitle: '守备大将',
          classId: 'iron_vanguard',
          text: '「北境门户已开！要塞粮仓储备足够全军食用数月，下一站便是敌军的军械心脏——黑铁熔谷！」',
        },
      ],
    },
  },
  8: {
    chapter: 8,
    chapterName: '第八章 · 黑铁熔谷',
    chapterSubtitle: '突入火山军工堡垒，截断血月军团精钢兵甲补给',
    opening: {
      id: 'ch8_open',
      title: '第八章 · 兵临黑铁熔谷',
      subtitle: '三阶强敌初现锋芒',
      beats: [
        {
          speakerName: '独孤绝',
          speakerTitle: '突击队统领',
          classId: 'oath_footman',
          text: '「空气里全是铁匠铺淬火的味道！这里的火山铸城给叛军打造了无数重甲，抢下来以后全归我们铁誓军团锻造神兵！」',
        },
        {
          speakerName: '苏曼卿',
          speakerTitle: '秘术统领',
          classId: 'hedge_mage',
          text: '「敌军已经开始派出三阶巨像与大魔导师驻防，正好检验大家晋升三阶与强化神兵的威力！」',
        },
      ],
    },
    preStoryBattle: {
      id: 'ch8_pre',
      title: '第八章决战 · 黑铁火山铸城',
      subtitle: '战前军议',
      beats: [
        {
          speakerName: '石明月',
          speakerTitle: '铁誓军团总帅',
          classId: 'iron_vanguard',
          text: '「铸城总督瓦尔坎自诩铁壁无敌。今日便以攻城破甲之阵踏平熔谷，升起我军战旗！」',
        },
      ],
    },
    postStoryBattle: {
      id: 'ch8_post',
      title: '捷报 · 黑铁铸城易主',
      subtitle: '第八章凯旋',
      beats: [
        {
          speakerName: '独孤绝',
          speakerTitle: '突击队统领',
          classId: 'oath_footman',
          text: '「哈哈，铸城工匠们听说我们是来解放北境的，立刻主动帮全军免费打磨兵器！下一步直奔东海沉星古港！」',
        },
      ],
    },
  },
  9: {
    chapter: 9,
    chapterName: '第九章 · 沉星古港',
    chapterSubtitle: '三桥并进强渡海峡，击溃叛军东海舰队军团',
    opening: {
      id: 'ch9_open',
      title: '第九章 · 进军沉星古港',
      subtitle: '全军迈向三阶巅峰',
      beats: [
        {
          speakerName: '拓跋烈',
          speakerTitle: '游击统领',
          classId: 'oath_footman',
          text: '「海风吹得人神清气爽！沉星古港的三座跨海铁桥是通往皇城近海的咽喉，拿下港口，我们的海上补给线就能全面畅通！」',
        },
      ],
    },
    preStoryBattle: {
      id: 'ch9_pre',
      title: '第九章决战 · 沉星古港三桥会战',
      subtitle: '战前军议',
      beats: [
        {
          speakerName: '慕容雪',
          speakerTitle: '先锋铁骑统领',
          classId: 'squire_cavalier',
          text: '「北中南三座大桥各有重兵把守。分派三路精锐战团同步强渡，互相策应，一举将提督奥古斯都赶下大海！」',
        },
      ],
    },
    postStoryBattle: {
      id: 'ch9_post',
      title: '捷报 · 沉星古港通航',
      subtitle: '第九章凯旋',
      beats: [
        {
          speakerName: '叶知秋',
          speakerTitle: '圣堂大司祭',
          classId: 'acolyte',
          text: '「港口的灯塔重新点亮了！满载粮草与秘宝的帝国商船已经靠岸，接下来就该去拔除天空中那座诡异的永夜高塔了。」',
        },
      ],
    },
  },
  10: {
    chapter: 10,
    chapterName: '第十章 · 永夜高塔',
    chapterSubtitle: '踏入星界秘法迷宫，摧毁笼罩北境的血月天象核心',
    opening: {
      id: 'ch10_open',
      title: '第十章 · 仰望永夜高塔',
      subtitle: '三阶宗师云集对决',
      beats: [
        {
          speakerName: '苏曼卿',
          speakerTitle: '大魔导统领',
          classId: 'hedge_mage',
          text: '「整片大陆的血月红雾源头就在这座永夜高塔顶层。只要击碎魔导核心，久违的灿烂阳光就会重回北境！」',
        },
      ],
    },
    preStoryBattle: {
      id: 'ch10_pre',
      title: '第十章决战 · 永夜星界高塔',
      subtitle: '战前军议',
      beats: [
        {
          speakerName: '石明月',
          speakerTitle: '铁誓军团总帅',
          classId: 'iron_vanguard',
          text: '「永夜大贤者拉扎勒斯擅长远程法术齐射。前排铁壁护阵、后排圣光驱散，稳扎稳打直捣高塔中枢！」',
        },
      ],
    },
    postStoryBattle: {
      id: 'ch10_post',
      title: '捷报 · 血月红雾驱散',
      subtitle: '第十章凯旋',
      beats: [
        {
          speakerName: '苏曼卿',
          speakerTitle: '大魔导统领',
          classId: 'hedge_mage',
          text: '「快看天上——猩红雾气散开了，万里晴空重现！失去了天象庇护的猩红皇城，此刻已在我们兵锋之下！」',
        },
      ],
    },
  },
  11: {
    chapter: 11,
    chapterName: '第十一章 · 猩红皇城外郭',
    chapterSubtitle: '三道城垣破城总攻，击溃御林铁骑军团',
    opening: {
      id: 'ch11_open',
      title: '第十一章 · 兵临猩红皇城',
      subtitle: '总攻前夜',
      beats: [
        {
          speakerName: '裴青鸾',
          speakerTitle: '重甲大将',
          classId: 'iron_vanguard',
          text: '「历经十章血战，我们的战团早已成为帝国最锋利的铁拳。皇城外郭虽有三层高墙，也挡不住全军三阶将士的冲锋！」',
        },
      ],
    },
    preStoryBattle: {
      id: 'ch11_pre',
      title: '第十一章决战 · 猩红皇城外郭破城战',
      subtitle: '战前军议',
      beats: [
        {
          speakerName: '石明月',
          speakerTitle: '铁誓军团总帅',
          classId: 'iron_vanguard',
          text: '「破开外郭大门，皇城圣殿便近在咫尺。全军列阵，三路总攻！」',
        },
      ],
    },
    postStoryBattle: {
      id: 'ch11_post',
      title: '捷报 · 皇城外郭告破',
      subtitle: '第十一章凯旋',
      beats: [
        {
          speakerName: '林清秋',
          speakerTitle: '神射手统领',
          classId: 'longbowman',
          text: '「外城守军已经全面缴械投降！前方只剩下最后一座黎明圣殿——做好最后的整备，去迎接真正的大结局吧！」',
        },
      ],
    },
  },
  12: {
    chapter: 12,
    chapterName: '第十二章 · 黎明圣殿终战',
    chapterSubtitle: '十二章收官史诗总决战！九宫满编大军彻底开创盛世黎明',
    opening: {
      id: 'ch12_open',
      title: '第十二章 · 黎明前的最后决战',
      subtitle: '铁誓全军誓师',
      beats: [
        {
          speakerName: '石明月',
          speakerTitle: '铁誓大将军',
          classId: 'iron_vanguard',
          text: '「从第一幕的灰烬哨站一路走到今日的十二幕圣殿门前，每一位姐妹都成长为了独当一面的传奇名将！」',
        },
        {
          speakerName: '叶知秋',
          speakerTitle: '炽天使大司祭',
          classId: 'acolyte',
          text: '「圣光与铁誓同在。打完这一仗，天下便彻底太平了！」',
        },
      ],
    },
    preStoryBattle: {
      id: 'ch12_pre',
      title: '终章决战 · 黎明圣殿大决战',
      subtitle: '最终誓师',
      beats: [
        {
          speakerName: '石明月',
          speakerTitle: '铁誓大将军',
          classId: 'iron_vanguard',
          text: '「血月皇帝莫德雷德就在正殿王座之上。全军九宫满编，三路齐驱——铁誓所向，万胜凯旋！」',
        },
      ],
    },
    postStoryBattle: {
      id: 'ch12_post',
      title: '大结局 · 十二章功成，盛世黎明',
      subtitle: '天下承平，铁誓传奇永存',
      beats: [
        {
          speakerName: '战地纪年',
          speakerTitle: '黎明新历元年',
          text: '血月皇帝轰然落败，圣殿穹顶洒下万丈金光。自东境至北疆十二大行省尽归和平，商旅云集、万民欢庆。',
        },
        {
          speakerName: '叶知秋',
          speakerTitle: '炽天使大司祭',
          classId: 'acolyte',
          text: '「全军清点完毕——所有将士平安凯旋！庆功大典与漫天烟火已经在圣殿广场准备就绪啦！」',
        },
        {
          speakerName: '石明月',
          speakerTitle: '铁誓帝国大将军',
          classId: 'iron_vanguard',
          text: '「这一路并肩同行，无怨无悔！举杯共庆盛世黎明——若各位仍想继续切磋试炼，无尽深渊的大门也随时为我们敞开！」',
        },
      ],
    },
  },
};
