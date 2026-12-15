// ============================================================================
// Pure TypeScript Fixed 6-Chapter Story Campaign & Big-Map Battlefield Generator
// 9-Step Chapter Flow | 10 Procedural Big-Map Archetypes | Elite Affixes | Reinforcements
// ============================================================================

import type {
  ChapterCampaignState,
  ChapterStep,
  ClassDef,
  CustomStageDef,
  CustomStageEnemySpec,
  DifficultyLevel,
  EliteAffixId,
  GridCol,
  GridRow,
  MapTile,
  ReinforcementWave,
  ShopOffer,
  Squad,
  SquadAiRole,
  TacticalMapState,
  TerrainType,
  UnitInstance,
  VictoryReward,
} from './types';
import {
  classRegistry,
  findStagesForChapterBattle,
  relicRegistry,
} from './registries';
import { createUnitInstance, getSquadHpSummary } from './rosterManager';
import { SeededRNG } from './rng';

export interface DifficultyConfig {
  id: DifficultyLevel;
  name: string;
  englishName: string;
  description: string;
  enemyStatMult: number;
  postBattleHealPct: number;
  goldMult: number;
  levelOffset: number;
}

export const DIFFICULTY_CONFIGS: Record<DifficultyLevel, DifficultyConfig> = {
  standard: {
    id: 'standard',
    name: '标准战棋（推荐）',
    englishName: 'Standard',
    description: '均衡硬朗的日式战棋体验。中后期多军团合围、协同增援，战后自动回复 20% 生命。',
    enemyStatMult: 1.0,
    postBattleHealPct: 20,
    goldMult: 1.0,
    levelOffset: 0,
  },
  hardcore: {
    id: 'hardcore',
    name: '硬核铁誓（进阶）',
    englishName: 'Hardcore',
    description: '高强度指挥挑战。敌军属性 +15%、等级 +1、战后回血仅 10%（金币 +8%），考验多队协同与地形卡位。',
    enemyStatMult: 1.15,
    postBattleHealPct: 10,
    goldMult: 1.08,
    levelOffset: 1,
  },
  nightmare: {
    id: 'nightmare',
    name: '炼狱血月（极限）',
    englishName: 'Eclipse Nightmare',
    description: '最高挑战！敌军属性 +32%、等级 +2、额外敌军编队与精英双词缀，战后无自动回血（金币 +20%）。',
    enemyStatMult: 1.32,
    postBattleHealPct: 0,
    goldMult: 1.2,
    levelOffset: 2,
  },
};

export const TOTAL_CAMPAIGN_ACTS = 6;

export const CHAPTER_METADATA: Record<number, { name: string; subtitle: string; theme: string }> = {
  1: { name: '第一章 · 灰烬边境', subtitle: '集结铁誓八杰，收复灰烬双桥关隘', theme: 'ashfront' },
  2: { name: '第二章 · 枯骨荒原', subtitle: '穿越腐毒沼泽，破除白骨陵寝死灵阵', theme: 'marsh' },
  3: { name: '第三章 · 铁誓古堡', subtitle: '老兵晋升二阶，三桥强攻光复古堡', theme: 'citadel' },
  4: { name: '第四章 · 血月圣城', subtitle: '二阶大军会战圣城广场与大教堂', theme: 'cathedral' },
  5: { name: '第五章 · 日蚀深渊', subtitle: '雪岭要塞坚守合围，迎来三阶巅峰', theme: 'snow' },
  6: { name: '第六章 · 终末王座', subtitle: '八路三阶大军齐发，决战血月双王', theme: 'throne' },
};

export const ELITE_AFFIX_METADATA: Record<
  EliteAffixId,
  { id: EliteAffixId; name: string; description: string; color: string }
> = {
  frenzy: {
    id: 'frenzy',
    name: '狂暴战意',
    description: '敌军物攻/魔强 +18%，暴击率 +10%',
    color: '#f87171',
  },
  iron_wall: {
    id: 'iron_wall',
    name: '重甲铁壁',
    description: '敌军物防/魔抗 +22%',
    color: '#93c5fd',
  },
  regeneration: {
    id: 'regeneration',
    name: '不屈再生',
    description: '敌军生命上限 +12%，开战自带 3 回合再生',
    color: '#4ade80',
  },
  swift: {
    id: 'swift',
    name: '疾风强袭',
    description: '敌军速度 +22%，闪避 +8%',
    color: '#38bdf8',
  },
  reinforcement: {
    id: 'reinforcement',
    name: '后备增援',
    description: '第 3 回合将从侧翼涌入额外敌军增援小队',
    color: '#fbbf24',
  },
};

export type MapArchetypeId =
  | 'river_bridges'
  | 'highland_pass'
  | 'twin_forts'
  | 'dark_woods'
  | 'village_defense'
  | 'siege_breach'
  | 'canyon_ambush'
  | 'marsh_causeway'
  | 'frozen_ridge'
  | 'cathedral_courtyard';

export const MAP_ARCHETYPE_LABELS: Record<MapArchetypeId, string> = {
  river_bridges: '双桥河谷',
  highland_pass: '山脊隘口',
  twin_forts: '双堡防线',
  dark_woods: '黑松密林',
  village_defense: '边境村落',
  siege_breach: '石墙攻防',
  canyon_ambush: '峡谷伏击',
  marsh_causeway: '腐毒沼道',
  frozen_ridge: '霜寒雪岭',
  cathedral_courtyard: '古殿广场',
};

const CHAPTER_ARCHETYPES: Record<number, MapArchetypeId[]> = {
  1: ['village_defense', 'river_bridges', 'dark_woods', 'highland_pass', 'twin_forts'],
  2: ['marsh_causeway', 'dark_woods', 'river_bridges', 'canyon_ambush', 'village_defense'],
  3: ['twin_forts', 'siege_breach', 'river_bridges', 'highland_pass', 'village_defense'],
  4: ['cathedral_courtyard', 'siege_breach', 'twin_forts', 'village_defense', 'river_bridges'],
  5: ['frozen_ridge', 'canyon_ambush', 'highland_pass', 'siege_breach', 'marsh_causeway'],
  6: ['cathedral_courtyard', 'siege_breach', 'frozen_ridge', 'twin_forts', 'river_bridges'],
};

/**
 * 生成固定剧情章节 9 步进度：
 * 0: 小型战1 -> 1: 小型战2 -> 2: 整备(商店/营地二选一) -> 3: 精英战(带词缀)
 * -> 4: 铁誓祭坛 -> 5: 小型战3 -> 6: 小型战4 -> 7: 决战前整备(营地+商店) -> 8: 大型剧情战
 */
export function generateChapterCampaign(
  chapter: number,
  baseSeed: number
): ChapterCampaignState {
  const rng = new SeededRNG(baseSeed + chapter * 7919);
  const meta = CHAPTER_METADATA[chapter] ?? {
    name: `第 ${chapter} 章 · 铁誓征途`,
    subtitle: '步步为营，收复失地',
    theme: 'ashfront',
  };

  const pool = [...(CHAPTER_ARCHETYPES[chapter] ?? CHAPTER_ARCHETYPES[1])];
  const pickArchetype = (): MapArchetypeId => {
    const idx = rng.int(0, pool.length - 1);
    const chosen = pool[idx];
    if (pool.length > 1) pool.splice(idx, 1);
    return chosen;
  };

  const allAffixes: EliteAffixId[] = [
    'frenzy',
    'iron_wall',
    'regeneration',
    'swift',
    'reinforcement',
  ];
  const affixCount = chapter >= 3 ? 2 : 1;
  const eliteAffixes: EliteAffixId[] = [];
  const affixPool = [...allAffixes];
  for (let i = 0; i < affixCount && affixPool.length > 0; i++) {
    const idx = rng.int(0, affixPool.length - 1);
    eliteAffixes.push(affixPool.splice(idx, 1)[0]);
  }

  const storyStages = findStagesForChapterBattle(chapter, 'story');
  const storyStage = storyStages[0];

  const arch1 = pickArchetype();
  const arch2 = pickArchetype();
  const archElite = pickArchetype();
  const arch3 = pickArchetype();
  const arch4 = pickArchetype();

  const steps: ChapterStep[] = [
    {
      id: `ch${chapter}_s0`,
      index: 0,
      chapter,
      type: 'skirmish',
      title: `前哨小战 · ${MAP_ARCHETYPE_LABELS[arch1]}`,
      subtitle: '中型战场（16×12）· 肃清敌方先遣巡逻队',
      cleared: false,
      seed: rng.int(10000, 999999),
      archetype: arch1,
    },
    {
      id: `ch${chapter}_s1`,
      index: 1,
      chapter,
      type: 'skirmish',
      title: `遭遇小战 · ${MAP_ARCHETYPE_LABELS[arch2]}`,
      subtitle: '中型战场（16×12）· 夺取沿途村落与补给道',
      cleared: false,
      seed: rng.int(10000, 999999),
      archetype: arch2,
    },
    {
      id: `ch${chapter}_s2`,
      index: 2,
      chapter,
      type: 'interlude_choice',
      title: '行军整备 · 营地 / 商会二选一',
      subtitle: '择一休整回血训练，或前往黑市招募佣兵与遗物',
      cleared: false,
      seed: rng.int(10000, 999999),
    },
    {
      id: `ch${chapter}_s3`,
      index: 3,
      chapter,
      type: 'elite',
      title: `精锐强敌 · ${MAP_ARCHETYPE_LABELS[archElite]}`,
      subtitle: `大型前哨（20×14）· 精英词缀：${eliteAffixes.map((a) => ELITE_AFFIX_METADATA[a].name).join(' + ')}`,
      cleared: false,
      seed: rng.int(10000, 999999),
      archetype: archElite,
      affixes: eliteAffixes,
    },
    {
      id: `ch${chapter}_s4`,
      index: 4,
      chapter,
      type: 'shrine',
      title: '铁誓英灵祭坛',
      subtitle: '任选一件古老遗物，或接受英灵祈福回血增经验',
      cleared: false,
      seed: rng.int(10000, 999999),
    },
    {
      id: `ch${chapter}_s5`,
      index: 5,
      chapter,
      type: 'skirmish',
      title: `侧翼扫荡 · ${MAP_ARCHETYPE_LABELS[arch3]}`,
      subtitle: '中型战场（16×12）· 剪除敌军外围羽翼',
      cleared: false,
      seed: rng.int(10000, 999999),
      archetype: arch3,
    },
    {
      id: `ch${chapter}_s6`,
      index: 6,
      chapter,
      type: 'skirmish',
      title: `前线突破 · ${MAP_ARCHETYPE_LABELS[arch4]}`,
      subtitle: '中型战场（16×12）· 打开通往本章要塞的通道',
      cleared: false,
      seed: rng.int(10000, 999999),
      archetype: arch4,
    },
    {
      id: `ch${chapter}_s7`,
      index: 7,
      chapter,
      type: 'interlude_full',
      title: '决战前总整备（营地 + 黑市）',
      subtitle: '全军免费补给休整，并逛完黑市商会再发起总攻',
      cleared: false,
      seed: rng.int(10000, 999999),
    },
    {
      id: `ch${chapter}_s8`,
      index: 8,
      chapter,
      type: 'story_battle',
      title: storyStage?.title ?? `第 ${chapter} 章决战`,
      subtitle: storyStage?.subtitle ?? '大型多队会战，收复本章核心要塞',
      cleared: false,
      seed: rng.int(10000, 999999),
      customStageId: storyStage?.id,
    },
  ];

  return {
    chapter,
    chapterName: meta.name,
    chapterSubtitle: meta.subtitle,
    steps,
    currentStepIndex: 0,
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
  V: 'village',
  K: 'stronghold',
  S: 'swamp',
  I: 'snow',
};

function applyDifficultyScalingToEnemyUnit(
  unit: UnitInstance,
  difficulty: DifficultyLevel,
  chapter: number
): UnitInstance {
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  // Stepped 6-Chapter curve: keep Ch.1 smooth, steadily intensify Ch.2-6 alongside larger enemy armies
  const chapterFactor =
    chapter === 1
      ? 0.98
      : chapter === 2
      ? 1.12
      : chapter === 3
      ? 1.16
      : chapter === 4
      ? 1.28
      : chapter === 5
      ? 1.28
      : 1.26;
  const mult = cfg.enemyStatMult * chapterFactor;

  if (Math.abs(mult - 1) < 0.01) return unit;

  const cls = classRegistry.get(unit.classId);
  if (!cls) return unit;

  const hpDelta = Math.round(unit.maxHp * (mult - 1));
  const atkDelta = Math.round(cls.baseStats.atk * (mult - 1));
  const magDelta = Math.round(cls.baseStats.mag * (mult - 1));
  const defDelta = Math.round(cls.baseStats.def * (mult - 1) * 0.72);
  const resDelta = Math.round(cls.baseStats.res * (mult - 1) * 0.72);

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
      res: (unit.bonusStats?.res ?? 0) + resDelta,
    },
  };
}

function buildEnemySquadFromSpec(
  spec: CustomStageEnemySpec,
  idPrefix: string,
  chapter: number,
  difficulty: DifficultyLevel,
  seedOffset: number
): { squad: Squad; units: Record<string, UnitInstance> } {
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  const units: Record<string, UnitInstance> = {};
  const unitIds: string[] = [];

  spec.units.forEach((uSpec, uIdx) => {
    const raw = createUnitInstance(
      uSpec.classId,
      Math.max(1, Math.min(20, uSpec.level + cfg.levelOffset)),
      {
        id: `${idPrefix}_u${uIdx}`,
        name: uSpec.name,
        faction: 'enemy',
        row: uSpec.row,
        col: uSpec.col,
        seedIndex: seedOffset + uIdx * 3,
      }
    );
    const scaled = applyDifficultyScalingToEnemyUnit(raw, difficulty, chapter);
    units[scaled.id] = scaled;
    unitIds.push(scaled.id);
  });

  const squad: Squad = {
    id: idPrefix,
    name: spec.squadName,
    faction: 'enemy',
    leaderUnitId: unitIds[0] ?? '',
    unitIds,
    mapX: spec.mapX,
    mapY: spec.mapY,
    homeX: spec.mapX,
    homeY: spec.mapY,
    aiRole: spec.aiRole ?? (spec.isBoss ? 'boss' : 'aggressive'),
    hasMoved: false,
    hasActed: false,
    morale: 100,
    bannerColor: spec.isBoss ? '#7f1d1d' : '#4a1d1d',
  };

  return { squad, units };
}

/** Spawns a reinforcement wave cleanly onto unoccupied passable tiles near target coordinates */
export function spawnReinforcementWave(
  map: TacticalMapState,
  wave: ReinforcementWave,
  difficulty: DifficultyLevel,
  waveIdx: number,
  occupiedCoords: Set<string>
): { enemySquads: Squad[]; enemyUnits: Record<string, UnitInstance> } {
  const newSquads: Squad[] = [];
  const newUnits: Record<string, UnitInstance> = {};

  wave.enemies.forEach((spec, idx) => {
    // Find nearest unoccupied passable tile to spec.mapX, spec.mapY
    let sx = Math.max(0, Math.min(map.width - 1, spec.mapX));
    let sy = Math.max(0, Math.min(map.height - 1, spec.mapY));
    if (occupiedCoords.has(`${sx},${sy}`) || map.tiles[sy][sx].terrain === 'water' || map.tiles[sy][sx].terrain === 'mountain') {
      let found = false;
      for (let rad = 1; rad <= 4 && !found; rad++) {
        for (let dy = -rad; dy <= rad && !found; dy++) {
          for (let dx = -rad; dx <= rad && !found; dx++) {
            const nx = sx + dx;
            const ny = sy + dy;
            if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) continue;
            const t = map.tiles[ny][nx].terrain;
            if (t === 'water' || t === 'mountain') continue;
            if (!occupiedCoords.has(`${nx},${ny}`)) {
              sx = nx;
              sy = ny;
              found = true;
            }
          }
        }
      }
    }
    occupiedCoords.add(`${sx},${sy}`);
    const built = buildEnemySquadFromSpec(
      { ...spec, mapX: sx, mapY: sy },
      `reinf_${map.id}_w${waveIdx}_${idx}`,
      map.chapter,
      difficulty,
      waveIdx * 31 + idx * 11
    );
    newSquads.push(built.squad);
    Object.assign(newUnits, built.units);
  });

  return { enemySquads: newSquads, enemyUnits: newUnits };
}

function buildEncounterFromCustomStage(
  stage: CustomStageDef,
  chapter: number,
  battleType: 'skirmish' | 'elite' | 'story',
  playerSquads: Squad[],
  difficulty: DifficultyLevel,
  affixes: EliteAffixId[] = []
): { map: TacticalMapState; deployedSquadPositions: Record<string, { x: number; y: number }> } {
  const tiles: MapTile[][] = [];
  for (let y = 0; y < stage.height; y++) {
    const row: MapTile[] = [];
    const line = stage.layout[y] ?? '.'.repeat(stage.width);
    for (let x = 0; x < stage.width; x++) {
      const ch = line[x] ?? '.';
      const terrain = CHAR_TO_TERRAIN[ch] ?? 'plains';
      const isStronghold = terrain === 'stronghold';
      const isVillage = terrain === 'village';
      const isFort = terrain === 'fort';
      row.push({
        x,
        y,
        terrain,
        isObjective: isStronghold && stage.objective === 'capture_stronghold',
        owner: isStronghold ? 'enemy' : isVillage ? 'neutral' : isFort ? (x < stage.width / 2 ? 'neutral' : 'enemy') : undefined,
        captureGold: isVillage ? 45 + chapter * 10 : undefined,
      });
    }
    tiles.push(row);
  }

  // Build deployment zones (at least 8 passable tiles on player's side)
  const deploymentZones: Array<{ x: number; y: number }> = [];
  const usedZone = new Set<string>();
  for (const sp of stage.playerSpawns) {
    if (sp.x >= 0 && sp.x < stage.width && sp.y >= 0 && sp.y < stage.height) {
      const key = `${sp.x},${sp.y}`;
      if (!usedZone.has(key)) {
        usedZone.add(key);
        deploymentZones.push({ x: sp.x, y: sp.y });
        tiles[sp.y][sp.x].isDeploymentZone = true;
      }
    }
  }
  const eligiblePlayerSquads = playerSquads.filter((s) => s.unitIds.length > 0);
  const minZones = Math.max(10, eligiblePlayerSquads.length + 2);
  for (let x = 1; x <= Math.min(6, stage.width - 2) && deploymentZones.length < minZones; x++) {
    for (let y = 1; y < stage.height - 1 && deploymentZones.length < minZones; y++) {
      const t = tiles[y][x].terrain;
      if (t === 'water' || t === 'mountain') continue;
      const key = `${x},${y}`;
      if (!usedZone.has(key)) {
        usedZone.add(key);
        deploymentZones.push({ x, y });
        tiles[y][x].isDeploymentZone = true;
      }
    }
  }

  const enemyUnits: Record<string, UnitInstance> = {};
  const enemySquads: Squad[] = [];
  let bossSquadId: string | undefined;

  stage.enemies.forEach((spec, idx) => {
    const built = buildEnemySquadFromSpec(
      spec,
      `enemy_${stage.id}_${idx}`,
      chapter,
      difficulty,
      idx * 7 + 3
    );
    if (spec.isBoss) bossSquadId = built.squad.id;
    enemySquads.push(built.squad);
    Object.assign(enemyUnits, built.units);
  });

  // Deploy ALL eligible player squads automatically (no artificial deployment cap!)
  const deployedSquadPositions: Record<string, { x: number; y: number }> = {};
  const initialDeployed = eligiblePlayerSquads;
  initialDeployed.forEach((sq, i) => {
    const sp = deploymentZones[i % deploymentZones.length] ?? { x: 1, y: 2 + i };
    deployedSquadPositions[sq.id] = { x: sp.x, y: sp.y };
  });

  const reinforcements: ReinforcementWave[] = (stage.reinforcements ?? []).map((w) => ({
    ...w,
    triggered: false,
  }));

  // Add flank reinforcement wave on Ch.2+ Elite templates or when 'reinforcement' affix is active!
  if ((affixes.includes('reinforcement') || (battleType === 'elite' && chapter >= 2)) && reinforcements.length === 0 && enemySquads.length > 0) {
    const templateSpec = stage.enemies[Math.min(1, stage.enemies.length - 1)];
    const templateSpec2 = stage.enemies[Math.min(2, stage.enemies.length - 1)];
    const waveEnemies: CustomStageEnemySpec[] = [
      {
        ...templateSpec,
        squadName: '东翼驰援突击队',
        isBoss: false,
        aiRole: 'flank',
        mapX: stage.width - 2,
        mapY: Math.max(2, Math.floor(stage.height * 0.3)),
      },
    ];
    if (chapter >= 3 || affixes.includes('reinforcement')) {
      waveEnemies.push({
        ...templateSpec2,
        squadName: '南翼驰援重兵营',
        isBoss: false,
        aiRole: 'aggressive',
        mapX: stage.width - 2,
        mapY: Math.min(stage.height - 3, Math.floor(stage.height * 0.72)),
      });
    }
    reinforcements.push({
      turn: 3,
      announcement: '敌军精锐增援部队从侧翼驿道杀入战场！',
      triggered: false,
      enemies: waveEnemies,
    });
  }

  return {
    map: {
      id: `map_${stage.id}_${Date.now().toString(36)}`,
      title: stage.title,
      subtitle: stage.subtitle,
      act: chapter,
      chapter,
      battleType,
      nodeType: battleType === 'story' ? 'boss' : battleType,
      width: stage.width,
      height: stage.height,
      tiles,
      turn: 1,
      phase: 'deploy',
      objective: stage.objective,
      surviveTurnsTarget: stage.surviveTurnsTarget,
      bossSquadId,
      deploymentZones,
      affixes,
      reinforcements,
      enemySquads,
      enemyUnits,
      playerSquadsDeployed: initialDeployed.map((s) => s.id),
      battleLog: [
        `战前部署：${stage.title}（全军 ${initialDeployed.length} 支战团出战 · 调整阵位后点击「全军出击」）`,
      ],
      isCustomStage: true,
      customRewardGold: stage.rewardGold,
    },
    deployedSquadPositions,
  };
}

/**
 * Big-Map Procedural Battlefield Generator (10 Distinct Archetypes!)
 * Ch.1: 3-5 squads | Ch.2-6: 5-11 squads + structured squad comps + multi-wave reinforcements
 */
export function generateChapterBattle(
  step: ChapterStep,
  playerSquads: Squad[],
  difficulty: DifficultyLevel = 'standard'
): { map: TacticalMapState; deployedSquadPositions: Record<string, { x: number; y: number }> } {
  const chapter = step.chapter;
  const battleType: 'skirmish' | 'elite' | 'story' =
    step.type === 'story_battle' ? 'story' : step.type === 'elite' ? 'elite' : 'skirmish';
  const rng = new SeededRNG(step.seed);
  const affixes = step.affixes ?? [];

  // 1. Story battles ALWAYS load curated big-map story stages; Skirmish/Elite mix curated templates (40%) + procedural archetypes (60%)!
  const matchingTemplates = findStagesForChapterBattle(chapter, battleType, step.customStageId);
  if (matchingTemplates.length > 0) {
    if (battleType === 'story' || step.customStageId || rng.chance(40)) {
      const picked = rng.pick(matchingTemplates);
      return buildEncounterFromCustomStage(
        picked,
        chapter,
        battleType,
        playerSquads,
        difficulty,
        affixes
      );
    }
  }

  // 2. Procedural Big-Map Generation (10 Archetypes)
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  const width = battleType === 'story' ? 24 : battleType === 'elite' ? 20 : 16;
  const height = battleType === 'story' ? 16 : battleType === 'elite' ? 14 : 12;

  const archetype: MapArchetypeId =
    (step.archetype as MapArchetypeId) ??
    rng.pick(CHAPTER_ARCHETYPES[chapter] ?? CHAPTER_ARCHETYPES[1]);

  const baseTerrain: TerrainType = archetype === 'frozen_ridge' ? 'snow' : 'plains';
  const tiles: MapTile[][] = [];
  for (let y = 0; y < height; y++) {
    const row: MapTile[] = [];
    for (let x = 0; x < width; x++) {
      row.push({ x, y, terrain: baseTerrain });
    }
    tiles.push(row);
  }

  // Frame north & south edges with dramatic mountain ridges
  for (let x = 0; x < width; x++) {
    if (x < 2 || x >= width - 2 || rng.chance(70)) {
      tiles[0][x].terrain = 'mountain';
      tiles[height - 1][x].terrain = 'mountain';
    }
  }

  // Primary road network (2 lanes on large maps, 1 winding road on skirmish)
  const roadY1 = Math.max(2, Math.floor(height * 0.3));
  const roadY2 = Math.min(height - 3, Math.floor(height * 0.72));
  for (let x = 1; x < width - 1; x++) {
    tiles[roadY1][x].terrain = 'road';
    if (battleType !== 'skirmish' || archetype === 'river_bridges' || archetype === 'twin_forts') {
      tiles[roadY2][x].terrain = 'road';
    }
  }
  // Vertical connector roads
  const connX1 = 3;
  const connX2 = width - 4;
  for (let y = Math.min(roadY1, roadY2); y <= Math.max(roadY1, roadY2); y++) {
    tiles[y][connX1].terrain = 'road';
    tiles[y][connX2].terrain = 'road';
  }

  // Paint specific archetype landmarks
  if (archetype === 'river_bridges') {
    const riverX = Math.floor(width * 0.5);
    for (let y = 1; y < height - 1; y++) {
      tiles[y][riverX].terrain = y === roadY1 || y === roadY2 ? 'bridge' : 'water';
      if (width >= 20) {
        tiles[y][riverX + 1].terrain = y === roadY1 || y === roadY2 ? 'bridge' : 'water';
      }
    }
  } else if (archetype === 'highland_pass' || archetype === 'canyon_ambush') {
    for (let x = 4; x < width - 4; x++) {
      tiles[1][x].terrain = 'mountain';
      tiles[height - 2][x].terrain = 'mountain';
      if (tiles[2][x].terrain === baseTerrain) tiles[2][x].terrain = 'hill';
      if (tiles[height - 3][x].terrain === baseTerrain) tiles[height - 3][x].terrain = 'hill';
    }
    if (archetype === 'canyon_ambush') {
      const midX = Math.floor(width / 2);
      tiles[Math.floor(height / 2)][midX].terrain = 'ruins';
      tiles[Math.floor(height / 2)][midX - 1].terrain = 'hill';
      tiles[Math.floor(height / 2)][midX + 1].terrain = 'hill';
    }
  } else if (archetype === 'marsh_causeway') {
    for (let y = 2; y < height - 2; y++) {
      for (let x = 4; x < width - 4; x++) {
        if (tiles[y][x].terrain === baseTerrain && rng.chance(48)) {
          tiles[y][x].terrain = 'swamp';
        }
      }
    }
  } else if (archetype === 'dark_woods') {
    for (let y = 1; y < height - 1; y++) {
      for (let x = 3; x < width - 3; x++) {
        if (tiles[y][x].terrain === baseTerrain && rng.chance(42)) {
          tiles[y][x].terrain = 'forest';
        }
      }
    }
  } else if (archetype === 'siege_breach' || archetype === 'cathedral_courtyard') {
    const wallX = Math.floor(width * 0.62);
    for (let y = 1; y < height - 1; y++) {
      if (y !== roadY1 && y !== roadY2 && y !== Math.floor(height / 2)) {
        tiles[y][wallX].terrain = archetype === 'siege_breach' ? 'mountain' : 'ruins';
      } else {
        tiles[y][wallX].terrain = 'road';
      }
    }
    tiles[roadY1][wallX + 1].terrain = 'fort';
    tiles[roadY2][wallX + 1].terrain = 'fort';
  } else if (archetype === 'frozen_ridge') {
    for (let y = 1; y < height - 1; y++) {
      for (let x = 4; x < width - 4; x++) {
        if (tiles[y][x].terrain === 'snow' && rng.chance(24)) {
          tiles[y][x].terrain = rng.chance(55) ? 'hill' : 'forest';
        }
      }
    }
  }

  // Scatter complementary tactical cover
  for (let y = 1; y < height - 1; y++) {
    for (let x = 3; x < width - 3; x++) {
      if (tiles[y][x].terrain !== baseTerrain) continue;
      const roll = rng.next();
      if (roll < 0.14) tiles[y][x].terrain = 'forest';
      else if (roll < 0.22) tiles[y][x].terrain = 'hill';
      else if (roll < 0.28) tiles[y][x].terrain = 'ruins';
    }
  }

  // Place 2-3 capturable Villages & 2 Strategic Forts!
  const villageCount = battleType === 'skirmish' ? 2 : 3;
  for (let v = 0; v < villageCount; v++) {
    const vx = rng.int(4, width - 5);
    const vy = v % 2 === 0 ? rng.int(1, Math.floor(height / 2) - 1) : rng.int(Math.floor(height / 2) + 1, height - 2);
    if (tiles[vy][vx].terrain !== 'water' && tiles[vy][vx].terrain !== 'mountain') {
      tiles[vy][vx].terrain = 'village';
      tiles[vy][vx].owner = 'neutral';
      tiles[vy][vx].captureGold = 45 + chapter * 10;
    }
  }
  const fortX1 = Math.floor(width * 0.62);
  const fortY1 = roadY1;
  if (tiles[fortY1][fortX1].terrain !== 'water' && tiles[fortY1][fortX1].terrain !== 'mountain') {
    tiles[fortY1][fortX1].terrain = 'fort';
    tiles[fortY1][fortX1].owner = 'enemy';
  }
  if (battleType !== 'skirmish') {
    const fortY2 = roadY2;
    if (tiles[fortY2][fortX1].terrain !== 'water' && tiles[fortY2][fortX1].terrain !== 'mountain') {
      tiles[fortY2][fortX1].terrain = 'fort';
      tiles[fortY2][fortX1].owner = 'enemy';
    }
  }

  // Player Deployment Zones (West edge, x=1..4, enough slots for all player squads!)
  const eligiblePlayerSquads = playerSquads.filter((s) => s.unitIds.length > 0);
  const minZones = Math.max(10, eligiblePlayerSquads.length + 2);
  const deploymentZones: Array<{ x: number; y: number }> = [];
  const usedZone = new Set<string>();
  for (let x = 1; x <= 4 && deploymentZones.length < minZones; x++) {
    for (let y = 1; y < height - 1 && deploymentZones.length < minZones; y++) {
      const t = tiles[y][x].terrain;
      if (t === 'water' || t === 'mountain') continue;
      if ((x + y) % 2 === 0 || deploymentZones.length < minZones) {
        const key = `${x},${y}`;
        if (!usedZone.has(key)) {
          usedZone.add(key);
          deploymentZones.push({ x, y });
          tiles[y][x].isDeploymentZone = true;
        }
      }
    }
  }

  // Strict 6-Chapter Enemy Tier & Level Scaling
  const maxTier: 1 | 2 | 3 =
    chapter >= 6
      ? 3
      : chapter === 5
      ? battleType === 'story' || (difficulty === 'nightmare' && step.index >= 5)
        ? 3
        : 2
      : chapter === 4
      ? 2
      : chapter === 3
      ? battleType === 'story' || (difficulty !== 'standard' && step.index >= 5)
        ? 2
        : 1
      : 1;

  const baseLevel =
    chapter === 1
      ? Math.min(7, 1 + Math.floor(step.index * 0.75))
      : chapter === 2
      ? Math.min(15, 8 + Math.floor(step.index * 0.85))
      : chapter === 3
      ? Math.min(19, 14 + Math.floor(step.index * 0.8))
      : chapter === 4
      ? Math.min(14, 5 + Math.floor(step.index * 1.1))
      : chapter === 5
      ? Math.min(19, 12 + Math.floor(step.index * 1.0))
      : Math.min(16, 6 + Math.floor(step.index * 1.2));
  const enemyLevel = Math.max(1, Math.min(20, baseLevel + cfg.levelOffset));

  const allClasses = classRegistry.getAll();
  const buildPool = (roles: ClassDef['role'][]) => {
    const matching = allClasses.filter(
      (c) => roles.includes(c.role) && c.tier <= maxTier && !c.tags.includes('boss')
    );
    const highTier = matching.filter((c) => c.tier === maxTier);
    const preferred = highTier.length > 0 ? highTier : matching;
    const exclusive = preferred.filter((c) => c.enemyOnly);
    const shared = preferred.filter((c) => !c.enemyOnly);
    return { exclusive, shared, all: preferred };
  };
  const vanguardPools = buildPool(['vanguard']);
  const strikerCavPools = buildPool(['striker', 'cavalry']);
  const frontPools = buildPool(['vanguard', 'striker', 'cavalry']);
  const dpsBackPools = buildPool(['ranged', 'arcane']);
  const supportPools = buildPool(['support']);
  const backPools = buildPool(['ranged', 'arcane', 'support']);
  const pickFromPool = (pools: ReturnType<typeof buildPool>): ClassDef => {
    if (pools.exclusive.length > 0 && (pools.shared.length === 0 || rng.chance(72))) {
      return rng.pick(pools.exclusive);
    }
    if (pools.shared.length > 0) return rng.pick(pools.shared);
    return rng.pick(pools.all.length > 0 ? pools.all : allClasses);
  };

  // Multi-Squad Enemy Counts — Primary Mid-to-Late Game Difficulty Lever!
  // Ch.1 stays smooth (3-4 skirmish / 5 elite); Ch.2-6 scale into sweeping multi-squad battles!
  const nightmareBonus = difficulty === 'nightmare' ? 1 : 0;
  const skirmishByChapter: Record<number, number> = {
    1: step.index === 0 ? 3 : 4,
    2: 5,
    3: 6,
    4: 7,
    5: 8,
    6: 9,
  };
  const eliteByChapter: Record<number, number> = {
    1: 5,
    2: 7,
    3: 8,
    4: 9,
    5: 10,
    6: 11,
  };
  const squadCount =
    (battleType === 'elite'
      ? eliteByChapter[chapter] ?? 9
      : skirmishByChapter[chapter] ?? 7) + nightmareBonus;

  // Synchronized Squad Size Cap (2-4 in Ch.1 -> 4-5 in Ch.3-4 -> 5-6 in Ch.5-6)
  const unitCountForSquad = (sIdx: number): number => {
    if (chapter === 1) {
      if (step.index === 0) return sIdx === 0 ? 3 : 2;
      return Math.min(4, (battleType === 'elite' ? 3 : 2) + (sIdx < 2 ? 1 : 0));
    }
    if (chapter === 2) return Math.min(4, 3 + (sIdx < 3 || battleType === 'elite' ? 1 : 0));
    if (chapter === 3) return Math.min(5, 4 + (battleType === 'elite' || sIdx < 2 ? 1 : 0));
    if (chapter === 4) return Math.min(5, 4 + (sIdx < 4 || battleType === 'elite' ? 1 : 0));
    return Math.min(6, 5 + (battleType === 'elite' || sIdx < 3 ? 1 : 0));
  };

  const enemySquads: Squad[] = [];
  const enemyUnits: Record<string, UnitInstance> = {};
  const occupiedEnemyPos = new Set<string>();
  const squadTitles = [
    '灰烬劫掠团',
    '白骨盾卫营',
    '黑鸦斥候队',
    '血月秘术营',
    '荒原狙杀连',
    '铁冠处刑营',
    '深渊重骑团',
    '猩红禁卫营',
    '永夜伏击队',
  ];
  const aiRoles: SquadAiRole[] = ['guard', 'aggressive', 'flank', 'aggressive', 'guard', 'flank', 'aggressive', 'flank', 'guard'];

  for (let s = 0; s < squadCount; s++) {
    const count = unitCountForSquad(s);
    const sqUnits: UnitInstance[] = [];
    const usedCells = new Set<string>();

    const placeSlot = (preferredCols: GridCol[], pools: ReturnType<typeof buildPool>) => {
      const effectivePool = pools.all.length > 0 ? pools : frontPools;
      const cls = pickFromPool(effectivePool);
      const raw = createUnitInstance(cls.id, enemyLevel, {
        faction: 'enemy',
        seedIndex: rng.int(1, 300) + s * 13,
      });
      const scaled = applyDifficultyScalingToEnemyUnit(raw, difficulty, chapter);
      for (const c of preferredCols) {
        for (const r of [1, 0, 2] as GridRow[]) {
          const key = `${r},${c}`;
          if (!usedCells.has(key)) {
            usedCells.add(key);
            scaled.row = r;
            scaled.col = c;
            sqUnits.push(scaled);
            enemyUnits[scaled.id] = scaled;
            return;
          }
        }
      }
    };

    const frontNum = Math.ceil(count / 2);
    const backNum = count - frontNum;
    // Structured Enemy Squads from Ch.2+: guaranteed vanguard tank + striker/cavalry + healer/support + ranged/mage!
    if (chapter >= 2 && count >= 3) {
      placeSlot([2, 1], vanguardPools.all.length > 0 ? vanguardPools : frontPools);
      for (let f = 1; f < frontNum; f++) {
        placeSlot([2, 1], f === 1 && strikerCavPools.all.length > 0 ? strikerCavPools : frontPools);
      }
      if (backNum >= 2 && supportPools.all.length > 0) {
        placeSlot([0, 1], supportPools);
        for (let b = 1; b < backNum; b++) {
          placeSlot([0, 1], dpsBackPools.all.length > 0 ? dpsBackPools : backPools);
        }
      } else {
        for (let b = 0; b < backNum; b++) {
          placeSlot([0, 1], backPools);
        }
      }
    } else {
      for (let f = 0; f < frontNum; f++) placeSlot([2, 1], frontPools);
      for (let b = 0; b < backNum; b++) placeSlot([0, 1], backPools);
    }

    let ex = width - 2;
    let ey = Math.floor(height / 2);
    for (let tries = 0; tries < 80; tries++) {
      const cx = rng.int(Math.floor(width * 0.44), width - 2);
      const cy = rng.int(1, height - 2);
      const t = tiles[cy][cx].terrain;
      if (t !== 'water' && t !== 'mountain' && !occupiedEnemyPos.has(`${cx},${cy}`)) {
        ex = cx;
        ey = cy;
        break;
      }
    }
    occupiedEnemyPos.add(`${ex},${ey}`);

    enemySquads.push({
      id: `esquad_${step.id}_${s}`,
      name: `${squadTitles[(s + chapter) % squadTitles.length]} ${s + 1}号`,
      faction: 'enemy',
      leaderUnitId: sqUnits[0]?.id ?? '',
      unitIds: sqUnits.map((u) => u.id),
      mapX: ex,
      mapY: ey,
      homeX: ex,
      homeY: ey,
      aiRole: aiRoles[s % aiRoles.length],
      hasMoved: false,
      hasActed: false,
      morale: 100,
      bannerColor: battleType === 'elite' ? '#6b1d1d' : '#4a1d1d',
    });
  }

  // Mid-to-Late Game Tactical Reinforcements (Ch.2+ Elites & late Skirmishes, plus Elite 'reinforcement' affix)
  const reinforcements: ReinforcementWave[] = [];
  const makeReinfFromSquad = (
    srcSquad: Squad,
    squadName: string,
    aiRole: SquadAiRole,
    mapX: number,
    mapY: number
  ): CustomStageEnemySpec => ({
    squadName,
    aiRole,
    mapX,
    mapY,
    units: srcSquad.unitIds.map((uid) => {
      const u = enemyUnits[uid];
      return {
        classId: u.classId,
        level: enemyLevel,
        row: (u.row ?? 1) as GridRow,
        col: (u.col ?? 2) as GridCol,
      };
    }),
  });

  if (enemySquads.length > 0) {
    const sampleA = enemySquads[enemySquads.length - 1];
    const sampleB = enemySquads[Math.max(0, enemySquads.length - 2)];
    if (battleType === 'elite' && chapter >= 2) {
      const wave1Enemies: CustomStageEnemySpec[] = [
        makeReinfFromSquad(sampleA, '东翼驰援突击营', 'flank', width - 2, roadY1),
      ];
      if (chapter >= 3 || affixes.includes('reinforcement')) {
        wave1Enemies.push(
          makeReinfFromSquad(sampleB, '南翼驰援重兵营', 'aggressive', width - 2, roadY2)
        );
      }
      reinforcements.push({
        turn: 3,
        announcement: '敌军预备队从东侧驿道驰援合围！',
        triggered: false,
        enemies: wave1Enemies,
      });
      if (chapter >= 5) {
        reinforcements.push({
          turn: 5,
          announcement: '第二波血月精锐增援杀入战场！',
          triggered: false,
          enemies: [
            makeReinfFromSquad(sampleA, '二波增援铁骑团', 'flank', width - 2, Math.floor(height / 2)),
          ],
        });
      }
    } else if (affixes.includes('reinforcement')) {
      reinforcements.push({
        turn: 3,
        announcement: '精英词缀【后备增援】触发：敌军增援部队从东侧驿道驰援！',
        triggered: false,
        enemies: [makeReinfFromSquad(sampleA, '精英增援突击营', 'flank', width - 2, roadY1)],
      });
    } else if (battleType === 'skirmish' && chapter >= 2 && step.index >= 5) {
      reinforcements.push({
        turn: 3,
        announcement: '敌军巡逻援兵闻讯从东道赶来增援！',
        triggered: false,
        enemies: [makeReinfFromSquad(sampleA, '东道驰援巡逻队', 'flank', width - 2, roadY1)],
      });
    }
  }

  // Deploy ALL eligible non-empty player squads automatically
  const initialDeployed = eligiblePlayerSquads;
  const deployedSquadPositions: Record<string, { x: number; y: number }> = {};
  initialDeployed.forEach((sq, i) => {
    const sp = deploymentZones[i % deploymentZones.length] ?? { x: 1, y: 2 + i };
    deployedSquadPositions[sq.id] = { x: sp.x, y: sp.y };
  });

  return {
    map: {
      id: `map_${step.id}_${step.seed}`,
      title: step.title,
      subtitle: `${MAP_ARCHETYPE_LABELS[archetype]}（${width}×${height}）· ${
        affixes.length > 0
          ? `精英词缀：${affixes.map((a) => ELITE_AFFIX_METADATA[a].name).join(' / ')}`
          : '全歼敌军即可获胜，占领村庄可获军费与疗伤补给'
      }`,
      act: chapter,
      chapter,
      battleType,
      nodeType: battleType === 'story' ? 'boss' : battleType,
      width,
      height,
      tiles,
      turn: 1,
      phase: 'deploy',
      objective: 'rout',
      deploymentZones,
      affixes,
      reinforcements,
      enemySquads,
      enemyUnits,
      playerSquadsDeployed: initialDeployed.map((s) => s.id),
      battleLog: [
        `战前部署：${step.title}（${cfg.name} · 全军 ${initialDeployed.length} 队出战 · 敌军 ${enemySquads.length} 队${reinforcements.length > 0 ? ' + 增援' : ''}）`,
      ],
      isCustomStage: false,
    },
    deployedSquadPositions,
  };
}

function pickWeightedRelicIds(
  rng: SeededRNG,
  chapter: number,
  isHigh: boolean,
  ownedRelicIds: readonly string[],
  count = 3
): string[] {
  const avail = relicRegistry.getAll().filter((r) => !ownedRelicIds.includes(r.id));
  if (avail.length === 0) return [];

  const weights: Record<'common' | 'rare' | 'legendary', number> =
    chapter >= 5
      ? isHigh
        ? { common: 0, rare: 35, legendary: 65 }
        : { common: 5, rare: 45, legendary: 50 }
      : chapter >= 4
      ? isHigh
        ? { common: 5, rare: 45, legendary: 50 }
        : { common: 15, rare: 50, legendary: 35 }
      : chapter === 3
      ? isHigh
        ? { common: 10, rare: 55, legendary: 35 }
        : { common: 30, rare: 55, legendary: 15 }
      : chapter === 2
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

export function generateChapterVictoryReward(
  step: ChapterStep,
  ownedRelicIds: readonly string[],
  difficulty: DifficultyLevel = 'standard',
  playerMaxTier: 1 | 2 | 3 = 1,
  customRewardGold?: number
): VictoryReward {
  const rng = new SeededRNG(step.seed + 4242);
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  const chapter = step.chapter;
  const isStory = step.type === 'story_battle';
  const isElite = step.type === 'elite';

  const baseGold =
    customRewardGold ??
    (isStory ? 220 + chapter * 75 : isElite ? 150 + chapter * 45 : 90 + chapter * 30);
  const gold = Math.round(baseGold * cfg.goldMult);

  // Calibrated for 6 battles/chapter across 6 chapters (36 battles total):
  // - Ch.1..Ch.3 pre-Story (~17 battles) -> T1 Lv.20 (Promote to T2!)
  // - Ch.4 Story (~7 battles as T2) -> T2 Lv.10-12 ("2阶半"!)
  // - Ch.5 pre-Story (~12 battles as T2) -> T2 Lv.20 (Promote to T3!)
  // - Ch.6 Final Story -> T3 Lv.12-16
  const xpPerUnit =
    (isStory ? 185 : isElite ? 150 : 120) + (chapter - 1) * 32;

  const unlockTier3 =
    playerMaxTier >= 3 || chapter >= 6 || (chapter === 5 && step.index >= 6);
  const unlockTier2 =
    unlockTier3 ||
    playerMaxTier >= 2 ||
    chapter >= 4 ||
    (chapter === 3 && step.index >= 6);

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
    pickUnique(chapter >= 6 || isStory ? t3 : t2);
    pickUnique(t2.length > 0 ? t2 : t3);
  } else if (unlockTier2) {
    pickUnique(t2);
    pickUnique(chapter >= 4 || isStory ? t2 : t1);
    pickUnique(chapter >= 5 ? t2 : t1);
  } else {
    for (let i = 0; i < 3; i++) pickUnique(t1);
  }

  const recruitChoices = pickedClasses.map((cls, i) => {
    const startLvl =
      cls.tier === 3
        ? Math.min(12, Math.max(1, (chapter - 5) * 4 + Math.floor(step.index / 2)))
        : cls.tier === 2
        ? Math.min(16, Math.max(1, (chapter - 3) * 6 + Math.floor(step.index * 0.8)))
        : Math.min(18, Math.max(1, (chapter - 1) * 6 + Math.floor(step.index * 0.8) + 1));
    return createUnitInstance(cls.id, startLvl, {
      faction: 'player',
      seedIndex: rng.int(1, 200) + i,
    });
  });

  // Drop relics on Elite, Story Battles, and late-chapter skirmish #4 (index === 6)
  let relicChoices: string[] = [];
  if (isElite || isStory || step.index === 6) {
    relicChoices = pickWeightedRelicIds(rng, chapter, isElite || isStory, ownedRelicIds, 3);
  }

  return {
    gold,
    xpPerUnit,
    recruitChoices,
    relicChoices,
    claimedRecruit: false,
    claimedRelic: relicChoices.length === 0,
    isActBoss: isStory,
  };
}

export function generateShopOffers(
  chapter: number,
  seed: number,
  ownedRelicIds: readonly string[],
  stepIndex = 2,
  playerMaxTier: 1 | 2 | 3 = 1
): ShopOffer[] {
  const rng = new SeededRNG(seed + 888);
  const offers: ShopOffer[] = [];

  const unlockTier3 = playerMaxTier >= 3 || chapter >= 6 || (chapter === 5 && stepIndex >= 6);
  const unlockTier2 = unlockTier3 || playerMaxTier >= 2 || chapter >= 4 || (chapter === 3 && stepIndex >= 6);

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
    pickUnique(chapter >= 6 ? t3 : t2);
    pickUnique(t2);
  } else if (unlockTier2) {
    pickUnique(t2);
    pickUnique(chapter >= 4 ? t2 : t1);
    pickUnique(chapter >= 5 ? t2 : t1);
  } else {
    for (let i = 0; i < 3; i++) pickUnique(t1);
  }

  pickedClasses.forEach((cls, idx) => {
    const startLvl =
      cls.tier === 3
        ? Math.min(12, Math.max(1, (chapter - 5) * 4 + Math.floor(stepIndex / 2)))
        : cls.tier === 2
        ? Math.min(16, Math.max(1, (chapter - 3) * 6 + Math.floor(stepIndex * 0.8)))
        : Math.min(18, Math.max(1, (chapter - 1) * 6 + Math.floor(stepIndex * 0.8) + 1));
    const unit = createUnitInstance(cls.id, startLvl, {
      faction: 'player',
      seedIndex: rng.int(1, 500) + idx,
    });
    offers.push({
      id: `shop_unit_${idx}`,
      kind: 'unit',
      price: cls.recruitCost + (chapter - 1) * 8,
      purchased: false,
      unit,
    });
  });

  // 3 Relic offers (replacing legacy leadership/deploy_cap slot with an extra Relic!)
  const relicIdsPicked = pickWeightedRelicIds(rng, chapter, stepIndex >= 7, ownedRelicIds, 3);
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

  return offers;
}

export function getAliveSquadCount(
  squads: Squad[],
  unitsById: Record<string, UnitInstance>
): number {
  return squads.filter((sq) => getSquadHpSummary(sq, unitsById).aliveCount > 0).length;
}
