// ============================================================================
// Curated Big-Map Story Battles (6 Chapters, 24x16 -> 30x20)
// + 6 Curated Random-Pool Skirmish/Elite Templates (16x12 -> 20x14)
// ============================================================================
// ASCII Legend:
// . plains | F forest | H hill | R road | U ruins | C fort | B bridge
// W water  | M mountain | V village | K stronghold | S swamp | I snow

import type { CustomStageDef, CustomStageEnemySpec, GridCol, GridRow } from '../../engine/types';

function makeGrid(width: number, height: number, fill = '.'): string[][] {
  return Array.from({ length: height }, () => Array.from({ length: width }, () => fill));
}

function paintRect(grid: string[][], x1: number, y1: number, x2: number, y2: number, ch: string) {
  for (let y = Math.max(0, y1); y <= Math.min(grid.length - 1, y2); y++) {
    for (let x = Math.max(0, x1); x <= Math.min(grid[0].length - 1, x2); x++) {
      grid[y][x] = ch;
    }
  }
}

function paintPoints(grid: string[][], pts: Array<[number, number]>, ch: string) {
  for (const [x, y] of pts) {
    if (y >= 0 && y < grid.length && x >= 0 && x < grid[0].length) {
      grid[y][x] = ch;
    }
  }
}

function toLayout(grid: string[][]): string[] {
  return grid.map((r) => r.join(''));
}

function mkUnit(
  classId: string,
  level: number,
  row: GridRow,
  col: GridCol,
  name?: string
): CustomStageEnemySpec['units'][number] {
  return { classId, level, row, col, ...(name ? { name } : {}) };
}

// ---------- Chapter 1 Story Map (24x16): Ashfront Dual-Bridge Stronghold ----------
function buildCh1StoryLayout(): string[] {
  const g = makeGrid(24, 16, '.');
  // Mountain borders north & south
  paintRect(g, 0, 0, 23, 0, 'M');
  paintRect(g, 0, 15, 23, 15, 'M');
  paintPoints(g, [[0, 1], [1, 1], [22, 1], [23, 1], [0, 14], [1, 14], [22, 14], [23, 14]], 'M');
  // River splitting map vertically around x=11..12
  paintRect(g, 11, 1, 12, 14, 'W');
  // Two horizontal roads & twin stone bridges
  paintRect(g, 1, 4, 21, 4, 'R');
  paintRect(g, 1, 11, 21, 11, 'R');
  paintRect(g, 4, 4, 4, 11, 'R');
  paintRect(g, 16, 4, 16, 11, 'R');
  paintRect(g, 20, 4, 20, 11, 'R');
  paintPoints(g, [[11, 4], [12, 4], [11, 11], [12, 11]], 'B');
  // Forests, hills, ruins
  paintRect(g, 6, 1, 9, 3, 'F');
  paintRect(g, 6, 6, 8, 9, 'F');
  paintRect(g, 14, 1, 17, 2, 'F');
  paintRect(g, 14, 12, 18, 14, 'F');
  paintPoints(g, [[8, 2], [9, 7], [9, 8], [15, 6], [15, 9], [18, 5], [18, 10]], 'H');
  paintPoints(g, [[7, 12], [14, 7], [17, 8]], 'U');
  // Forts & 3 Capturable Villages & Enemy Stronghold
  paintPoints(g, [[13, 4], [13, 11], [18, 7]], 'C');
  paintPoints(g, [[5, 2], [9, 13], [16, 2]], 'V');
  paintPoints(g, [[21, 7]], 'K');
  g[7][20] = 'R';
  return toLayout(g);
}

// ---------- Chapter 2 Story Map (26x16): Bone Crossing Marsh & Crypt ----------
function buildCh2StoryLayout(): string[] {
  const g = makeGrid(26, 16, '.');
  paintRect(g, 0, 0, 25, 0, 'M');
  paintRect(g, 0, 15, 25, 15, 'M');
  // Marshlands in center
  paintRect(g, 8, 5, 15, 10, 'S');
  paintRect(g, 10, 1, 14, 3, 'S');
  paintRect(g, 11, 12, 16, 14, 'S');
  // Dry ancient causeway roads
  paintRect(g, 1, 3, 23, 3, 'R');
  paintRect(g, 1, 8, 23, 8, 'R');
  paintRect(g, 1, 12, 23, 12, 'R');
  paintRect(g, 6, 3, 6, 12, 'R');
  paintRect(g, 18, 3, 18, 12, 'R');
  paintRect(g, 23, 3, 23, 12, 'R');
  // Ruins, hills & dark woods
  paintRect(g, 19, 5, 22, 10, 'U');
  g[8][19] = 'R'; g[8][20] = 'R'; g[8][21] = 'R'; g[8][22] = 'R';
  paintPoints(g, [[7, 2], [7, 13], [16, 2], [16, 13], [17, 6], [17, 10]], 'H');
  paintRect(g, 3, 1, 5, 2, 'F');
  paintRect(g, 3, 13, 5, 14, 'F');
  // Capturable Villages, Forts, Boss Crypt Stronghold
  paintPoints(g, [[6, 1], [15, 14], [20, 2]], 'V');
  paintPoints(g, [[12, 8], [18, 3], [18, 12], [22, 7]], 'C');
  paintPoints(g, [[23, 8]], 'K');
  return toLayout(g);
}

// ---------- Chapter 3 Story Map (26x18): Iron Citadel Siege ----------
function buildCh3StoryLayout(): string[] {
  const g = makeGrid(26, 18, '.');
  paintRect(g, 0, 0, 25, 0, 'M');
  paintRect(g, 0, 17, 25, 17, 'M');
  // Outer moat river at x=12..13
  paintRect(g, 12, 1, 13, 16, 'W');
  // Citadel wall ridge at x=19 with 3 gates
  paintRect(g, 19, 1, 19, 16, 'M');
  // Three assault lanes + bridges + gates
  paintRect(g, 1, 4, 24, 4, 'R');
  paintRect(g, 1, 9, 24, 9, 'R');
  paintRect(g, 1, 14, 24, 14, 'R');
  paintRect(g, 5, 4, 5, 14, 'R');
  paintRect(g, 16, 4, 16, 14, 'R');
  paintRect(g, 22, 4, 22, 14, 'R');
  paintPoints(g, [[12, 4], [13, 4], [12, 9], [13, 9], [12, 14], [13, 14]], 'B');
  // Tactical cover
  paintRect(g, 7, 1, 10, 3, 'F');
  paintRect(g, 7, 15, 10, 16, 'F');
  paintPoints(g, [[8, 6], [9, 7], [8, 11], [9, 12], [15, 6], [15, 11], [21, 7], [21, 11]], 'H');
  paintPoints(g, [[10, 8], [10, 10], [17, 8], [17, 10]], 'U');
  paintPoints(g, [[6, 2], [6, 15], [16, 2]], 'V');
  paintPoints(g, [[14, 4], [14, 14], [20, 4], [20, 14], [21, 9]], 'C');
  paintPoints(g, [[24, 9]], 'K');
  return toLayout(g);
}

// ---------- Chapter 4 Story Map (28x18): Bloodmoon Cathedral Grand Plaza ----------
function buildCh4StoryLayout(): string[] {
  const g = makeGrid(28, 18, '.');
  paintRect(g, 0, 0, 27, 0, 'M');
  paintRect(g, 0, 17, 27, 17, 'M');
  // Wide grand avenue & flanking cloisters
  paintRect(g, 1, 8, 25, 9, 'R');
  paintRect(g, 1, 3, 25, 3, 'R');
  paintRect(g, 1, 14, 25, 14, 'R');
  paintRect(g, 6, 3, 6, 14, 'R');
  paintRect(g, 14, 3, 14, 14, 'R');
  paintRect(g, 21, 3, 21, 14, 'R');
  // Cloister ruins & pillars
  paintPoints(g, [[9, 5], [11, 5], [9, 12], [11, 12], [17, 5], [19, 5], [17, 12], [19, 12]], 'U');
  paintPoints(g, [[10, 6], [10, 11], [18, 6], [18, 11], [23, 6], [23, 11]], 'H');
  paintRect(g, 2, 1, 5, 2, 'F');
  paintRect(g, 2, 15, 5, 16, 'F');
  // Villages, Cathedral Bastions, High Altar Stronghold
  paintPoints(g, [[7, 1], [7, 16], [15, 1], [15, 16]], 'V');
  paintPoints(g, [[13, 3], [13, 14], [16, 8], [22, 3], [22, 14], [24, 8]], 'C');
  paintPoints(g, [[25, 8]], 'K');
  return toLayout(g);
}

// ---------- Chapter 5 Story Map (28x20): Eclipse Abyss Snow Ridge Defense ----------
function buildCh5StoryLayout(): string[] {
  const g = makeGrid(28, 20, 'I'); // Snowy alpine ridge!
  paintRect(g, 0, 0, 27, 0, 'M');
  paintRect(g, 0, 19, 27, 19, 'M');
  // Mountain choke points framing the player's western fortress line
  paintRect(g, 9, 1, 9, 5, 'M');
  paintRect(g, 9, 14, 9, 18, 'M');
  paintRect(g, 18, 1, 18, 4, 'M');
  paintRect(g, 18, 15, 18, 18, 'M');
  // Cleared roads across the snow
  paintRect(g, 1, 6, 26, 6, 'R');
  paintRect(g, 1, 10, 26, 10, 'R');
  paintRect(g, 1, 13, 26, 13, 'R');
  paintRect(g, 5, 3, 5, 16, 'R');
  paintRect(g, 13, 6, 13, 13, 'R');
  paintRect(g, 22, 5, 22, 14, 'R');
  // Snow hills, pine forests, ruins
  paintRect(g, 11, 2, 16, 4, 'F');
  paintRect(g, 11, 15, 16, 17, 'F');
  paintPoints(g, [[7, 7], [7, 12], [11, 8], [11, 11], [16, 8], [16, 11], [20, 7], [20, 12]], 'H');
  paintPoints(g, [[14, 9], [14, 10], [20, 9], [20, 10]], 'U');
  // Western defensive forts & villages (player can hold!), eastern abyssal strongholds
  paintPoints(g, [[4, 3], [4, 16], [13, 15]], 'V');
  paintPoints(g, [[6, 6], [6, 10], [6, 13], [15, 6], [15, 13], [23, 10]], 'C');
  paintPoints(g, [[25, 10]], 'K');
  return toLayout(g);
}

// ---------- Chapter 6 Story Map (30x20): Final Throne Grand Climax ----------
function buildCh6StoryLayout(): string[] {
  const g = makeGrid(30, 20, '.');
  paintRect(g, 0, 0, 29, 0, 'M');
  paintRect(g, 0, 19, 29, 19, 'M');
  // Inner lava/dark moat around x=14..15 with 3 grand bridges
  paintRect(g, 14, 1, 15, 18, 'W');
  // Grand 3-lane royal approaches
  paintRect(g, 1, 4, 27, 4, 'R');
  paintRect(g, 1, 9, 27, 10, 'R');
  paintRect(g, 1, 15, 27, 15, 'R');
  paintRect(g, 6, 4, 6, 15, 'R');
  paintRect(g, 11, 4, 11, 15, 'R');
  paintRect(g, 19, 4, 19, 15, 'R');
  paintRect(g, 25, 4, 25, 15, 'R');
  paintPoints(g, [[14, 4], [15, 4], [14, 9], [15, 9], [14, 10], [15, 10], [14, 15], [15, 15]], 'B');
  // Courtyard cover & royal bastions
  paintRect(g, 8, 1, 10, 2, 'F');
  paintRect(g, 8, 17, 10, 18, 'F');
  paintPoints(g, [[9, 6], [9, 13], [17, 6], [17, 13], [22, 6], [22, 13]], 'H');
  paintPoints(g, [[12, 7], [12, 12], [21, 7], [21, 12], [24, 7], [24, 12]], 'U');
  paintPoints(g, [[7, 2], [7, 17], [20, 2], [20, 17]], 'V');
  paintPoints(g, [[16, 4], [16, 15], [18, 9], [23, 4], [23, 15], [26, 9], [26, 10]], 'C');
  paintPoints(g, [[27, 9]], 'K');
  return toLayout(g);
}

// ---------- Curated Skirmish / Elite Random-Pool Templates (16x12 & 20x14) ----------
function buildSkirmishVillageLayout(): string[] {
  const g = makeGrid(16, 12, '.');
  paintRect(g, 0, 0, 15, 0, 'M');
  paintRect(g, 0, 11, 15, 11, 'M');
  paintRect(g, 1, 5, 14, 6, 'R');
  paintRect(g, 7, 2, 7, 9, 'R');
  paintRect(g, 4, 1, 6, 3, 'F');
  paintRect(g, 9, 8, 12, 10, 'F');
  paintPoints(g, [[6, 8], [10, 3], [11, 4]], 'H');
  paintPoints(g, [[7, 2], [11, 9]], 'V');
  paintPoints(g, [[11, 5]], 'C');
  return toLayout(g);
}

function buildEliteBridgeFortLayout(): string[] {
  const g = makeGrid(20, 14, '.');
  paintRect(g, 0, 0, 19, 0, 'M');
  paintRect(g, 0, 13, 19, 13, 'M');
  paintRect(g, 9, 1, 10, 12, 'W');
  paintRect(g, 1, 4, 18, 4, 'R');
  paintRect(g, 1, 9, 18, 9, 'R');
  paintRect(g, 4, 4, 4, 9, 'R');
  paintRect(g, 14, 4, 14, 9, 'R');
  paintPoints(g, [[9, 4], [10, 4], [9, 9], [10, 9]], 'B');
  paintRect(g, 5, 1, 7, 2, 'F');
  paintRect(g, 5, 11, 7, 12, 'F');
  paintPoints(g, [[7, 6], [7, 7], [13, 6], [13, 7]], 'H');
  paintPoints(g, [[6, 2], [15, 11]], 'V');
  paintPoints(g, [[12, 4], [12, 9], [16, 6]], 'C');
  return toLayout(g);
}

export const CUSTOM_STAGES: CustomStageDef[] = [
  // ==========================================================================
  // CHAPTER 1 STORY BATTLE (24x16 · Capture Stronghold · 8 Enemy Squads + Reinf)
  // ==========================================================================
  {
    id: 'ch1_story_ashfront_gate',
    title: '灰烬关隘 · 双桥收复战',
    subtitle: '分路强渡灰烬双桥，解放沿河村镇并攻占敌军关隘本阵（或全歼敌军）',
    act: 1,
    chapter: 1,
    battleTypes: ['story'],
    nodeTypes: ['boss'],
    width: 24,
    height: 16,
    objective: 'capture_stronghold',
    deploymentCap: 4,
    layout: buildCh1StoryLayout(),
    playerSpawns: [
      { x: 2, y: 4 }, { x: 3, y: 4 }, { x: 2, y: 6 }, { x: 3, y: 7 },
      { x: 2, y: 9 }, { x: 3, y: 11 }, { x: 2, y: 11 }, { x: 4, y: 8 },
    ],
    enemies: [
      {
        squadName: '关隘本阵主将团',
        isBoss: true,
        aiRole: 'boss',
        mapX: 21,
        mapY: 7,
        units: [
          mkUnit('bone_pikeman', 7, 1, 2, '关隘统领瓦莱里安'),
          mkUnit('raider_bandit', 7, 0, 2, '铁冠近卫'),
          mkUnit('heretic_preacher', 7, 0, 0, '血月布道官'),
          mkUnit('poacher_crossbow', 7, 2, 0, '黑羽弩手'),
        ],
      },
      {
        squadName: '北桥堡垒守备军',
        aiRole: 'guard',
        mapX: 13,
        mapY: 4,
        units: [
          mkUnit('bone_pikeman', 6, 1, 2),
          mkUnit('raider_bandit', 6, 0, 2),
          mkUnit('poacher_crossbow', 6, 1, 0),
        ],
      },
      {
        squadName: '南桥堡垒守备军',
        aiRole: 'guard',
        mapX: 13,
        mapY: 11,
        units: [
          mkUnit('bone_pikeman', 6, 1, 2),
          mkUnit('raider_bandit', 6, 2, 2),
          mkUnit('plague_alchemist', 6, 1, 0),
        ],
      },
      {
        squadName: '西岸斥候前锋',
        aiRole: 'aggressive',
        mapX: 8,
        mapY: 4,
        units: [
          mkUnit('raider_bandit', 5, 1, 2),
          mkUnit('poacher_crossbow', 5, 1, 0),
          mkUnit('dread_outrider', 5, 0, 2),
        ],
      },
      {
        squadName: '南林游击劫掠队',
        aiRole: 'flank',
        mapX: 8,
        mapY: 11,
        units: [
          mkUnit('dread_outrider', 5, 1, 2),
          mkUnit('raider_bandit', 5, 2, 2),
          mkUnit('poacher_crossbow', 5, 0, 0),
        ],
      },
      {
        squadName: '中堡弩手连',
        aiRole: 'guard',
        mapX: 18,
        mapY: 7,
        units: [
          mkUnit('bone_pikeman', 6, 1, 2),
          mkUnit('poacher_crossbow', 6, 0, 0),
          mkUnit('heretic_preacher', 6, 2, 0),
        ],
      },
      {
        squadName: '北村掠夺骑兵',
        aiRole: 'flank',
        mapX: 16,
        mapY: 3,
        units: [
          mkUnit('dread_outrider', 6, 1, 2),
          mkUnit('dread_outrider', 6, 0, 2),
          mkUnit('plague_alchemist', 6, 1, 0),
        ],
      },
      {
        squadName: '东岸预备盾营',
        aiRole: 'aggressive',
        mapX: 17,
        mapY: 11,
        units: [
          mkUnit('bone_pikeman', 6, 1, 2),
          mkUnit('raider_bandit', 6, 0, 2),
          mkUnit('poacher_crossbow', 6, 2, 0),
        ],
      },
    ],
    reinforcements: [
      {
        turn: 4,
        announcement: '敌军东岸预备骑兵团从东北驿道驰援战场！',
        enemies: [
          {
            squadName: '东岸驰援鸦骑团',
            aiRole: 'flank',
            mapX: 22,
            mapY: 4,
            units: [
              mkUnit('dread_outrider', 6, 1, 2),
              mkUnit('dread_outrider', 6, 0, 2),
              mkUnit('poacher_crossbow', 6, 1, 0),
            ],
          },
        ],
      },
    ],
    rewardGold: 260,
  },

  // ==========================================================================
  // CHAPTER 2 STORY BATTLE (26x16 · Defeat Boss · 9 Enemy Squads + Reinf)
  // ==========================================================================
  {
    id: 'ch2_story_bone_crossing',
    title: '白骨陵寝 · 沼泽破阵战',
    subtitle: '避开腐毒沼泽沿三路古道齐头并进，斩破枯骨主祭拉扎勒斯的死灵法阵',
    act: 2,
    chapter: 2,
    battleTypes: ['story'],
    nodeTypes: ['boss'],
    width: 26,
    height: 16,
    objective: 'defeat_boss',
    deploymentCap: 5,
    layout: buildCh2StoryLayout(),
    playerSpawns: [
      { x: 2, y: 3 }, { x: 2, y: 6 }, { x: 2, y: 8 }, { x: 2, y: 10 },
      { x: 2, y: 12 }, { x: 4, y: 5 }, { x: 4, y: 8 }, { x: 4, y: 11 },
    ],
    enemies: [
      {
        squadName: '白骨死灵主祭团',
        isBoss: true,
        aiRole: 'boss',
        mapX: 23,
        mapY: 8,
        units: [
          mkUnit('heretic_preacher', 14, 1, 0, '枯骨主祭拉扎勒斯'),
          mkUnit('bone_pikeman', 13, 1, 2, '陵墓重盾卫'),
          mkUnit('bone_pikeman', 13, 0, 2, '白骨近卫'),
          mkUnit('plague_alchemist', 13, 2, 0, '瘟疫药师'),
        ],
      },
      {
        squadName: '中道堡垒白骨营',
        aiRole: 'guard',
        mapX: 12,
        mapY: 8,
        units: [
          mkUnit('bone_pikeman', 12, 1, 2),
          mkUnit('raider_bandit', 12, 0, 2),
          mkUnit('plague_alchemist', 12, 1, 0),
          mkUnit('poacher_crossbow', 12, 2, 0),
        ],
      },
      {
        squadName: '北道鸦骑巡逻队',
        aiRole: 'flank',
        mapX: 11,
        mapY: 3,
        units: [
          mkUnit('dread_outrider', 12, 1, 2),
          mkUnit('dread_outrider', 12, 2, 2),
          mkUnit('poacher_crossbow', 12, 0, 0),
        ],
      },
      {
        squadName: '南道瘟疫突击营',
        aiRole: 'aggressive',
        mapX: 11,
        mapY: 12,
        units: [
          mkUnit('bone_pikeman', 12, 1, 2),
          mkUnit('raider_bandit', 12, 0, 2),
          mkUnit('plague_alchemist', 12, 1, 0),
          mkUnit('heretic_preacher', 12, 2, 0),
        ],
      },
      {
        squadName: '北堡守备队',
        aiRole: 'guard',
        mapX: 18,
        mapY: 3,
        units: [
          mkUnit('bone_pikeman', 13, 1, 2),
          mkUnit('poacher_crossbow', 13, 0, 0),
          mkUnit('heretic_preacher', 13, 2, 0),
          mkUnit('raider_bandit', 13, 2, 2),
        ],
      },
      {
        squadName: '南堡守备队',
        aiRole: 'guard',
        mapX: 18,
        mapY: 12,
        units: [
          mkUnit('bone_pikeman', 13, 1, 2),
          mkUnit('plague_alchemist', 13, 0, 0),
          mkUnit('poacher_crossbow', 13, 2, 0),
          mkUnit('dread_outrider', 13, 0, 2),
        ],
      },
      {
        squadName: '陵寝前门重盾卫',
        aiRole: 'guard',
        mapX: 22,
        mapY: 7,
        units: [
          mkUnit('bone_pikeman', 13, 1, 2),
          mkUnit('bone_pikeman', 13, 0, 2),
          mkUnit('heretic_preacher', 13, 1, 0),
          mkUnit('plague_alchemist', 13, 2, 0),
        ],
      },
      {
        squadName: '荒原游骑侧翼',
        aiRole: 'flank',
        mapX: 17,
        mapY: 7,
        units: [
          mkUnit('dread_outrider', 12, 1, 2),
          mkUnit('raider_bandit', 12, 0, 2),
          mkUnit('poacher_crossbow', 12, 1, 0),
        ],
      },
      {
        squadName: '西道前哨巡兵',
        aiRole: 'aggressive',
        mapX: 8,
        mapY: 3,
        units: [
          mkUnit('raider_bandit', 11, 1, 2),
          mkUnit('bone_pikeman', 11, 2, 2),
          mkUnit('poacher_crossbow', 11, 1, 0),
        ],
      },
      {
        squadName: '南沼伏击弩队',
        aiRole: 'flank',
        mapX: 9,
        mapY: 12,
        units: [
          mkUnit('bone_pikeman', 12, 1, 2),
          mkUnit('dread_outrider', 12, 0, 2),
          mkUnit('poacher_crossbow', 12, 1, 0),
          mkUnit('plague_alchemist', 12, 2, 0),
        ],
      },
      {
        squadName: '中道瘟疫督战营',
        aiRole: 'aggressive',
        mapX: 16,
        mapY: 8,
        units: [
          mkUnit('bone_pikeman', 13, 1, 2),
          mkUnit('raider_bandit', 13, 0, 2),
          mkUnit('heretic_preacher', 13, 1, 0),
          mkUnit('plague_alchemist', 13, 2, 0),
        ],
      },
    ],
    reinforcements: [
      {
        turn: 3,
        announcement: '沼泽北岸杀出一支鸦骑增援团！',
        enemies: [
          {
            squadName: '北岸突袭鸦骑团',
            aiRole: 'flank',
            mapX: 22,
            mapY: 3,
            units: [
              mkUnit('dread_outrider', 13, 1, 2),
              mkUnit('dread_outrider', 13, 0, 2),
              mkUnit('poacher_crossbow', 13, 1, 0),
              mkUnit('heretic_preacher', 13, 2, 0),
            ],
          },
        ],
      },
      {
        turn: 5,
        announcement: '陵寝南北墓道涌出两支亡灵增援军！',
        enemies: [
          {
            squadName: '北墓道死灵援军',
            aiRole: 'aggressive',
            mapX: 24,
            mapY: 3,
            units: [
              mkUnit('bone_pikeman', 13, 1, 2),
              mkUnit('dread_outrider', 13, 0, 2),
              mkUnit('plague_alchemist', 13, 1, 0),
              mkUnit('poacher_crossbow', 13, 2, 0),
            ],
          },
          {
            squadName: '南墓道死灵援军',
            aiRole: 'flank',
            mapX: 24,
            mapY: 12,
            units: [
              mkUnit('dread_outrider', 13, 1, 2),
              mkUnit('raider_bandit', 13, 2, 2),
              mkUnit('poacher_crossbow', 13, 0, 0),
              mkUnit('heretic_preacher', 13, 1, 0),
            ],
          },
        ],
      },
    ],
    rewardGold: 330,
  },

  // ==========================================================================
  // CHAPTER 3 STORY BATTLE (26x18 · Capture Stronghold · First T2 Boss Legion)
  // ==========================================================================
  {
    id: 'ch3_story_iron_citadel',
    title: '铁誓古堡 · 三桥光复战',
    subtitle: '强渡三座古桥、突破古堡石墙缺口，光复执政庭本阵（敌方首现二阶精锐！）',
    act: 3,
    chapter: 3,
    battleTypes: ['story'],
    nodeTypes: ['boss'],
    width: 26,
    height: 18,
    objective: 'capture_stronghold',
    deploymentCap: 6,
    layout: buildCh3StoryLayout(),
    playerSpawns: [
      { x: 2, y: 4 }, { x: 2, y: 7 }, { x: 2, y: 9 }, { x: 2, y: 11 },
      { x: 2, y: 14 }, { x: 4, y: 6 }, { x: 4, y: 9 }, { x: 4, y: 12 },
    ],
    enemies: [
      {
        squadName: '执政庭处刑主将团',
        isBoss: true,
        aiRole: 'boss',
        mapX: 24,
        mapY: 9,
        units: [
          mkUnit('ash_executioner', 3, 1, 2, '执政官海因里希'),
          mkUnit('grave_knight', 3, 0, 2, '铁壁黑骑士'),
          mkUnit('cult_arcanist', 3, 0, 0, '血月大秘师'),
          mkUnit('blood_archer', 3, 2, 0, '猩红狙杀手'),
          mkUnit('heretic_preacher', 19, 1, 0, '御前布道长'),
        ],
      },
      {
        squadName: '北桥桥头守卫',
        aiRole: 'guard',
        mapX: 14,
        mapY: 4,
        units: [
          mkUnit('grave_knight', 2, 1, 2),
          mkUnit('bone_pikeman', 18, 0, 2),
          mkUnit('poacher_crossbow', 18, 0, 0),
          mkUnit('heretic_preacher', 18, 2, 0),
        ],
      },
      {
        squadName: '中桥强袭前锋',
        aiRole: 'aggressive',
        mapX: 14,
        mapY: 9,
        units: [
          mkUnit('ash_executioner', 2, 1, 2),
          mkUnit('raider_bandit', 18, 2, 2),
          mkUnit('plague_alchemist', 18, 1, 0),
          mkUnit('poacher_crossbow', 18, 0, 0),
        ],
      },
      {
        squadName: '南桥桥头守卫',
        aiRole: 'guard',
        mapX: 14,
        mapY: 14,
        units: [
          mkUnit('grave_knight', 2, 1, 2),
          mkUnit('dread_outrider', 18, 0, 2),
          mkUnit('blood_archer', 2, 1, 0),
          mkUnit('plague_alchemist', 18, 2, 0),
        ],
      },
      {
        squadName: '西岸北路哨骑',
        aiRole: 'flank',
        mapX: 9,
        mapY: 4,
        units: [
          mkUnit('dread_outrider', 18, 1, 2),
          mkUnit('dread_outrider', 18, 0, 2),
          mkUnit('poacher_crossbow', 18, 1, 0),
          mkUnit('raider_bandit', 18, 2, 2),
        ],
      },
      {
        squadName: '西岸南路哨营',
        aiRole: 'aggressive',
        mapX: 9,
        mapY: 14,
        units: [
          mkUnit('bone_pikeman', 18, 1, 2),
          mkUnit('raider_bandit', 18, 0, 2),
          mkUnit('plague_alchemist', 18, 1, 0),
          mkUnit('heretic_preacher', 18, 2, 0),
        ],
      },
      {
        squadName: '北城门处刑卫队',
        aiRole: 'guard',
        mapX: 20,
        mapY: 4,
        units: [
          mkUnit('ash_executioner', 2, 1, 2),
          mkUnit('grave_knight', 2, 0, 2),
          mkUnit('blood_archer', 2, 1, 0),
          mkUnit('cult_arcanist', 2, 2, 0),
        ],
      },
      {
        squadName: '南城门秘术卫队',
        aiRole: 'guard',
        mapX: 20,
        mapY: 14,
        units: [
          mkUnit('grave_knight', 2, 1, 2),
          mkUnit('ash_executioner', 2, 2, 2),
          mkUnit('cult_arcanist', 2, 0, 0),
          mkUnit('blood_archer', 2, 2, 0),
        ],
      },
      {
        squadName: '内城中门铁盾团',
        aiRole: 'guard',
        mapX: 21,
        mapY: 9,
        units: [
          mkUnit('grave_knight', 2, 1, 2),
          mkUnit('bone_pikeman', 19, 0, 2),
          mkUnit('cult_arcanist', 2, 1, 0),
          mkUnit('heretic_preacher', 19, 2, 0),
        ],
      },
      {
        squadName: '外庭机动游骑',
        aiRole: 'flank',
        mapX: 16,
        mapY: 7,
        units: [
          mkUnit('dread_outrider', 19, 1, 2),
          mkUnit('dread_outrider', 19, 2, 2),
          mkUnit('blood_archer', 2, 0, 0),
          mkUnit('raider_bandit', 19, 0, 2),
        ],
      },
      {
        squadName: '西岸中路迎击营',
        aiRole: 'aggressive',
        mapX: 9,
        mapY: 9,
        units: [
          mkUnit('grave_knight', 2, 1, 2),
          mkUnit('raider_bandit', 18, 0, 2),
          mkUnit('blood_archer', 2, 1, 0),
          mkUnit('heretic_preacher', 18, 2, 0),
        ],
      },
      {
        squadName: '外庭南翼督战营',
        aiRole: 'aggressive',
        mapX: 16,
        mapY: 12,
        units: [
          mkUnit('ash_executioner', 2, 1, 2),
          mkUnit('bone_pikeman', 19, 0, 2),
          mkUnit('cult_arcanist', 2, 1, 0),
          mkUnit('plague_alchemist', 19, 2, 0),
        ],
      },
    ],
    reinforcements: [
      {
        turn: 3,
        announcement: '古堡中门冲出黑鸦重骑先遣援军！',
        enemies: [
          {
            squadName: '中门先遣铁骑营',
            aiRole: 'flank',
            mapX: 22,
            mapY: 9,
            units: [
              mkUnit('grave_knight', 2, 1, 2),
              mkUnit('dread_outrider', 19, 0, 2),
              mkUnit('blood_archer', 2, 1, 0),
              mkUnit('heretic_preacher', 19, 2, 0),
            ],
          },
        ],
      },
      {
        turn: 5,
        announcement: '古堡南北偏门冲出二阶黑骑士增援团！',
        enemies: [
          {
            squadName: '古堡北翼援军',
            aiRole: 'flank',
            mapX: 23,
            mapY: 4,
            units: [
              mkUnit('grave_knight', 2, 1, 2),
              mkUnit('ash_executioner', 2, 0, 2),
              mkUnit('blood_archer', 2, 1, 0),
              mkUnit('heretic_preacher', 19, 2, 0),
            ],
          },
          {
            squadName: '古堡南翼援军',
            aiRole: 'aggressive',
            mapX: 23,
            mapY: 14,
            units: [
              mkUnit('ash_executioner', 2, 1, 2),
              mkUnit('grave_knight', 2, 2, 2),
              mkUnit('cult_arcanist', 2, 0, 0),
              mkUnit('blood_archer', 2, 2, 0),
            ],
          },
        ],
      },
    ],
    rewardGold: 410,
  },

  // ==========================================================================
  // CHAPTER 4 STORY BATTLE (28x18 · Defeat Boss · Full T2 Grand Cathedral)
  // ==========================================================================
  {
    id: 'ch4_story_bloodmoon_cathedral',
    title: '血月大教堂 · 圣城广场大会战',
    subtitle: '六路战团齐进圣城大广场，击败正殿阶前总帅阿撒托斯收复血月圣城',
    act: 4,
    chapter: 4,
    battleTypes: ['story'],
    nodeTypes: ['boss'],
    width: 28,
    height: 18,
    objective: 'defeat_boss',
    deploymentCap: 7,
    layout: buildCh4StoryLayout(),
    playerSpawns: [
      { x: 2, y: 3 }, { x: 2, y: 6 }, { x: 2, y: 8 }, { x: 2, y: 9 },
      { x: 2, y: 11 }, { x: 2, y: 14 }, { x: 4, y: 7 }, { x: 4, y: 10 },
    ],
    enemies: [
      {
        squadName: '圣坛黑钢总帅亲卫',
        isBoss: true,
        aiRole: 'boss',
        mapX: 25,
        mapY: 8,
        units: [
          mkUnit('grave_knight', 11, 1, 2, '黑钢总帅阿撒托斯'),
          mkUnit('ash_executioner', 10, 0, 2, '猩红斧将'),
          mkUnit('dread_juggernaut', 10, 2, 2, '破城重甲'),
          mkUnit('cult_arcanist', 10, 0, 0, '血月大秘师'),
          mkUnit('battle_cleric', 10, 2, 0, '黑堂牧师'),
        ],
      },
      {
        squadName: '广场中轴先锋团',
        aiRole: 'aggressive',
        mapX: 11,
        mapY: 8,
        units: [
          mkUnit('tower_templar', 9, 1, 2),
          mkUnit('ash_executioner', 9, 0, 2),
          mkUnit('blood_archer', 9, 0, 0),
          mkUnit('cult_arcanist', 9, 2, 0),
          mkUnit('battle_cleric', 9, 1, 0),
        ],
      },
      {
        squadName: '北回廊铁骑营',
        aiRole: 'flank',
        mapX: 13,
        mapY: 3,
        units: [
          mkUnit('black_lancer', 9, 1, 2),
          mkUnit('black_lancer', 9, 0, 2),
          mkUnit('blood_archer', 9, 1, 0),
          mkUnit('inquisitor', 9, 2, 0),
        ],
      },
      {
        squadName: '南回廊处刑营',
        aiRole: 'flank',
        mapX: 13,
        mapY: 14,
        units: [
          mkUnit('ash_executioner', 9, 1, 2),
          mkUnit('dread_juggernaut', 9, 2, 2),
          mkUnit('cult_arcanist', 9, 0, 0),
          mkUnit('blood_archer', 9, 1, 0),
        ],
      },
      {
        squadName: '中庭堡垒盾阵',
        aiRole: 'guard',
        mapX: 16,
        mapY: 8,
        units: [
          mkUnit('grave_knight', 10, 1, 2),
          mkUnit('tower_templar', 10, 0, 2),
          mkUnit('inquisitor', 10, 0, 0),
          mkUnit('battle_cleric', 10, 2, 0),
          mkUnit('blood_archer', 10, 1, 0),
        ],
      },
      {
        squadName: '东侧北堡守备团',
        aiRole: 'guard',
        mapX: 22,
        mapY: 3,
        units: [
          mkUnit('tower_templar', 10, 1, 2),
          mkUnit('black_lancer', 10, 2, 2),
          mkUnit('blood_archer', 10, 0, 0),
          mkUnit('cult_arcanist', 10, 1, 0),
        ],
      },
      {
        squadName: '东侧南堡守备团',
        aiRole: 'guard',
        mapX: 22,
        mapY: 14,
        units: [
          mkUnit('grave_knight', 10, 1, 2),
          mkUnit('ash_executioner', 10, 0, 2),
          mkUnit('cult_arcanist', 10, 1, 0),
          mkUnit('inquisitor', 10, 2, 0),
        ],
      },
      {
        squadName: '正殿阶前铁卫',
        aiRole: 'guard',
        mapX: 24,
        mapY: 9,
        units: [
          mkUnit('dread_juggernaut', 10, 1, 2),
          mkUnit('grave_knight', 10, 0, 2),
          mkUnit('battle_cleric', 10, 0, 0),
          mkUnit('blood_archer', 10, 2, 0),
          mkUnit('cult_arcanist', 10, 1, 0),
        ],
      },
      {
        squadName: '北侧巡逻猎杀队',
        aiRole: 'aggressive',
        mapX: 18,
        mapY: 6,
        units: [
          mkUnit('black_lancer', 9, 1, 2),
          mkUnit('ash_executioner', 9, 0, 2),
          mkUnit('blood_archer', 9, 1, 0),
          mkUnit('inquisitor', 9, 2, 0),
        ],
      },
      {
        squadName: '南侧巡逻秘术队',
        aiRole: 'aggressive',
        mapX: 18,
        mapY: 11,
        units: [
          mkUnit('grave_knight', 9, 1, 2),
          mkUnit('dread_juggernaut', 9, 2, 2),
          mkUnit('cult_arcanist', 9, 0, 0),
          mkUnit('battle_cleric', 9, 1, 0),
        ],
      },
      {
        squadName: '西广场北翼迎击营',
        aiRole: 'aggressive',
        mapX: 9,
        mapY: 3,
        units: [
          mkUnit('tower_templar', 9, 1, 2),
          mkUnit('black_lancer', 9, 0, 2),
          mkUnit('blood_archer', 9, 1, 0),
          mkUnit('battle_cleric', 9, 2, 0),
        ],
      },
      {
        squadName: '西广场南翼迎击营',
        aiRole: 'aggressive',
        mapX: 9,
        mapY: 14,
        units: [
          mkUnit('grave_knight', 9, 1, 2),
          mkUnit('ash_executioner', 9, 2, 2),
          mkUnit('cult_arcanist', 9, 0, 0),
          mkUnit('inquisitor', 9, 1, 0),
        ],
      },
      {
        squadName: '正殿北翼禁卫队',
        aiRole: 'guard',
        mapX: 23,
        mapY: 6,
        units: [
          mkUnit('tower_templar', 10, 1, 2),
          mkUnit('ash_executioner', 10, 0, 2),
          mkUnit('blood_archer', 10, 0, 0),
          mkUnit('cult_arcanist', 10, 1, 0),
          mkUnit('battle_cleric', 10, 2, 0),
        ],
      },
    ],
    reinforcements: [
      {
        turn: 3,
        announcement: '圣城南北回廊杀出两支血月机动队！',
        enemies: [
          {
            squadName: '回廊北侧机动队',
            aiRole: 'flank',
            mapX: 25,
            mapY: 3,
            units: [
              mkUnit('black_lancer', 10, 1, 2),
              mkUnit('ash_executioner', 10, 0, 2),
              mkUnit('blood_archer', 10, 1, 0),
              mkUnit('battle_cleric', 10, 2, 0),
            ],
          },
          {
            squadName: '回廊南侧机动队',
            aiRole: 'flank',
            mapX: 25,
            mapY: 14,
            units: [
              mkUnit('grave_knight', 10, 1, 2),
              mkUnit('black_lancer', 10, 2, 2),
              mkUnit('cult_arcanist', 10, 0, 0),
              mkUnit('inquisitor', 10, 1, 0),
            ],
          },
        ],
      },
      {
        turn: 5,
        announcement: '大教堂侧门杀出黑曜铁骑增援团！',
        enemies: [
          {
            squadName: '圣城北门骑兵援军',
            aiRole: 'flank',
            mapX: 26,
            mapY: 3,
            units: [
              mkUnit('black_lancer', 10, 1, 2),
              mkUnit('black_lancer', 10, 0, 2),
              mkUnit('blood_archer', 10, 1, 0),
              mkUnit('inquisitor', 10, 2, 0),
            ],
          },
          {
            squadName: '圣城南门重斧援军',
            aiRole: 'aggressive',
            mapX: 26,
            mapY: 14,
            units: [
              mkUnit('ash_executioner', 10, 1, 2),
              mkUnit('grave_knight', 10, 2, 2),
              mkUnit('cult_arcanist', 10, 0, 0),
              mkUnit('battle_cleric', 10, 1, 0),
            ],
          },
        ],
      },
    ],
    rewardGold: 480,
  },

  // ==========================================================================
  // CHAPTER 5 STORY BATTLE (28x20 · Survive 7 Turns OR Rout · Snow Ridge + T3 Lich)
  // ==========================================================================
  {
    id: 'ch5_story_eclipse_defense',
    title: '日蚀雪岭 · 铁壁合围战',
    subtitle: '依托雪岭三座堡垒坚守 7 回合迎候帝国主力合围（若直接全歼敌军亦可提前大捷！）',
    act: 5,
    chapter: 5,
    battleTypes: ['story'],
    nodeTypes: ['boss'],
    width: 28,
    height: 20,
    objective: 'survive_turns',
    surviveTurnsTarget: 7,
    deploymentCap: 8,
    layout: buildCh5StoryLayout(),
    playerSpawns: [
      { x: 5, y: 6 }, { x: 6, y: 6 }, { x: 5, y: 10 }, { x: 6, y: 10 },
      { x: 5, y: 13 }, { x: 6, y: 13 }, { x: 4, y: 8 }, { x: 4, y: 12 },
    ],
    enemies: [
      {
        squadName: '枯骨大领主冥域亲卫',
        isBoss: true,
        aiRole: 'boss',
        mapX: 25,
        mapY: 10,
        units: [
          mkUnit('lich_archon', 4, 1, 0, '枯骨大领主拉扎勒斯'),
          mkUnit('grave_knight', 19, 1, 2, '冥王黑骑士'),
          mkUnit('grave_knight', 19, 0, 2, '永夜盾卫'),
          mkUnit('ash_executioner', 19, 2, 2, '深渊处刑官'),
          mkUnit('cult_arcanist', 19, 0, 0, '死灵大秘师'),
        ],
      },
      {
        squadName: '雪岭北路强袭团',
        aiRole: 'aggressive',
        mapX: 13,
        mapY: 6,
        units: [
          mkUnit('black_lancer', 17, 1, 2),
          mkUnit('ash_executioner', 17, 0, 2),
          mkUnit('blood_archer', 17, 0, 0),
          mkUnit('inquisitor', 17, 2, 0),
          mkUnit('battle_cleric', 17, 1, 0),
        ],
      },
      {
        squadName: '雪岭中路破城营',
        aiRole: 'aggressive',
        mapX: 13,
        mapY: 10,
        units: [
          mkUnit('dread_juggernaut', 17, 1, 2),
          mkUnit('tower_templar', 17, 0, 2),
          mkUnit('cult_arcanist', 17, 0, 0),
          mkUnit('blood_archer', 17, 2, 0),
          mkUnit('battle_cleric', 17, 1, 0),
        ],
      },
      {
        squadName: '雪岭南路死灵团',
        aiRole: 'aggressive',
        mapX: 13,
        mapY: 13,
        units: [
          mkUnit('grave_knight', 17, 1, 2),
          mkUnit('ash_executioner', 17, 2, 2),
          mkUnit('cult_arcanist', 17, 0, 0),
          mkUnit('blood_archer', 17, 1, 0),
          mkUnit('inquisitor', 17, 2, 0),
        ],
      },
      {
        squadName: '北林游骑包抄队',
        aiRole: 'flank',
        mapX: 15,
        mapY: 4,
        units: [
          mkUnit('black_lancer', 18, 1, 2),
          mkUnit('black_lancer', 18, 0, 2),
          mkUnit('blood_archer', 18, 1, 0),
          mkUnit('cult_arcanist', 18, 2, 0),
        ],
      },
      {
        squadName: '南林暗影突击队',
        aiRole: 'flank',
        mapX: 15,
        mapY: 15,
        units: [
          mkUnit('ash_executioner', 18, 1, 2),
          mkUnit('black_lancer', 18, 2, 2),
          mkUnit('blood_archer', 18, 0, 0),
          mkUnit('inquisitor', 18, 1, 0),
        ],
      },
      {
        squadName: '中堡督战队',
        aiRole: 'guard',
        mapX: 15,
        mapY: 6,
        units: [
          mkUnit('tower_templar', 18, 1, 2),
          mkUnit('grave_knight', 18, 0, 2),
          mkUnit('cult_arcanist', 18, 0, 0),
          mkUnit('battle_cleric', 18, 2, 0),
        ],
      },
      {
        squadName: '南堡铁卫团',
        aiRole: 'guard',
        mapX: 15,
        mapY: 13,
        units: [
          mkUnit('grave_knight', 18, 1, 2),
          mkUnit('dread_juggernaut', 18, 2, 2),
          mkUnit('blood_archer', 18, 0, 0),
          mkUnit('battle_cleric', 18, 1, 0),
        ],
      },
      {
        squadName: '东岭预备骑兵',
        aiRole: 'aggressive',
        mapX: 21,
        mapY: 7,
        units: [
          mkUnit('black_lancer', 18, 1, 2),
          mkUnit('ash_executioner', 18, 0, 2),
          mkUnit('blood_archer', 18, 1, 0),
          mkUnit('cult_arcanist', 18, 2, 0),
        ],
      },
      {
        squadName: '东岭重甲纵队',
        aiRole: 'aggressive',
        mapX: 21,
        mapY: 12,
        units: [
          mkUnit('dread_juggernaut', 18, 1, 2),
          mkUnit('grave_knight', 18, 0, 2),
          mkUnit('inquisitor', 18, 0, 0),
          mkUnit('battle_cleric', 18, 2, 0),
        ],
      },
      {
        squadName: '要塞内门近卫',
        aiRole: 'guard',
        mapX: 23,
        mapY: 10,
        units: [
          mkUnit('tower_templar', 19, 1, 2),
          mkUnit('ash_executioner', 19, 0, 2),
          mkUnit('cult_arcanist', 19, 0, 0),
          mkUnit('blood_archer', 19, 2, 0),
          mkUnit('battle_cleric', 19, 1, 0),
        ],
      },
      {
        squadName: '雪岭北坡伏击营',
        aiRole: 'flank',
        mapX: 11,
        mapY: 4,
        units: [
          mkUnit('black_lancer', 18, 1, 2),
          mkUnit('grave_knight', 18, 0, 2),
          mkUnit('blood_archer', 18, 0, 0),
          mkUnit('cult_arcanist', 18, 1, 0),
          mkUnit('battle_cleric', 18, 2, 0),
        ],
      },
      {
        squadName: '雪岭南坡重盾营',
        aiRole: 'aggressive',
        mapX: 11,
        mapY: 15,
        units: [
          mkUnit('dread_juggernaut', 18, 1, 2),
          mkUnit('ash_executioner', 18, 2, 2),
          mkUnit('inquisitor', 18, 0, 0),
          mkUnit('blood_archer', 18, 1, 0),
          mkUnit('battle_cleric', 18, 2, 0),
        ],
      },
      {
        squadName: '中道雪脊突击团',
        aiRole: 'aggressive',
        mapX: 17,
        mapY: 10,
        units: [
          mkUnit('tower_templar', 19, 1, 2),
          mkUnit('black_lancer', 19, 0, 2),
          mkUnit('ash_executioner', 19, 2, 2),
          mkUnit('cult_arcanist', 19, 0, 0),
          mkUnit('battle_cleric', 19, 1, 0),
        ],
      },
    ],
    reinforcements: [
      {
        turn: 3,
        announcement: '日蚀裂谷东侧涌出第一波深渊冲锋队！',
        enemies: [
          {
            squadName: '深渊第一增援北骑',
            aiRole: 'flank',
            mapX: 26,
            mapY: 6,
            units: [
              mkUnit('black_lancer', 18, 1, 2),
              mkUnit('black_lancer', 18, 0, 2),
              mkUnit('blood_archer', 18, 1, 0),
              mkUnit('cult_arcanist', 18, 2, 0),
              mkUnit('battle_cleric', 18, 0, 0),
            ],
          },
          {
            squadName: '深渊第一增援南营',
            aiRole: 'aggressive',
            mapX: 26,
            mapY: 13,
            units: [
              mkUnit('grave_knight', 18, 1, 2),
              mkUnit('ash_executioner', 18, 0, 2),
              mkUnit('blood_archer', 18, 1, 0),
              mkUnit('inquisitor', 18, 2, 0),
            ],
          },
        ],
      },
      {
        turn: 5,
        announcement: '枯骨大领主召来第二波死灵精锐发起猛攻！',
        enemies: [
          {
            squadName: '深渊第二增援重兵',
            aiRole: 'aggressive',
            mapX: 26,
            mapY: 10,
            units: [
              mkUnit('grave_knight', 19, 1, 2),
              mkUnit('ash_executioner', 19, 0, 2),
              mkUnit('dread_juggernaut', 19, 2, 2),
              mkUnit('cult_arcanist', 19, 0, 0),
              mkUnit('battle_cleric', 19, 1, 0),
            ],
          },
          {
            squadName: '深渊第二增援游骑',
            aiRole: 'flank',
            mapX: 26,
            mapY: 6,
            units: [
              mkUnit('black_lancer', 19, 1, 2),
              mkUnit('black_lancer', 19, 0, 2),
              mkUnit('blood_archer', 19, 1, 0),
              mkUnit('inquisitor', 19, 2, 0),
            ],
          },
        ],
      },
    ],
    rewardGold: 560,
  },

  // ==========================================================================
  // CHAPTER 6 FINAL STORY BATTLE (30x20 · Defeat Twin Sovereigns · 12 Squads!)
  // ==========================================================================
  {
    id: 'ch6_story_final_throne',
    title: '终末王座 · 八路三阶大决战',
    subtitle: '铁誓八杰全员齐发！横渡三座王城大桥，击溃猩红督军与巫妖双王迎来圆满凯旋',
    act: 6,
    chapter: 6,
    battleTypes: ['story'],
    nodeTypes: ['boss'],
    width: 30,
    height: 20,
    objective: 'defeat_boss',
    deploymentCap: 8,
    layout: buildCh6StoryLayout(),
    playerSpawns: [
      { x: 2, y: 4 }, { x: 2, y: 7 }, { x: 2, y: 9 }, { x: 2, y: 10 },
      { x: 2, y: 12 }, { x: 2, y: 15 }, { x: 4, y: 8 }, { x: 4, y: 11 },
    ],
    enemies: [
      {
        squadName: '终末王座 · 双王审判团',
        isBoss: true,
        aiRole: 'boss',
        mapX: 27,
        mapY: 9,
        units: [
          mkUnit('crimson_warlord', 12, 1, 2, '猩红铁冠督军巴尔萨泽'),
          mkUnit('lich_archon', 11, 1, 0, '枯骨大领主阿撒托斯'),
          mkUnit('siege_colossus', 11, 0, 2, '王座巨像'),
          mkUnit('abyss_cataphract', 11, 2, 2, '血月魔骑皇'),
          mkUnit('void_sovereign', 11, 0, 0, '深渊灾厄女皇'),
          mkUnit('grand_inquisitor', 11, 2, 0, '终末大审判长'),
        ],
      },
      {
        squadName: '西岸北路御林前锋',
        aiRole: 'aggressive',
        mapX: 11,
        mapY: 4,
        units: [
          mkUnit('abyss_cataphract', 7, 1, 2),
          mkUnit('grave_knight', 18, 0, 2),
          mkUnit('eclipse_deadeye', 7, 0, 0),
          mkUnit('cult_arcanist', 18, 2, 0),
          mkUnit('battle_cleric', 18, 1, 0),
        ],
      },
      {
        squadName: '西岸中桥重甲营',
        aiRole: 'aggressive',
        mapX: 11,
        mapY: 9,
        units: [
          mkUnit('dawn_paladin', 7, 1, 2),
          mkUnit('ash_executioner', 18, 0, 2),
          mkUnit('dread_juggernaut', 18, 2, 2),
          mkUnit('void_sovereign', 7, 0, 0),
          mkUnit('battle_cleric', 18, 2, 0),
        ],
      },
      {
        squadName: '西岸南路突击团',
        aiRole: 'flank',
        mapX: 11,
        mapY: 15,
        units: [
          mkUnit('abyss_cataphract', 7, 1, 2),
          mkUnit('black_lancer', 18, 2, 2),
          mkUnit('eclipse_deadeye', 7, 0, 0),
          mkUnit('blood_archer', 18, 1, 0),
          mkUnit('inquisitor', 18, 2, 0),
        ],
      },
      {
        squadName: '北桥堡垒守卫军',
        aiRole: 'guard',
        mapX: 16,
        mapY: 4,
        units: [
          mkUnit('dawn_paladin', 8, 1, 2),
          mkUnit('grave_knight', 19, 0, 2),
          mkUnit('eclipse_deadeye', 8, 0, 0),
          mkUnit('solar_archmage', 8, 2, 0),
          mkUnit('battle_cleric', 19, 1, 0),
        ],
      },
      {
        squadName: '中桥内堡督战军',
        aiRole: 'guard',
        mapX: 18,
        mapY: 9,
        units: [
          mkUnit('crimson_warlord', 8, 1, 2),
          mkUnit('dread_juggernaut', 19, 0, 2),
          mkUnit('void_sovereign', 8, 0, 0),
          mkUnit('blood_archer', 19, 2, 0),
          mkUnit('inquisitor', 19, 1, 0),
        ],
      },
      {
        squadName: '南桥堡垒死灵军',
        aiRole: 'guard',
        mapX: 16,
        mapY: 15,
        units: [
          mkUnit('lich_archon', 8, 1, 0),
          mkUnit('siege_colossus', 8, 1, 2),
          mkUnit('grave_knight', 19, 0, 2),
          mkUnit('cult_arcanist', 19, 0, 0),
          mkUnit('blood_archer', 19, 2, 0),
        ],
      },
      {
        squadName: '内城北翼苍穹骑团',
        aiRole: 'flank',
        mapX: 21,
        mapY: 4,
        units: [
          mkUnit('abyss_cataphract', 8, 1, 2),
          mkUnit('black_lancer', 19, 0, 2),
          mkUnit('eclipse_deadeye', 8, 0, 0),
          mkUnit('cult_arcanist', 19, 2, 0),
          mkUnit('inquisitor', 19, 1, 0),
        ],
      },
      {
        squadName: '内城南翼修罗剑团',
        aiRole: 'flank',
        mapX: 21,
        mapY: 15,
        units: [
          mkUnit('asura_blademaster', 8, 1, 2),
          mkUnit('ash_executioner', 19, 2, 2),
          mkUnit('ballista_warden', 8, 0, 0),
          mkUnit('cult_arcanist', 19, 1, 0),
          mkUnit('battle_cleric', 19, 2, 0),
        ],
      },
      {
        squadName: '王庭北堡重装卫队',
        aiRole: 'guard',
        mapX: 23,
        mapY: 4,
        units: [
          mkUnit('dawn_paladin', 9, 1, 2),
          mkUnit('siege_colossus', 9, 0, 2),
          mkUnit('cult_arcanist', 20, 0, 0),
          mkUnit('eclipse_deadeye', 9, 2, 0),
          mkUnit('battle_cleric', 20, 1, 0),
        ],
      },
      {
        squadName: '王庭南堡灾厄卫队',
        aiRole: 'guard',
        mapX: 23,
        mapY: 15,
        units: [
          mkUnit('siege_colossus', 9, 1, 2),
          mkUnit('ash_executioner', 20, 2, 2),
          mkUnit('void_sovereign', 9, 0, 0),
          mkUnit('grand_inquisitor', 9, 1, 0),
          mkUnit('blood_archer', 20, 2, 0),
        ],
      },
      {
        squadName: '王座阶前皇家铁卫',
        aiRole: 'guard',
        mapX: 26,
        mapY: 10,
        units: [
          mkUnit('dawn_paladin', 9, 1, 2),
          mkUnit('crimson_warlord', 9, 0, 2),
          mkUnit('grave_knight', 20, 2, 2),
          mkUnit('seraph_archbishop', 9, 0, 0),
          mkUnit('solar_archmage', 9, 2, 0),
        ],
      },
      {
        squadName: '西岸北林猎杀营',
        aiRole: 'flank',
        mapX: 9,
        mapY: 2,
        units: [
          mkUnit('abyss_cataphract', 8, 1, 2),
          mkUnit('asura_blademaster', 8, 0, 2),
          mkUnit('eclipse_deadeye', 8, 0, 0),
          mkUnit('solar_archmage', 8, 1, 0),
          mkUnit('grand_inquisitor', 8, 2, 0),
        ],
      },
      {
        squadName: '西岸南林巨像营',
        aiRole: 'aggressive',
        mapX: 9,
        mapY: 17,
        units: [
          mkUnit('siege_colossus', 8, 1, 2),
          mkUnit('dawn_paladin', 8, 2, 2),
          mkUnit('void_sovereign', 8, 0, 0),
          mkUnit('ballista_warden', 8, 1, 0),
          mkUnit('seraph_archbishop', 8, 2, 0),
        ],
      },
      {
        squadName: '内城中道督战团',
        aiRole: 'aggressive',
        mapX: 22,
        mapY: 9,
        units: [
          mkUnit('crimson_warlord', 9, 1, 2),
          mkUnit('siege_colossus', 9, 0, 2),
          mkUnit('abyss_cataphract', 9, 2, 2),
          mkUnit('void_sovereign', 9, 0, 0),
          mkUnit('seraph_archbishop', 9, 1, 0),
        ],
      },
    ],
    reinforcements: [
      {
        turn: 3,
        announcement: '王城内外双翼响起号角，血月先遣禁卫军杀出！',
        enemies: [
          {
            squadName: '先遣禁卫北翼骑团',
            aiRole: 'flank',
            mapX: 25,
            mapY: 4,
            units: [
              mkUnit('abyss_cataphract', 10, 1, 2),
              mkUnit('imperial_dragoon', 10, 0, 2),
              mkUnit('eclipse_deadeye', 10, 0, 0),
              mkUnit('solar_archmage', 10, 1, 0),
              mkUnit('seraph_archbishop', 10, 2, 0),
            ],
          },
          {
            squadName: '先遣禁卫南翼重营',
            aiRole: 'aggressive',
            mapX: 25,
            mapY: 15,
            units: [
              mkUnit('dawn_paladin', 10, 1, 2),
              mkUnit('siege_colossus', 10, 2, 2),
              mkUnit('void_sovereign', 10, 0, 0),
              mkUnit('grand_inquisitor', 10, 1, 0),
              mkUnit('eclipse_deadeye', 10, 2, 0),
            ],
          },
        ],
      },
      {
        turn: 5,
        announcement: '王座侧殿冲出两支血月皇家禁卫援军！',
        enemies: [
          {
            squadName: '皇家禁卫北翼援军',
            aiRole: 'flank',
            mapX: 28,
            mapY: 4,
            units: [
              mkUnit('abyss_cataphract', 11, 1, 2),
              mkUnit('imperial_dragoon', 11, 0, 2),
              mkUnit('eclipse_deadeye', 11, 1, 0),
              mkUnit('solar_archmage', 11, 2, 0),
              mkUnit('seraph_archbishop', 11, 0, 0),
            ],
          },
          {
            squadName: '皇家禁卫南翼援军',
            aiRole: 'aggressive',
            mapX: 28,
            mapY: 15,
            units: [
              mkUnit('siege_colossus', 11, 1, 2),
              mkUnit('asura_blademaster', 11, 2, 2),
              mkUnit('void_sovereign', 11, 0, 0),
              mkUnit('grand_inquisitor', 11, 1, 0),
              mkUnit('eclipse_deadeye', 11, 2, 0),
            ],
          },
        ],
      },
    ],
    rewardGold: 720,
  },

  // ==========================================================================
  // CURATED RANDOM-POOL TEMPLATES (Skirmish 16x12 & Elite 20x14)
  // ==========================================================================
  {
    id: 'tpl_ch1_skirmish_village',
    title: '灰烬村落 · 解围哨战',
    subtitle: '驱逐盘踞在边境村落与林道间的叛军斥候，顺势光复村庄获得补给',
    act: 1,
    chapter: 1,
    battleTypes: ['skirmish'],
    nodeTypes: ['skirmish'],
    width: 16,
    height: 12,
    objective: 'rout',
    layout: buildSkirmishVillageLayout(),
    playerSpawns: [
      { x: 2, y: 5 }, { x: 2, y: 6 }, { x: 3, y: 4 }, { x: 3, y: 7 },
    ],
    enemies: [
      {
        squadName: '林道斥候队',
        aiRole: 'aggressive',
        mapX: 9,
        mapY: 5,
        units: [
          mkUnit('raider_bandit', 1, 1, 2),
          mkUnit('poacher_crossbow', 1, 1, 0),
        ],
      },
      {
        squadName: '堡垒哨备营',
        aiRole: 'guard',
        mapX: 11,
        mapY: 5,
        units: [
          mkUnit('bone_pikeman', 2, 1, 2),
          mkUnit('raider_bandit', 2, 0, 2),
          mkUnit('heretic_preacher', 2, 1, 0),
        ],
      },
      {
        squadName: '南村游骑斥候',
        aiRole: 'flank',
        mapX: 12,
        mapY: 9,
        units: [
          mkUnit('dread_outrider', 2, 1, 2),
          mkUnit('poacher_crossbow', 2, 0, 0),
        ],
      },
    ],
    rewardGold: 110,
  },
  {
    id: 'tpl_ch1_elite_twin_bridges',
    title: '黑松双桥 · 精锐截击战',
    subtitle: '强攻双桥堡垒防线，击溃叛军精锐守备连',
    act: 1,
    chapter: 1,
    battleTypes: ['elite'],
    nodeTypes: ['elite'],
    width: 20,
    height: 14,
    objective: 'rout',
    layout: buildEliteBridgeFortLayout(),
    playerSpawns: [
      { x: 2, y: 4 }, { x: 2, y: 6 }, { x: 2, y: 8 }, { x: 2, y: 9 }, { x: 4, y: 5 },
    ],
    enemies: [
      {
        squadName: '北桥精锐盾营',
        aiRole: 'guard',
        mapX: 12,
        mapY: 4,
        units: [
          mkUnit('bone_pikeman', 4, 1, 2),
          mkUnit('raider_bandit', 4, 0, 2),
          mkUnit('poacher_crossbow', 4, 1, 0),
        ],
      },
      {
        squadName: '南桥炼金卫队',
        aiRole: 'guard',
        mapX: 12,
        mapY: 9,
        units: [
          mkUnit('bone_pikeman', 4, 1, 2),
          mkUnit('plague_alchemist', 4, 0, 0),
          mkUnit('heretic_preacher', 4, 2, 0),
        ],
      },
      {
        squadName: '河岸黑鸦游骑',
        aiRole: 'flank',
        mapX: 15,
        mapY: 3,
        units: [
          mkUnit('dread_outrider', 4, 1, 2),
          mkUnit('dread_outrider', 4, 0, 2),
          mkUnit('poacher_crossbow', 4, 1, 0),
        ],
      },
      {
        squadName: '东堡精锐督战营',
        aiRole: 'guard',
        mapX: 16,
        mapY: 6,
        units: [
          mkUnit('bone_pikeman', 5, 1, 2),
          mkUnit('raider_bandit', 5, 0, 2),
          mkUnit('plague_alchemist', 5, 0, 0),
          mkUnit('poacher_crossbow', 5, 2, 0),
        ],
      },
      {
        squadName: '南岸伏击连',
        aiRole: 'aggressive',
        mapX: 15,
        mapY: 11,
        units: [
          mkUnit('raider_bandit', 4, 1, 2),
          mkUnit('dread_outrider', 4, 2, 2),
          mkUnit('heretic_preacher', 4, 0, 0),
        ],
      },
    ],
    rewardGold: 185,
  },
  {
    id: 'tpl_ch2_elite_marsh_bridges',
    title: '枯骨双桥 · 瘟疫精锐营',
    subtitle: '突破死灵与瘟疫炼金师联手把守的双桥防线',
    act: 2,
    chapter: 2,
    battleTypes: ['elite'],
    nodeTypes: ['elite'],
    width: 20,
    height: 14,
    objective: 'rout',
    layout: buildEliteBridgeFortLayout(),
    playerSpawns: [
      { x: 2, y: 4 }, { x: 2, y: 6 }, { x: 2, y: 8 }, { x: 2, y: 9 }, { x: 4, y: 5 },
    ],
    enemies: [
      {
        squadName: '北桥白骨盾营',
        aiRole: 'guard',
        mapX: 12,
        mapY: 4,
        units: [
          mkUnit('bone_pikeman', 11, 1, 2),
          mkUnit('bone_pikeman', 11, 0, 2),
          mkUnit('plague_alchemist', 11, 0, 0),
          mkUnit('poacher_crossbow', 11, 2, 0),
        ],
      },
      {
        squadName: '南桥异端法阵营',
        aiRole: 'guard',
        mapX: 12,
        mapY: 9,
        units: [
          mkUnit('bone_pikeman', 11, 1, 2),
          mkUnit('raider_bandit', 11, 2, 2),
          mkUnit('heretic_preacher', 11, 0, 0),
          mkUnit('plague_alchemist', 11, 2, 0),
        ],
      },
      {
        squadName: '东岸鸦骑突击队',
        aiRole: 'flank',
        mapX: 15,
        mapY: 3,
        units: [
          mkUnit('dread_outrider', 11, 1, 2),
          mkUnit('dread_outrider', 11, 0, 2),
          mkUnit('poacher_crossbow', 11, 1, 0),
        ],
      },
      {
        squadName: '东堡死灵督战队',
        aiRole: 'guard',
        mapX: 16,
        mapY: 6,
        units: [
          mkUnit('bone_pikeman', 12, 1, 2),
          mkUnit('raider_bandit', 12, 0, 2),
          mkUnit('heretic_preacher', 12, 0, 0),
          mkUnit('plague_alchemist', 12, 2, 0),
        ],
      },
      {
        squadName: '南村劫掠营',
        aiRole: 'aggressive',
        mapX: 15,
        mapY: 11,
        units: [
          mkUnit('raider_bandit', 11, 1, 2),
          mkUnit('dread_outrider', 11, 2, 2),
          mkUnit('poacher_crossbow', 11, 0, 0),
          mkUnit('plague_alchemist', 11, 2, 0),
        ],
      },
    ],
    rewardGold: 240,
  },
  {
    id: 'tpl_ch3_elite_citadel_outpost',
    title: '古堡外桥 · 血月督战营',
    subtitle: '攻破铁誓古堡外围双桥要塞，剪除叛军外围羽翼',
    act: 3,
    chapter: 3,
    battleTypes: ['elite'],
    nodeTypes: ['elite'],
    width: 20,
    height: 14,
    objective: 'rout',
    layout: buildEliteBridgeFortLayout(),
    playerSpawns: [
      { x: 2, y: 4 }, { x: 2, y: 6 }, { x: 2, y: 8 }, { x: 2, y: 9 }, { x: 4, y: 5 }, { x: 4, y: 8 },
    ],
    enemies: [
      {
        squadName: '北桥铁盾营',
        aiRole: 'guard',
        mapX: 12,
        mapY: 4,
        units: [
          mkUnit('bone_pikeman', 17, 1, 2),
          mkUnit('raider_bandit', 17, 0, 2),
          mkUnit('poacher_crossbow', 17, 0, 0),
          mkUnit('heretic_preacher', 17, 2, 0),
        ],
      },
      {
        squadName: '南桥处刑先锋',
        aiRole: 'guard',
        mapX: 12,
        mapY: 9,
        units: [
          mkUnit('bone_pikeman', 17, 1, 2),
          mkUnit('dread_outrider', 17, 2, 2),
          mkUnit('plague_alchemist', 17, 0, 0),
          mkUnit('poacher_crossbow', 17, 2, 0),
        ],
      },
      {
        squadName: '北岸游骑精锐',
        aiRole: 'flank',
        mapX: 15,
        mapY: 3,
        units: [
          mkUnit('dread_outrider', 17, 1, 2),
          mkUnit('dread_outrider', 17, 0, 2),
          mkUnit('raider_bandit', 17, 2, 2),
          mkUnit('poacher_crossbow', 17, 1, 0),
        ],
      },
      {
        squadName: '东堡总哨队',
        aiRole: 'guard',
        mapX: 16,
        mapY: 6,
        units: [
          mkUnit('grave_knight', 2, 1, 2),
          mkUnit('bone_pikeman', 18, 0, 2),
          mkUnit('heretic_preacher', 18, 0, 0),
          mkUnit('plague_alchemist', 18, 2, 0),
        ],
      },
      {
        squadName: '南村重斧连',
        aiRole: 'aggressive',
        mapX: 15,
        mapY: 11,
        units: [
          mkUnit('raider_bandit', 17, 1, 2),
          mkUnit('bone_pikeman', 17, 0, 2),
          mkUnit('poacher_crossbow', 17, 0, 0),
          mkUnit('heretic_preacher', 17, 2, 0),
        ],
      },
    ],
    rewardGold: 290,
  },
  {
    id: 'tpl_ch4_elite_cathedral_bridge',
    title: '圣城护城桥 · 二阶骑士团',
    subtitle: '正面迎击血月圣城外围的二阶黑骑士与猩红狙杀手联军',
    act: 4,
    chapter: 4,
    battleTypes: ['elite'],
    nodeTypes: ['elite'],
    width: 20,
    height: 14,
    objective: 'rout',
    layout: buildEliteBridgeFortLayout(),
    playerSpawns: [
      { x: 2, y: 4 }, { x: 2, y: 6 }, { x: 2, y: 8 }, { x: 2, y: 9 }, { x: 4, y: 5 }, { x: 4, y: 8 },
    ],
    enemies: [
      {
        squadName: '北桥黑骑团',
        aiRole: 'guard',
        mapX: 12,
        mapY: 4,
        units: [
          mkUnit('grave_knight', 6, 1, 2),
          mkUnit('black_lancer', 6, 0, 2),
          mkUnit('blood_archer', 6, 0, 0),
          mkUnit('battle_cleric', 6, 2, 0),
        ],
      },
      {
        squadName: '南桥处刑团',
        aiRole: 'guard',
        mapX: 12,
        mapY: 9,
        units: [
          mkUnit('ash_executioner', 6, 1, 2),
          mkUnit('tower_templar', 6, 2, 2),
          mkUnit('cult_arcanist', 6, 0, 0),
          mkUnit('inquisitor', 6, 2, 0),
        ],
      },
      {
        squadName: '北岸狙杀营',
        aiRole: 'flank',
        mapX: 15,
        mapY: 3,
        units: [
          mkUnit('black_lancer', 6, 1, 2),
          mkUnit('ash_executioner', 6, 0, 2),
          mkUnit('blood_archer', 6, 0, 0),
          mkUnit('blood_archer', 6, 2, 0),
        ],
      },
      {
        squadName: '东堡圣城守将团',
        aiRole: 'guard',
        mapX: 16,
        mapY: 6,
        units: [
          mkUnit('dread_juggernaut', 7, 1, 2),
          mkUnit('grave_knight', 7, 0, 2),
          mkUnit('cult_arcanist', 7, 0, 0),
          mkUnit('battle_cleric', 7, 2, 0),
          mkUnit('blood_archer', 7, 1, 0),
        ],
      },
      {
        squadName: '南岸秘术队',
        aiRole: 'aggressive',
        mapX: 15,
        mapY: 11,
        units: [
          mkUnit('tower_templar', 6, 1, 2),
          mkUnit('ash_executioner', 6, 0, 2),
          mkUnit('cult_arcanist', 6, 0, 0),
          mkUnit('inquisitor', 6, 2, 0),
        ],
      },
    ],
    rewardGold: 350,
  },
  {
    id: 'tpl_ch5_elite_abyss_bridge',
    title: '深渊双桥 · 永夜精锐战',
    subtitle: '击溃高阶二阶深渊精锐营，扫清进军雪岭要塞的障碍',
    act: 5,
    chapter: 5,
    battleTypes: ['elite'],
    nodeTypes: ['elite'],
    width: 20,
    height: 14,
    objective: 'rout',
    layout: buildEliteBridgeFortLayout(),
    playerSpawns: [
      { x: 2, y: 4 }, { x: 2, y: 6 }, { x: 2, y: 8 }, { x: 2, y: 9 }, { x: 4, y: 5 }, { x: 4, y: 8 }, { x: 3, y: 7 },
    ],
    enemies: [
      {
        squadName: '北桥重甲营',
        aiRole: 'guard',
        mapX: 12,
        mapY: 4,
        units: [
          mkUnit('tower_templar', 15, 1, 2),
          mkUnit('dread_juggernaut', 15, 0, 2),
          mkUnit('blood_archer', 15, 0, 0),
          mkUnit('battle_cleric', 15, 2, 0),
          mkUnit('cult_arcanist', 15, 1, 0),
        ],
      },
      {
        squadName: '南桥黑骑营',
        aiRole: 'guard',
        mapX: 12,
        mapY: 9,
        units: [
          mkUnit('grave_knight', 15, 1, 2),
          mkUnit('black_lancer', 15, 2, 2),
          mkUnit('inquisitor', 15, 0, 0),
          mkUnit('blood_archer', 15, 2, 0),
          mkUnit('cult_arcanist', 15, 1, 0),
        ],
      },
      {
        squadName: '北岸游骑队',
        aiRole: 'flank',
        mapX: 15,
        mapY: 3,
        units: [
          mkUnit('black_lancer', 15, 1, 2),
          mkUnit('ash_executioner', 15, 0, 2),
          mkUnit('blood_archer', 15, 0, 0),
          mkUnit('inquisitor', 15, 2, 0),
        ],
      },
      {
        squadName: '东堡深渊卫戍团',
        aiRole: 'guard',
        mapX: 16,
        mapY: 6,
        units: [
          mkUnit('grave_knight', 16, 1, 2),
          mkUnit('ash_executioner', 16, 0, 2),
          mkUnit('dread_juggernaut', 16, 2, 2),
          mkUnit('cult_arcanist', 16, 0, 0),
          mkUnit('battle_cleric', 16, 2, 0),
        ],
      },
      {
        squadName: '南岸强袭团',
        aiRole: 'aggressive',
        mapX: 15,
        mapY: 11,
        units: [
          mkUnit('ash_executioner', 15, 1, 2),
          mkUnit('grave_knight', 15, 0, 2),
          mkUnit('blood_archer', 15, 0, 0),
          mkUnit('cult_arcanist', 15, 2, 0),
        ],
      },
      {
        squadName: '东岸预备骑兵',
        aiRole: 'flank',
        mapX: 18,
        mapY: 8,
        units: [
          mkUnit('black_lancer', 15, 1, 2),
          mkUnit('dread_juggernaut', 15, 0, 2),
          mkUnit('blood_archer', 15, 1, 0),
          mkUnit('battle_cleric', 15, 2, 0),
        ],
      },
    ],
    rewardGold: 420,
  },
];
