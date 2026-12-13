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
  standard: {
    id: 'standard',
    name: '标准战棋（初级）',
    englishName: 'Standard',
    description: '推荐入门与正常推图。敌军阶级严格随我方转职节奏解锁，战后自动休整回复 35% 生命。',
    enemyStatMult: 0.88,
    postBattleHealPct: 35,
    goldMult: 1.0,
    leadershipBonus: 0,
    levelOffset: 0,
  },
  hardcore: {
    id: 'hardcore',
    name: '硬核铁誓（中级）',
    englishName: 'Hardcore',
    description: '经典战棋挑战。敌军属性 +8%、等级 +1、战后回血 15%，强调前排援护与 3×3 阵型克制。',
    enemyStatMult: 1.08,
    postBattleHealPct: 15,
    goldMult: 1.05,
    leadershipBonus: 0,
    levelOffset: 1,
  },
  nightmare: {
    id: 'nightmare',
    name: '炼狱血月（高级）',
    englishName: 'Eclipse Nightmare',
    description: '最高难度！敌军属性 +28%、等级 +2、额外增援编队与后期三阶强敌，战后无自动回血（金币 +15%）。',
    enemyStatMult: 1.28,
    postBattleHealPct: 0,
    goldMult: 1.15,
    leadershipBonus: 0,
    levelOffset: 2,
  },
};

export const TOTAL_CAMPAIGN_ACTS = 6;

const ACT_NAMES: Record<number, string> = {
  1: '第一幕 · 灰烬边境',
  2: '第二幕 · 枯骨荒原',
  3: '第三幕 · 铁誓古堡',
  4: '第四幕 · 血月圣城',
  5: '第五幕 · 日蚀深渊',
  6: '第六幕 · 终末王座',
};

const NODE_TITLES: Record<CampaignNodeType, string[]> = {
  skirmish: ['前哨伏击战', '残垣遭遇战', '古道截击', '焦土防线', '黑松林冲突', '石桥阻击战', '山隘巡逻队'],
  elite: ['铁骑精锐营', '诅咒骑士团', '猩红督战队', '堡垒守卫军', '黑曜斩首营', '日蚀亲卫队'],
  camp: ['荒野篝火营地', '废弃哨塔休整', '圣骑士补给站'],
  merchant: ['行商黑市马车', '佣兵酒馆商会', '铁匠行会营帐'],
  shrine: ['古老铁誓祭坛', '无名英灵圣龛', '日蚀祷告碑'],
  boss: [
    '灰烬关隘要塞',
    '白骨陵寝封门',
    '铁誓古堡执政庭',
    '血月大教堂圣坛',
    '日蚀深渊裂口',
    '终末血月王座',
  ],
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
  // Smooth 6-Act buffer: Act 1 gentle (4-hero opening) -> Act 6 climax
  const actFactor =
    act === 1
      ? 0.84
      : act === 2
      ? 0.91
      : act === 3
      ? 0.96
      : act === 4
      ? 1.0
      : act === 5
      ? 1.04
      : 1.08;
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

  const cfg = DIFFICULTY_CONFIGS[difficulty];
  stage.enemies.forEach((spec, idx) => {
    const unitIds: string[] = [];
    spec.units.forEach((uSpec, uIdx) => {
      const raw = createUnitInstance(uSpec.classId, Math.max(1, uSpec.level + cfg.levelOffset), {
        id: `enemy_${stage.id}_${idx}_${uIdx}`,
        name: uSpec.name,
        faction: 'enemy',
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
  const usedPlayerTiles = new Set<string>();
  playerSquads.forEach((sq, idx) => {
    const sp = stage.playerSpawns[idx];
    if (sp && !usedPlayerTiles.has(`${sp.x},${sp.y}`)) {
      const px = Math.min(stage.width - 1, Math.max(0, sp.x));
      const py = Math.min(stage.height - 1, Math.max(0, sp.y));
      usedPlayerTiles.add(`${px},${py}`);
      deployedSquadPositions[sq.id] = { x: px, y: py };
      return;
    }
    // Dynamically find free left-side spawn tiles for up to 12 player squads
    for (let cx = 0; cx < Math.min(4, stage.width); cx++) {
      for (let cy = 0; cy < stage.height; cy++) {
        const key = `${cx},${cy}`;
        const t = tiles[cy][cx].terrain;
        if (!usedPlayerTiles.has(key) && t !== 'water' && t !== 'mountain') {
          usedPlayerTiles.add(key);
          deployedSquadPositions[sq.id] = { x: cx, y: cy };
          return;
        }
      }
    }
    deployedSquadPositions[sq.id] = { x: 0, y: idx % stage.height };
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
      customRewardGold: stage.rewardGold,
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

  // Procedural Map Archetype (4 distinct medieval battlefield layouts!)
  const archetype = rng.pick(['river_bridges', 'highland_pass', 'twin_forts', 'dark_woods'] as const);
  let roadY = rng.int(2, height - 3);
  for (let x = 0; x < width; x++) {
    tiles[roadY][x].terrain = 'road';
    if (x > 1 && x < width - 2 && rng.chance(30)) {
      roadY = Math.max(1, Math.min(height - 2, roadY + rng.pick([-1, 1])));
      tiles[roadY][x].terrain = 'road';
    }
  }

  if (archetype === 'river_bridges') {
    const riverX = rng.int(4, width - 4);
    const bridge1 = roadY;
    const bridge2 = roadY > height / 2 ? 1 : height - 2;
    for (let y = 0; y < height; y++) {
      tiles[y][riverX].terrain = y === bridge1 || y === bridge2 ? 'bridge' : 'water';
    }
  } else if (archetype === 'highland_pass') {
    for (let x = 3; x < width - 3; x++) {
      tiles[0][x].terrain = 'mountain';
      tiles[height - 1][x].terrain = 'mountain';
      if (tiles[1][x].terrain === 'plains') tiles[1][x].terrain = 'hill';
      if (tiles[height - 2][x].terrain === 'plains') tiles[height - 2][x].terrain = 'hill';
    }
  } else if (archetype === 'twin_forts') {
    tiles[1][Math.floor(width * 0.55)].terrain = 'fort';
    tiles[height - 2][Math.floor(width * 0.65)].terrain = 'fort';
    tiles[roadY][Math.floor(width * 0.45)].terrain = 'ruins';
  } else {
    // dark_woods
    for (let y = 1; y < height - 1; y++) {
      for (let x = 2; x < width - 2; x++) {
        if (tiles[y][x].terrain === 'plains' && rng.chance(36)) {
          tiles[y][x].terrain = 'forest';
        }
      }
    }
  }

  // Scatter complementary tactical terrain
  for (let y = 0; y < height; y++) {
    for (let x = 2; x < width - 2; x++) {
      if (tiles[y][x].terrain !== 'plains') continue;
      const roll = rng.next();
      if (roll < 0.16) tiles[y][x].terrain = 'forest';
      else if (roll < 0.25) tiles[y][x].terrain = 'hill';
      else if (roll < 0.31) tiles[y][x].terrain = 'ruins';
      else if (roll < 0.35 && y !== 0 && y !== height - 1) tiles[y][x].terrain = 'mountain';
    }
  }

  if (archetype !== 'twin_forts') {
    const fortX = rng.int(Math.floor(width / 2), width - 3);
    const fortY = rng.int(1, height - 2);
    tiles[fortY][fortX].terrain = 'fort';
  }

  // 6-Act Strict Tier Ceiling aligned with 20-Level 3-Tier Promotion Pacing:
  // - Act 1-2: Tier 1 (players build 7-8 unit Tier-1 squads!)
  // - Act 3: Tier 1 Lv.14-19 -> Tier 2 only at Act 3 Boss (or Nightmare L4+)
  // - Act 4: Tier 2 Lv.2-10 (matching players reaching ~T2 Lv.10-12 "2阶半")
  // - Act 5: Tier 2 Lv.11-18 -> Tier 3 at Act 5 Boss
  // - Act 6: Tier 2-3 climax (matching player Tier-3 apex squads!)
  const maxTier: 1 | 2 | 3 =
    node.act >= 6
      ? 3
      : node.act === 5
      ? node.type === 'boss' || (difficulty === 'nightmare' && node.layer >= 4)
        ? 3
        : 2
      : node.act === 4
      ? 2
      : node.act === 3
      ? node.type === 'boss' || (difficulty !== 'standard' && node.layer >= 4)
        ? 2
        : 1
      : node.act === 2
      ? difficulty === 'nightmare' && node.type === 'boss'
        ? 2
        : 1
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

  // Smooth 6-Act Squad Count Scaling
  const nightmareBonusSquad = difficulty === 'nightmare' ? 1 : 0;
  const squadCount =
    (node.type === 'boss'
      ? node.act <= 2
        ? 3
        : 4
      : node.type === 'elite'
      ? node.act <= 2 && difficulty === 'standard'
        ? 2
        : 3
      : node.act === 1
      ? 2
      : node.act === 2
      ? node.layer >= 4
        ? 3
        : 2
      : node.act <= 4
      ? 3
      : node.layer >= 3
      ? 4
      : 3) + nightmareBonusSquad;

  // Smooth 6-Act Enemy Level Scaling (20-Level Tier System!)
  // Act 1: T1 Lv.1-7 | Act 2: T1 Lv.8-14 | Act 3: T1 Lv.14-19 (Boss T2 Lv.2)
  // Act 4: T2 Lv.2-10 | Act 5: T2 Lv.11-18 (Boss T3 Lv.2) | Act 6: T3 Lv.5-14
  const baseLevel =
    node.act === 1
      ? Math.min(7, 1 + node.layer + (node.type === 'boss' ? 1 : 0))
      : node.act === 2
      ? Math.min(15, 7 + node.layer + (node.type === 'elite' ? 1 : 0))
      : node.act === 3
      ? node.type === 'boss'
        ? 2
        : Math.min(19, 13 + node.layer)
      : node.act === 4
      ? Math.min(11, 2 + Math.floor(node.layer * 1.3) + (node.type === 'boss' ? 1 : 0))
      : node.act === 5
      ? node.type === 'boss'
        ? 2
        : Math.min(19, 11 + Math.floor(node.layer * 1.3))
      : Math.min(16, 4 + Math.floor(node.layer * 1.5) + (node.type === 'boss' ? 2 : 0));

  const enemyLevel = Math.max(1, Math.min(20, baseLevel + cfg.levelOffset));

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

    // Smooth Unit Count per Squad (Act 1 accounts for 4-hero opening scaling into 7-8 T1 squads!)
    let unitCount: number;
    if (isBossSquad) {
      unitCount = Math.min(7, 3 + Math.ceil(node.act * 0.7));
    } else if (node.type === 'elite') {
      unitCount = Math.min(
        7,
        (node.act === 1 ? 3 : 3 + Math.floor(node.act * 0.65)) +
          (difficulty === 'nightmare' ? 1 : 0)
      );
    } else if (node.act === 1) {
      unitCount =
        (node.layer === 0 ? 2 : node.layer <= 2 ? 2 : 3) +
        (difficulty === 'nightmare' ? 1 : 0);
    } else if (node.act === 2) {
      unitCount = Math.min(6, (node.layer <= 2 ? 3 : 4) + (difficulty === 'nightmare' ? 1 : 0));
    } else if (node.act === 3) {
      unitCount = Math.min(7, 4 + (s === 0 ? 1 : 0) + (difficulty === 'nightmare' ? 1 : 0));
    } else {
      unitCount = Math.min(7, 4 + Math.floor((node.act - 2) / 2) + (s === 0 ? 1 : 0) + (difficulty === 'nightmare' ? 1 : 0));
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
              faction: 'enemy',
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

  // Deploy up to 12 player squads cleanly on left side without overlap
  const deployedSquadPositions: Record<string, { x: number; y: number }> = {};
  const preferredCols = [1, 2, 0, 3];
  const usedSpawn = new Set<string>();
  const rowOrder = [
    roadY,
    Math.max(0, roadY - 1),
    Math.min(height - 1, roadY + 1),
    Math.max(0, roadY - 2),
    Math.min(height - 1, roadY + 2),
    0,
    height - 1,
    1,
    height - 2,
    2,
    3,
    4,
  ];
  const uniqueRows = Array.from(new Set(rowOrder)).filter((r) => r >= 0 && r < height);

  playerSquads.forEach((sq, idx) => {
    let placed = false;
    for (const cx of preferredCols) {
      if (placed) break;
      for (const cy of uniqueRows) {
        const key = `${cx},${cy}`;
        if (usedSpawn.has(key)) continue;
        if (tiles[cy][cx].terrain === 'water' || tiles[cy][cx].terrain === 'mountain') {
          if (idx < 4) {
            tiles[cy][cx].terrain = 'plains';
          } else {
            continue;
          }
        }
        usedSpawn.add(key);
        deployedSquadPositions[sq.id] = { x: cx, y: cy };
        placed = true;
        break;
      }
    }
    if (!placed) {
      deployedSquadPositions[sq.id] = { x: 0, y: idx % height };
    }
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

function pickWeightedRelicIds(
  rng: SeededRNG,
  act: number,
  nodeType: CampaignNodeType,
  ownedRelicIds: readonly string[],
  count = 3
): string[] {
  const avail = relicRegistry.getAll().filter((r) => !ownedRelicIds.includes(r.id));
  if (avail.length === 0) return [];

  const isHigh = nodeType === 'elite' || nodeType === 'boss';
  const weights: Record<'common' | 'rare' | 'legendary', number> =
    act >= 5
      ? isHigh
        ? { common: 0, rare: 35, legendary: 65 }
        : { common: 5, rare: 45, legendary: 50 }
      : act >= 4
      ? isHigh
        ? { common: 5, rare: 45, legendary: 50 }
        : { common: 15, rare: 50, legendary: 35 }
      : act === 3
      ? isHigh
        ? { common: 10, rare: 55, legendary: 35 }
        : { common: 30, rare: 55, legendary: 15 }
      : act === 2
      ? isHigh
        ? { common: 20, rare: 60, legendary: 20 }
        : { common: 50, rare: 42, legendary: 8 }
      : isHigh
      ? { common: 35, rare: 55, legendary: 10 }
      : { common: 70, rare: 25, legendary: 5 };

  const picked: string[] = [];
  const pool = [...avail];

  while (picked.length < count && pool.length > 0) {
    const totalW = pool.reduce((sum, r) => sum + Math.max(1, weights[r.rarity]), 0);
    let roll = rng.next() * totalW;
    let chosenIdx = 0;
    for (let i = 0; i < pool.length; i++) {
      roll -= Math.max(1, weights[pool[i].rarity]);
      if (roll <= 0) {
        chosenIdx = i;
        break;
      }
    }
    picked.push(pool[chosenIdx].id);
    pool.splice(chosenIdx, 1);
  }
  return picked;
}

export function generateVictoryReward(
  node: CampaignNode,
  ownedRelicIds: readonly string[],
  difficulty: DifficultyLevel = 'standard',
  playerMaxTier: 1 | 2 | 3 = 1,
  customRewardGold?: number
): VictoryReward {
  const rng = new SeededRNG(node.seed + 4242);
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  const baseGold =
    customRewardGold ??
    (node.type === 'boss'
      ? 185 + node.act * 60
      : node.type === 'elite'
      ? 120 + node.act * 45
      : 75 + node.act * 32);
  const gold = Math.round(baseGold * cfg.goldMult);

  // Calibrated 6-Act XP Curve (20-Level Tiers):
  // - Act 1..Act 3 pre-Boss (~12.5 battles) -> T1 Lv.20 (Promote to T2!)
  // - Act 4 Boss (~5.5 battles as T2) -> T2 Lv.11-12 ("2阶半"!)
  // - Act 5 pre-Boss (~9 battles as T2) -> T2 Lv.20 (Promote to T3!)
  // - Act 6 climax -> T3 Lv.12-16
  const xpPerUnit =
    (node.type === 'boss' ? 235 : node.type === 'elite' ? 195 : 160) + (node.act - 1) * 42;

  // Recruit Tier Pacing aligned with 6-Act Player Promotion Timing:
  // - Act 1-2 & Act 3 L0-L3: Tier 1 (build 7-8 unit Tier-1 squads!)
  // - Act 3 L4+ / Act 3 Boss / Act 4 / Act 5 L0-L3: Tier 2 unlocked
  // - Act 5 L4+ / Act 5 Boss / Act 6: Tier 3 unlocked
  const unlockTier3 =
    playerMaxTier >= 3 ||
    node.act >= 6 ||
    (node.act === 5 && (node.layer >= 4 || node.type === 'boss'));
  const unlockTier2 =
    unlockTier3 ||
    playerMaxTier >= 2 ||
    node.act >= 4 ||
    (node.act === 3 && (node.layer >= 4 || node.type === 'boss'));

  const playable = classRegistry.getAll().filter((c) => !c.enemyOnly);
  const t1 = playable.filter((c) => c.tier === 1);
  const t2 = playable.filter((c) => c.tier === 2);
  const t3 = playable.filter((c) => c.tier === 3);

  const pickedClasses: ClassDef[] = [];
  const usedIds = new Set<string>();
  const pickUnique = (pool: ClassDef[]) => {
    const avail = pool.filter((c) => !usedIds.has(c.id));
    if (avail.length === 0) return;
    const chosen = rng.pick(avail);
    usedIds.add(chosen.id);
    pickedClasses.push(chosen);
  };

  if (unlockTier3) {
    pickUnique(t3);
    if (node.act >= 6 || node.type === 'boss') {
      pickUnique(t3);
    } else {
      pickUnique(t2);
    }
    pickUnique(t2.length > 0 ? t2 : t3);
  } else if (unlockTier2) {
    pickUnique(t2);
    if (node.act >= 4 || node.type === 'boss') {
      pickUnique(t2);
    } else {
      pickUnique(t1);
    }
    pickUnique(node.act >= 5 ? t2 : t1);
  } else {
    for (let i = 0; i < 3; i++) pickUnique(t1);
  }

  const recruitChoices = pickedClasses.map((cls, i) => {
    const startLvl =
      cls.tier === 3
        ? Math.min(12, Math.max(1, (node.act - 5) * 4 + Math.floor(node.layer / 2)))
        : cls.tier === 2
        ? Math.min(16, Math.max(1, (node.act - 3) * 6 + Math.floor(node.layer * 0.9)))
        : Math.min(18, Math.max(1, (node.act - 1) * 6 + node.layer + 1));
    return createUnitInstance(cls.id, startLvl, {
      faction: 'player',
      seedIndex: rng.int(1, 200) + i,
    });
  });

  // Drop relics on Elite, Boss, AND Layer 4+ Skirmishes (weighted by Act rarity!)
  let relicChoices: string[] = [];
  if (node.type === 'elite' || node.type === 'boss' || node.layer >= 4) {
    relicChoices = pickWeightedRelicIds(rng, node.act, node.type, ownedRelicIds, 3);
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
  ownedRelicIds: readonly string[],
  layer = 1,
  playerMaxTier: 1 | 2 | 3 = 1
): ShopOffer[] {
  const rng = new SeededRNG(seed + 888);
  const offers: ShopOffer[] = [];

  const unlockTier3 = playerMaxTier >= 3 || act >= 6 || (act === 5 && layer >= 4);
  const unlockTier2 = unlockTier3 || playerMaxTier >= 2 || act >= 4 || (act === 3 && layer >= 4);

  const playable = classRegistry.getAll().filter((c) => !c.enemyOnly);
  const t1 = playable.filter((c) => c.tier === 1);
  const t2 = playable.filter((c) => c.tier === 2);
  const t3 = playable.filter((c) => c.tier === 3);

  const pickedClasses: ClassDef[] = [];
  const usedIds = new Set<string>();
  const pickUnique = (pool: ClassDef[]) => {
    const avail = pool.filter((c) => !usedIds.has(c.id));
    if (avail.length === 0) return;
    const chosen = rng.pick(avail);
    usedIds.add(chosen.id);
    pickedClasses.push(chosen);
  };

  if (unlockTier3) {
    pickUnique(t3);
    pickUnique(act >= 6 ? t3 : t2);
    pickUnique(t2);
  } else if (unlockTier2) {
    pickUnique(t2);
    if (act >= 4) pickUnique(t2);
    else pickUnique(t1);
    pickUnique(act >= 5 ? t2 : t1);
  } else {
    for (let i = 0; i < 3; i++) pickUnique(t1);
  }

  pickedClasses.forEach((cls, idx) => {
    const startLvl =
      cls.tier === 3
        ? Math.min(12, Math.max(1, (act - 5) * 4 + Math.floor(layer / 2)))
        : cls.tier === 2
        ? Math.min(16, Math.max(1, (act - 3) * 6 + Math.floor(layer * 0.9)))
        : Math.min(18, Math.max(1, (act - 1) * 6 + layer + 1));
    const unit = createUnitInstance(cls.id, startLvl, {
      faction: 'player',
      seedIndex: rng.int(1, 500) + idx,
    });
    offers.push({
      id: `shop_unit_${idx}`,
      kind: 'unit',
      price: cls.recruitCost + (act - 1) * 8,
      purchased: false,
      unit,
    });
  });

  const relicIdsPicked = pickWeightedRelicIds(rng, act, 'merchant', ownedRelicIds, 2);
  relicIdsPicked.forEach((rId, idx) => {
    const relic = relicRegistry.get(rId);
    if (!relic) return;
    offers.push({
      id: `shop_relic_${idx}`,
      kind: 'relic',
      price: relic.rarity === 'legendary' ? 165 : relic.rarity === 'rare' ? 110 : 70,
      purchased: false,
      relicId: relic.id,
    });
  });

  offers.push({
    id: 'shop_leadership',
    kind: 'leadership',
    price: 65 + (act - 1) * 10,
    purchased: false,
    leadershipAmount: 6,
  });

  return offers;
}
