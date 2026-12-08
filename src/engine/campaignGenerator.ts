// ============================================================================
// Pure TypeScript Roguelike Campaign & Procedural Encounter Generator
// Smooth Act 1-3 Difficulty Curve + Casual/Standard/Hardcore presets
// Supports precise act + layer Custom Stage Registry + 100% Procedural Fallback
// ============================================================================

import type {
  CampaignActMap,
  CampaignNode,
  CampaignNodeType,
  ClassDef,
  CustomStageDef,
  DifficultyLevel,
  GridCol,
  GridRow,
  MapTile,
  ShopOffer,
  Squad,
  TacticalMapState,
  TerrainType,
  UnitInstance,
  VictoryReward,
} from './types';
import {
  classRegistry,
  findMatchingCustomStage,
  relicRegistry,
} from './registries';
import { createUnitInstance } from './rosterManager';
import { SeededRNG } from './rng';

export interface DifficultyConfig {
  id: DifficultyLevel;
  name: string;
  englishName: string;
  description: string;
  enemyStatMult: number;
  postBattleHealPct: number;
  goldMult: number;
  leadershipBonus: number;
  levelOffset: number;
}

export const DIFFICULTY_CONFIGS: Record<DifficultyLevel, DifficultyConfig> = {
  casual: {
    id: 'casual',
    name: '休闲远征',
    englishName: 'Casual',
    description: '敌军属性 -22%，战后全军额外回复 45% 生命，金币 +25%，初始统御 +10。适合体验剧情与编队配装。',
    enemyStatMult: 0.78,
    postBattleHealPct: 45,
    goldMult: 1.25,
    leadershipBonus: 10,
    levelOffset: 0,
  },
  standard: {
    id: 'standard',
    name: '标准战棋',
    englishName: 'Standard',
    description: '平滑递进的三幕难度曲线，战后自动休整回复 30% 生命，注重 3×3 站位与前排援护策略。',
    enemyStatMult: 0.94,
    postBattleHealPct: 30,
    goldMult: 1.0,
    leadershipBonus: 0,
    levelOffset: 0,
  },
  hardcore: {
    id: 'hardcore',
    name: '硬核铁誓',
    englishName: 'Hardcore',
    description: '敌军属性 +16%、阶数与等级更高，战后仅自动回复 10% 生命。专为硬核战棋玩家准备。',
    enemyStatMult: 1.16,
    postBattleHealPct: 10,
    goldMult: 1.0,
    leadershipBonus: 0,
    levelOffset: 1,
  },
};

const ACT_NAMES: Record<number, string> = {
  1: '第一幕 · 灰烬边境',
  2: '第二幕 · 枯骨荒原',
  3: '第三幕 · 血月圣城',
};

const NODE_TITLES: Record<CampaignNodeType, string[]> = {
  skirmish: ['前哨伏击战', '残垣遭遇战', '古道截击', '焦土防线', '黑松林冲突'],
  elite: ['铁骑精锐营', '诅咒骑士团', '猩红督战队', '堡垒守卫军'],
  camp: ['荒野篝火营地', '废弃哨塔休整', '圣骑士补给站'],
  merchant: ['行商黑市马车', '佣兵酒馆商会', '铁匠行会营帐'],
  shrine: ['古老铁誓祭坛', '无名英灵圣龛', '日蚀祷告碑'],
  boss: ['灰烬督军要塞', '白骨大领主陵寝', '猩红审判庭圣殿'],
};

export function generateCampaignAct(act: number, baseSeed: number): CampaignActMap {
  const rng = new SeededRNG(baseSeed + act * 7919);
  const nodes: CampaignNode[] = [];
  const LAYERS = 6; // Layers 0..5, then Layer 6 is Act Boss

  const layerNodeIds: string[][] = [];

  for (let layer = 0; layer < LAYERS; layer++) {
    const count = layer === 0 ? 3 : layer === LAYERS - 1 ? 2 : rng.int(2, 3);
    const lanes = count === 2 ? [0.6, 2.4] : [0, 1.5, 3];

    const ids: string[] = [];
    for (let i = 0; i < count; i++) {
      let type: CampaignNodeType;
      if (layer === 0) {
        // Layer 0: always gentle opening skirmishes
        type = 'skirmish';
      } else if (layer === 1) {
        // Layer 1: NO elite spikes! Smoothly mix skirmish with Camp/Merchant/Shrine recovery & growth
        if (i === 0) type = 'skirmish';
        else if (i === 1) type = rng.chance(55) ? 'camp' : 'merchant';
        else type = rng.chance(50) ? 'shrine' : 'skirmish';
      } else if (layer === 2) {
        // Layer 2: skirmish + utility, no early Act 1 elite wall
        const roll = rng.next();
        if (roll < 0.5) type = 'skirmish';
        else if (roll < 0.72) type = 'merchant';
        else if (roll < 0.88) type = 'shrine';
        else type = 'camp';
      } else if (layer === 3) {
        // Layer 3: Mid-act tactical choice (1 Elite branch + safe branches)
        type = i === 1 ? 'elite' : rng.chance(50) ? 'camp' : 'shrine';
      } else if (layer === LAYERS - 1) {
        // Layer 5: Pre-boss preparation (Camp or Merchant)
        type = i === 0 ? 'camp' : 'merchant';
      } else {
        // Layer 4: Escalation before pre-boss camp
        const roll = rng.next();
        if (roll < 0.45) type = 'skirmish';
        else if (roll < 0.7) type = 'elite';
        else if (roll < 0.85) type = 'shrine';
        else type = 'merchant';
      }

      const id = `act${act}_l${layer}_n${i}`;
      ids.push(id);
      nodes.push({
        id,
        act,
        layer,
        lane: lanes[i],
        type,
        title: rng.pick(NODE_TITLES[type]),
        connections: [],
        cleared: false,
        seed: rng.int(10000, 999999),
      });
    }
    layerNodeIds.push(ids);
  }

  // Boss node at layer 6
  const bossId = `act${act}_boss`;
  const bossNode: CampaignNode = {
    id: bossId,
    act,
    layer: LAYERS,
    lane: 1.5,
    type: 'boss',
    title: NODE_TITLES.boss[Math.min(act - 1, NODE_TITLES.boss.length - 1)],
    connections: [],
    cleared: false,
    seed: rng.int(10000, 999999),
  };
  nodes.push(bossNode);
  layerNodeIds.push([bossId]);

  // Connect adjacent layers cleanly
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  for (let l = 0; l < LAYERS; l++) {
    const currIds = layerNodeIds[l];
    const nextIds = layerNodeIds[l + 1];
    const incomingCount = new Map(nextIds.map((id) => [id, 0]));

    for (let i = 0; i < currIds.length; i++) {
      const curr = nodeById.get(currIds[i])!;
      const primaryIdx = Math.min(
        nextIds.length - 1,
        Math.round((i / Math.max(1, currIds.length - 1)) * (nextIds.length - 1))
      );
      const targets = new Set<string>([nextIds[primaryIdx]]);

      if (nextIds.length > 1 && rng.chance(60)) {
        const neighbor = primaryIdx + (rng.chance(50) ? 1 : -1);
        if (neighbor >= 0 && neighbor < nextIds.length) {
          targets.add(nextIds[neighbor]);
        }
      }

      curr.connections = Array.from(targets);
      for (const tid of curr.connections) {
        incomingCount.set(tid, (incomingCount.get(tid) ?? 0) + 1);
      }
    }

    for (let j = 0; j < nextIds.length; j++) {
      const nid = nextIds[j];
      if ((incomingCount.get(nid) ?? 0) === 0) {
        const nearestPrevIdx = Math.min(
          currIds.length - 1,
          Math.round((j / Math.max(1, nextIds.length - 1)) * (currIds.length - 1))
        );
        const prev = nodeById.get(currIds[nearestPrevIdx])!;
        if (!prev.connections.includes(nid)) {
          prev.connections.push(nid);
        }
      }
    }
  }

  return {
    act,
    actName: ACT_NAMES[act] ?? `第 ${act} 幕 · 暗影征途`,
    nodes,
    currentNodeId: null,
  };
}

const CHAR_TO_TERRAIN: Record<string, TerrainType> = {
  '.': 'plains',
  F: 'forest',
  H: 'hill',
  R: 'road',
  U: 'ruins',
  C: 'fort',
  W: 'water',
  M: 'mountain',
  B: 'bridge',
};

function applyDifficultyScalingToEnemyUnit(
  unit: UnitInstance,
  difficulty: DifficultyLevel,
  act: number
): UnitInstance {
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  // Slight extra gentleness in Act 1 Standard so normal progression feels rewarding
  const actFactor = act === 1 && difficulty === 'standard' ? 0.92 : 1.0;
  const mult = cfg.enemyStatMult * actFactor;

  if (Math.abs(mult - 1) < 0.01) return unit;

  const cls = classRegistry.get(unit.classId);
  if (!cls) return unit;

  const hpDelta = Math.round(unit.maxHp * (mult - 1));
  const atkDelta = Math.round(cls.baseStats.atk * (mult - 1));
  const magDelta = Math.round(cls.baseStats.mag * (mult - 1));
  const defDelta = Math.round(cls.baseStats.def * (mult - 1) * 0.65);

  const nextMaxHp = Math.max(25, unit.maxHp + hpDelta);
  return {
    ...unit,
    maxHp: nextMaxHp,
    currentHp: nextMaxHp,
    bonusStats: {
      ...unit.bonusStats,
      maxHp: (unit.bonusStats?.maxHp ?? 0) + hpDelta,
      atk: (unit.bonusStats?.atk ?? 0) + atkDelta,
      mag: (unit.bonusStats?.mag ?? 0) + magDelta,
      def: (unit.bonusStats?.def ?? 0) + defDelta,
    },
  };
}

function buildEncounterFromCustomStage(
  stage: CustomStageDef,
  act: number,
  nodeType: CampaignNodeType,
  playerSquads: Squad[],
  difficulty: DifficultyLevel
): { map: TacticalMapState; deployedSquadPositions: Record<string, { x: number; y: number }> } {
  const tiles: MapTile[][] = [];
  for (let y = 0; y < stage.height; y++) {
    const row: MapTile[] = [];
    const line = stage.layout[y] ?? '.'.repeat(stage.width);
    for (let x = 0; x < stage.width; x++) {
      const ch = line[x] ?? '.';
      row.push({
        x,
        y,
        terrain: CHAR_TO_TERRAIN[ch] ?? 'plains',
      });
    }
    tiles.push(row);
  }

  const enemyUnits: Record<string, UnitInstance> = {};
  const enemySquads: Squad[] = [];
  let bossSquadId: string | undefined;

  stage.enemies.forEach((spec, idx) => {
    const unitIds: string[] = [];
    spec.units.forEach((uSpec, uIdx) => {
      const raw = createUnitInstance(uSpec.classId, uSpec.level, {
        id: `enemy_${stage.id}_${idx}_${uIdx}`,
        name: uSpec.name,
        row: uSpec.row,
        col: uSpec.col,
        seedIndex: idx * 7 + uIdx + 3,
      });
      const scaled = applyDifficultyScalingToEnemyUnit(raw, difficulty, act);
      enemyUnits[scaled.id] = scaled;
      unitIds.push(scaled.id);
    });

    const sqId = `esquad_${stage.id}_${idx}`;
    if (spec.isBoss) bossSquadId = sqId;

    enemySquads.push({
      id: sqId,
      name: spec.squadName,
      faction: 'enemy',
      leaderUnitId: unitIds[0],
      unitIds,
      maxLeadership: 99,
      mapX: Math.min(stage.width - 1, Math.max(0, spec.mapX)),
      mapY: Math.min(stage.height - 1, Math.max(0, spec.mapY)),
      hasMoved: false,
      hasActed: false,
      morale: 100,
      bannerColor: spec.isBoss ? '#991b1b' : '#7f1d1d',
    });
  });

  const deployedSquadPositions: Record<string, { x: number; y: number }> = {};
  playerSquads.forEach((sq, idx) => {
    const sp = stage.playerSpawns[idx] ?? { x: 1, y: Math.min(stage.height - 2, 2 + idx * 2) };
    deployedSquadPositions[sq.id] = {
      x: Math.min(stage.width - 1, Math.max(0, sp.x)),
      y: Math.min(stage.height - 1, Math.max(0, sp.y)),
    };
  });

  return {
    map: {
      id: stage.id,
      title: stage.title,
      subtitle: stage.subtitle,
      act,
      nodeType,
      width: stage.width,
      height: stage.height,
      tiles,
      turn: 1,
      phase: 'player',
      objective: stage.objective,
      bossSquadId,
      enemySquads,
      enemyUnits,
      playerSquadsDeployed: playerSquads.map((s) => s.id),
      battleLog: [
        `战局开始：${stage.title}（自定义剧本关卡 · ${DIFFICULTY_CONFIGS[difficulty].name}）`,
      ],
      isCustomStage: true,
    },
    deployedSquadPositions,
  };
}

/**
 * Procedural Encounter Generator with Smooth Act 1-3 Progression
 * Automatically checks Custom Stage Registry (including act + layer matching) first.
 */
export function generateTacticalEncounter(
  node: CampaignNode,
  playerSquads: Squad[],
  difficulty: DifficultyLevel = 'standard'
): { map: TacticalMapState; deployedSquadPositions: Record<string, { x: number; y: number }> } {
  // 1. Optional Custom Stage Registry check (supports act + layer precision!)
  const customStage = findMatchingCustomStage(
    node.act,
    node.type,
    node.layer,
    node.customStageId
  );
  if (customStage) {
    return buildEncounterFromCustomStage(
      customStage,
      node.act,
      node.type,
      playerSquads,
      difficulty
    );
  }

  // 2. Smooth Procedural Generation
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  const rng = new SeededRNG(node.seed);
  const width = node.type === 'boss' ? 12 : 10;
  const height = node.type === 'boss' ? 9 : 8;

  const tiles: MapTile[][] = [];
  for (let y = 0; y < height; y++) {
    const row: MapTile[] = [];
    for (let x = 0; x < width; x++) {
      row.push({ x, y, terrain: 'plains' });
    }
    tiles.push(row);
  }

  // Carve east-west road
  let roadY = rng.int(2, height - 3);
  for (let x = 0; x < width; x++) {
    tiles[roadY][x].terrain = 'road';
    if (x > 1 && x < width - 2 && rng.chance(32)) {
      roadY = Math.max(1, Math.min(height - 2, roadY + rng.pick([-1, 1])));
      tiles[roadY][x].terrain = 'road';
    }
  }

  // Optional vertical river with 2 bridges
  if (rng.chance(40)) {
    const riverX = rng.int(4, width - 4);
    const bridge1 = roadY;
    const bridge2 = roadY > height / 2 ? 1 : height - 2;
    for (let y = 0; y < height; y++) {
      tiles[y][riverX].terrain = y === bridge1 || y === bridge2 ? 'bridge' : 'water';
    }
  }

  // Scatter tactical terrain
  for (let y = 0; y < height; y++) {
    for (let x = 2; x < width - 2; x++) {
      if (tiles[y][x].terrain !== 'plains') continue;
      const roll = rng.next();
      if (roll < 0.2) tiles[y][x].terrain = 'forest';
      else if (roll < 0.3) tiles[y][x].terrain = 'hill';
      else if (roll < 0.36) tiles[y][x].terrain = 'ruins';
      else if (roll < 0.41 && y !== 0 && y !== height - 1) tiles[y][x].terrain = 'mountain';
    }
  }

  const fortX = rng.int(Math.floor(width / 2), width - 3);
  const fortY = rng.int(1, height - 2);
  tiles[fortY][fortX].terrain = 'fort';

  // Smooth Tier Ceiling:
  // Act 1 skirmish & normal elite stay Tier 1 (except Hardcore elite or Boss)
  const maxTier =
    node.act >= 3
      ? 2
      : node.act === 2
      ? node.type === 'boss' || node.type === 'elite' || node.layer >= 3
        ? 2
        : 1
      : node.type === 'boss' || (node.type === 'elite' && difficulty === 'hardcore')
      ? 2
      : 1;

  // Prefer enemy-exclusive classes (75%) + occasional shared classes (25%, using dedicated enemy PNGs!)
  const allClasses = classRegistry.getAll();
  const buildPool = (roles: ClassDef['role'][]) => {
    const matching = allClasses.filter(
      (c) => roles.includes(c.role) && c.tier <= maxTier && !c.tags.includes('boss')
    );
    const exclusive = matching.filter((c) => c.enemyOnly);
    const shared = matching.filter((c) => !c.enemyOnly);
    return { exclusive, shared, all: matching };
  };

  const frontPools = buildPool(['vanguard', 'striker', 'cavalry']);
  const backPools = buildPool(['ranged', 'arcane', 'support']);
  const bossPool = allClasses.filter((c) => c.tags.includes('boss'));

  const pickFromPool = (pools: ReturnType<typeof buildPool>): ClassDef => {
    if (pools.exclusive.length > 0 && (pools.shared.length === 0 || rng.chance(76))) {
      return rng.pick(pools.exclusive);
    }
    if (pools.shared.length > 0) return rng.pick(pools.shared);
    return rng.pick(pools.all.length > 0 ? pools.all : allClasses);
  };

  // Smooth Squad Count Scaling
  const squadCount =
    node.type === 'boss'
      ? node.act === 1
        ? 3
        : 4
      : node.type === 'elite'
      ? node.act === 1 && difficulty !== 'hardcore'
        ? 2
        : 3
      : node.act === 1
      ? 2
      : node.act === 2
      ? node.layer >= 3
        ? 3
        : 2
      : 3;

  // Smooth Enemy Level Scaling
  const baseLevel =
    node.act === 1
      ? node.type === 'boss'
        ? 2
        : node.type === 'elite'
        ? 2
        : node.layer >= 3
        ? 2
        : 1
      : node.act === 2
      ? 2 + Math.floor(node.layer / 3) + (node.type === 'boss' ? 2 : node.type === 'elite' ? 1 : 0)
      : 4 + Math.floor(node.layer / 2) + (node.type === 'boss' ? 2 : node.type === 'elite' ? 1 : 0);

  const enemyLevel = Math.max(1, baseLevel + cfg.levelOffset);

  const enemySquads: Squad[] = [];
  const enemyUnits: Record<string, UnitInstance> = {};
  const occupiedEnemyPos = new Set<string>();
  let bossSquadId: string | undefined;

  const squadTitles = [
    '灰烬劫掠团',
    '白骨盾卫营',
    '黑鸦斥候队',
    '血月异端教团',
    '荒原盗猎营',
    '铁冠雇佣连',
  ];

  for (let s = 0; s < squadCount; s++) {
    const isBossSquad = node.type === 'boss' && s === 0;

    // Smooth Unit Count per Squad:
    // Act 1 Layer 0: 2 units per squad (total 4 enemies vs player's 7 units!)
    // Act 1 Layer 1-2: 2-3 units per squad (total 5-6 enemies)
    // Act 1 Layer 3+: 3 units per squad
    let unitCount: number;
    if (isBossSquad) {
      unitCount = Math.min(6, 3 + node.act);
    } else if (node.type === 'elite') {
      unitCount = Math.min(5, (node.act === 1 ? 3 : 3 + Math.floor(node.act / 2)) + (difficulty === 'hardcore' ? 1 : 0));
    } else if (node.act === 1) {
      unitCount = node.layer === 0 ? 2 : node.layer <= 2 ? (s === 0 ? 3 : 2) : 3;
    } else if (node.act === 2) {
      unitCount = node.layer <= 2 ? 3 : 4;
    } else {
      unitCount = Math.min(5, 4 + (s === 0 ? 1 : 0));
    }

    const sqUnits: UnitInstance[] = [];
    const usedCells = new Set<string>();

    const placeSlot = (
      preferredCols: GridCol[],
      pools: ReturnType<typeof buildPool>,
      forcedClass?: ClassDef
    ) => {
      const cls = forcedClass ?? pickFromPool(pools);
      for (const col of preferredCols) {
        const rows = rng.shuffle([0, 1, 2] as GridRow[]);
        for (const row of rows) {
          const key = `${row}_${col}`;
          if (!usedCells.has(key)) {
            usedCells.add(key);
            const raw = createUnitInstance(cls.id, enemyLevel + (forcedClass ? 1 : 0), {
              id: `eunit_${node.id}_${s}_${sqUnits.length}`,
              name: forcedClass ? cls.name : undefined,
              row,
              col,
              seedIndex: rng.int(0, 99),
            });
            const scaled = applyDifficultyScalingToEnemyUnit(raw, difficulty, node.act);
            sqUnits.push(scaled);
            enemyUnits[scaled.id] = scaled;
            return;
          }
        }
      }
    };

    if (isBossSquad && bossPool.length > 0) {
      const bossCls =
        node.act === 2 && bossPool.some((b) => b.id === 'lich_archon')
          ? bossPool.find((b) => b.id === 'lich_archon')!
          : rng.pick(bossPool);
      placeSlot([2, 1], frontPools, bossCls);
    }

    const frontCount = Math.max(1, Math.ceil((unitCount - sqUnits.length) * 0.55));
    for (let i = 0; i < frontCount && sqUnits.length < unitCount; i++) {
      placeSlot([2, 1], frontPools);
    }
    while (sqUnits.length < unitCount) {
      placeSlot([0, 1], backPools.all.length > 0 ? backPools : frontPools);
    }

    // Place squad on right half of map
    let mx = width - 2;
    let my = Math.min(height - 2, 1 + s * 2);
    for (let tries = 0; tries < 40; tries++) {
      const cx = isBossSquad ? width - 2 : rng.int(Math.floor(width * 0.56), width - 1);
      const cy = rng.int(1, height - 2);
      const key = `${cx},${cy}`;
      if (
        !occupiedEnemyPos.has(key) &&
        tiles[cy][cx].terrain !== 'water' &&
        tiles[cy][cx].terrain !== 'mountain'
      ) {
        mx = cx;
        my = cy;
        break;
      }
    }
    occupiedEnemyPos.add(`${mx},${my}`);

    const sqId = `esquad_${node.id}_${s}`;
    if (isBossSquad) {
      bossSquadId = sqId;
      tiles[my][mx].terrain = 'fort';
      tiles[my][mx].isObjective = true;
    }

    enemySquads.push({
      id: sqId,
      name: isBossSquad ? `${sqUnits[0].name}亲卫军` : rng.pick(squadTitles),
      faction: 'enemy',
      leaderUnitId: sqUnits[0].id,
      unitIds: sqUnits.map((u) => u.id),
      maxLeadership: 99,
      mapX: mx,
      mapY: my,
      hasMoved: false,
      hasActed: false,
      morale: 100,
      bannerColor: isBossSquad ? '#991b1b' : '#7c2d12',
    });
  }

  // Deploy player squads on left side
  const deployedSquadPositions: Record<string, { x: number; y: number }> = {};
  const spawnYs = [
    Math.max(1, roadY - 2),
    roadY,
    Math.min(height - 2, roadY + 2),
    1,
    height - 2,
  ];
  playerSquads.forEach((sq, idx) => {
    const sx = idx % 2 === 0 ? 1 : 2;
    const sy = spawnYs[idx % spawnYs.length];
    if (tiles[sy][sx].terrain === 'water' || tiles[sy][sx].terrain === 'mountain') {
      tiles[sy][sx].terrain = 'plains';
    }
    deployedSquadPositions[sq.id] = { x: sx, y: sy };
  });

  return {
    map: {
      id: `proc_${node.id}`,
      title: node.title,
      subtitle:
        node.type === 'boss'
          ? '讨伐敌军统帅以突破本幕防线'
          : '歼灭全部敌方战团以夺取战利品',
      act: node.act,
      nodeType: node.type,
      width,
      height,
      tiles,
      turn: 1,
      phase: 'player',
      objective: node.type === 'boss' ? 'defeat_boss' : 'rout',
      bossSquadId,
      enemySquads,
      enemyUnits,
      playerSquadsDeployed: playerSquads.map((s) => s.id),
      battleLog: [
        `战局开始：${node.title}（${cfg.name} · 程序化遭遇战 #${node.seed}）`,
      ],
      isCustomStage: false,
    },
    deployedSquadPositions,
  };
}

export function generateVictoryReward(
  node: CampaignNode,
  ownedRelicIds: readonly string[],
  difficulty: DifficultyLevel = 'standard'
): VictoryReward {
  const rng = new SeededRNG(node.seed + 4242);
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  const baseGold =
    node.type === 'boss'
      ? 190 + node.act * 45
      : node.type === 'elite'
      ? 120 + node.act * 30
      : 75 + node.act * 20;
  const gold = Math.round(baseGold * cfg.goldMult);

  const xpPerUnit = node.type === 'boss' ? 100 : node.type === 'elite' ? 75 : 55;

  const recruitPool = classRegistry
    .getAll()
    .filter((c) => !c.enemyOnly && c.tier <= (node.act >= 2 ? 2 : 1));
  const pickedClasses = rng.shuffle(recruitPool).slice(0, 3);
  const recruitChoices = pickedClasses.map((cls, i) =>
    createUnitInstance(cls.id, Math.max(1, node.act + (node.type === 'elite' ? 1 : 0)), {
      seedIndex: rng.int(1, 200) + i,
    })
  );

  let relicChoices: string[] = [];
  if (node.type === 'elite' || node.type === 'boss') {
    const availRelics = relicRegistry
      .getAll()
      .filter((r) => !ownedRelicIds.includes(r.id));
    relicChoices = rng
      .shuffle(availRelics)
      .slice(0, 3)
      .map((r) => r.id);
  }

  return {
    gold,
    xpPerUnit,
    recruitChoices,
    relicChoices,
    claimedRecruit: false,
    claimedRelic: relicChoices.length === 0,
    isActBoss: node.type === 'boss',
  };
}

export function generateShopOffers(
  act: number,
  seed: number,
  ownedRelicIds: readonly string[]
): ShopOffer[] {
  const rng = new SeededRNG(seed + 888);
  const offers: ShopOffer[] = [];

  const recruitPool = classRegistry
    .getAll()
    .filter((c) => !c.enemyOnly && c.tier <= (act >= 2 ? 2 : 1));

  const pickedClasses = rng.shuffle(recruitPool).slice(0, 3);
  pickedClasses.forEach((cls, idx) => {
    const unit = createUnitInstance(cls.id, Math.max(1, act), {
      seedIndex: rng.int(1, 500) + idx,
    });
    offers.push({
      id: `shop_unit_${idx}`,
      kind: 'unit',
      price: cls.recruitCost + (act - 1) * 15,
      purchased: false,
      unit,
    });
  });

  const availRelics = relicRegistry
    .getAll()
    .filter((r) => !ownedRelicIds.includes(r.id));
  rng
    .shuffle(availRelics)
    .slice(0, 2)
    .forEach((relic, idx) => {
      offers.push({
        id: `shop_relic_${idx}`,
        kind: 'relic',
        price: relic.rarity === 'legendary' ? 150 : relic.rarity === 'rare' ? 110 : 75,
        purchased: false,
        relicId: relic.id,
      });
    });

  offers.push({
    id: 'shop_leadership',
    kind: 'leadership',
    price: 75,
    purchased: false,
    leadershipAmount: 10,
  });

  return offers;
}
