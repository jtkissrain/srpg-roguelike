// ============================================================================
// Optional Custom Stage Registry (src/data/stages/customStages.ts)
// ============================================================================
// 游戏默认通过 Procedural Encounter Generator 自动生成全部战役关卡。
// 如需手工设计剧情关 / Boss 关，只需在此数组中添加 CustomStageDef 即可自动接管；
// 即使将此数组清空，游戏也能 100% 依靠程序化生成器正常运行。

import type { CustomStageDef } from '../../engine/types';

export const CUSTOM_STAGES: CustomStageDef[] = [
  {
    id: 'act1_citadel_gate_boss',
    title: '灰烬关隘 · 铁冠督军之怒',
    subtitle: '跨过古石拱桥，击溃驻守铁誓堡垒的猩红督军亲卫团',
    act: 1,
    layers: [6],
    nodeTypes: ['boss'],
    width: 12,
    height: 9,
    objective: 'defeat_boss',
    layout: [
      'MM..FFW..HMM',
      'M..F..W.F..M',
      '....R.W..U..',
      '.RRRRRBRRRC.',
      '....R.W..U..',
      '..F.H.W.F...',
      '....R.B.RR..',
      'M..F..W..H.M',
      'MM....W...MM',
    ],
    playerSpawns: [
      { x: 1, y: 3 },
      { x: 2, y: 5 },
      { x: 2, y: 2 },
    ],
    enemies: [
      {
        squadName: '猩红督军亲卫团',
        isBoss: true,
        mapX: 10,
        mapY: 3,
        units: [
          { classId: 'crimson_warlord', name: '督军巴尔萨泽', level: 2, row: 1, col: 2 },
          { classId: 'bone_pikeman', name: '铁冠卫士', level: 2, row: 0, col: 2 },
          { classId: 'heretic_preacher', name: '血月祭司', level: 2, row: 0, col: 0 },
          { classId: 'poacher_crossbow', name: '黑羽弩手', level: 2, row: 2, col: 0 },
        ],
      },
      {
        squadName: '断桥守备军',
        mapX: 7,
        mapY: 3,
        units: [
          { classId: 'bone_pikeman', level: 1, row: 1, col: 2 },
          { classId: 'raider_bandit', level: 1, row: 0, col: 2 },
          { classId: 'poacher_crossbow', level: 1, row: 1, col: 0 },
        ],
      },
      {
        squadName: '南岸伏击队',
        mapX: 8,
        mapY: 6,
        units: [
          { classId: 'raider_bandit', level: 1, row: 1, col: 2 },
          { classId: 'dread_outrider', level: 1, row: 2, col: 2 },
          { classId: 'plague_alchemist', level: 1, row: 1, col: 0 },
        ],
      },
    ],
    rewardGold: 220,
  },
];
