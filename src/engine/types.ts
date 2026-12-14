// ============================================================================
// Pure TypeScript Core Types (Zero React / Zero PixiJS Dependencies)
// ============================================================================

export type Faction = 'player' | 'enemy';

export type DifficultyLevel = 'standard' | 'hardcore' | 'nightmare';

export type UnitGender = 'male' | 'female' | 'unknown';

export type GridRow = 0 | 1 | 2; // 0 = Top, 1 = Mid, 2 = Bottom
export type GridCol = 0 | 1 | 2; // Relative: 0 = Backline, 1 = Midline, 2 = Frontline

export type UnitRole = 'vanguard' | 'striker' | 'ranged' | 'arcane' | 'support' | 'cavalry';

export type UnitTag =
  | 'armored'
  | 'infantry'
  | 'cavalry'
  | 'ranged'
  | 'caster'
  | 'holy'
  | 'undead'
  | 'boss';

export type StatusId =
  | 'burn'
  | 'bleed'
  | 'poison'
  | 'stun'
  | 'guard_up'
  | 'might'
  | 'haste'
  | 'weakened'
  | 'sundered'
  | 'cursed'
  | 'regen';

export interface BaseStats {
  maxHp: number;
  atk: number;
  mag: number;
  def: number;
  res: number;
  spd: number;
  leadership: number; // 队长统御力：担任队长时决定本小队基础统御上限
  crit: number; // 0-100
  acc: number;  // 0-100
  eva: number;  // 0-100
  ap: number;   // Active Points per battle
  pp: number;   // Passive/Reaction Points per battle
}

export interface StatGrowth {
  maxHp: number;
  atk: number;
  mag: number;
  def: number;
  res: number;
  spd: number;
  leadership: number;
}

export interface HeraldrySpec {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  emblem:
    | 'shield'
    | 'sword'
    | 'halberd'
    | 'bow'
    | 'flame'
    | 'cross'
    | 'lance'
    | 'skull'
    | 'crown'
    | 'hex';
  romanTier: 'I' | 'II' | 'III';
}

export interface ClassDef {
  id: string;
  name: string;
  englishName: string;
  title: string;
  description: string;
  tier: 1 | 2 | 3;
  role: UnitRole;
  tags: UnitTag[];
  leadershipCost: number;
  recruitCost: number;
  promoteCost?: number;
  moveRange: number;
  attackRange: { min: number; max: number };
  baseStats: BaseStats;
  growth: StatGrowth;
  maxSkillSlots: number;
  defaultSkills: string[];
  promotionTargets: string[];
  /** Asset path for player idle portrait (512x768 transparent PNG, facing right) */
  portraitIdle: string;
  /** Optional asset path for player attack portrait (512x768 transparent PNG, facing right) */
  portraitAttack?: string;
  /** Dedicated enemy-side idle portrait path (never shares player PNG file) */
  portraitEnemyIdle: string;
  /** Optional dedicated enemy-side attack portrait path */
  portraitEnemyAttack?: string;
  /** Procedural realistic metallic standee fallback configuration */
  heraldry: HeraldrySpec;
  enemyOnly?: boolean;
}

// ============================================================================
// Data-Driven Effect Primitive Skill System
// ============================================================================

export type SkillTrigger =
  | 'on_turn'
  | 'on_battle_start'
  | 'on_ally_attacked'
  | 'on_after_ally_attack'
  | 'on_self_hit'
  | 'on_ally_damaged'
  | 'on_round_end';

export type TargetPattern =
  | 'front_first_single'
  | 'any_single_lowest_hp'
  | 'any_single_highest_atk'
  | 'back_row_first'
  | 'front_row'
  | 'back_row'
  | 'pierce_row'
  | 'cross'
  | 'all'
  | 'trigger_subject'
  | 'self';

export interface TargetRule {
  faction: 'enemy' | 'ally' | 'self';
  pattern: TargetPattern;
  maxTargets?: number;
}

export type SkillCondition =
  | { type: 'hp_below_pct'; pct: number; subject?: 'self' | 'target' }
  | { type: 'hp_above_pct'; pct: number; subject?: 'self' | 'target' }
  | { type: 'in_columns'; columns: GridCol[] }
  | { type: 'target_has_status'; statusId: StatusId }
  | { type: 'self_has_status'; statusId: StatusId }
  | { type: 'target_has_tag'; tag: UnitTag }
  | { type: 'is_not_self' }
  | { type: 'attack_is_damage_type'; damageType: 'physical' | 'magical' };

export type EffectPrimitive =
  | {
      type: 'damage';
      scalingStat: 'atk' | 'mag' | 'def';
      power: number; // multiplier e.g. 1.0 = 100%
      damageType: 'physical' | 'magical' | 'true';
      hits?: number;
      ignoreDefPct?: number; // 0..1
      bonusVsStatus?: { statusId: StatusId; mult: number };
      bonusVsTag?: { tag: UnitTag; mult: number };
      lifestealPct?: number; // 0..1
      canCrit?: boolean;
      guaranteedHit?: boolean;
    }
  | {
      type: 'heal';
      scalingStat: 'mag' | 'maxHp' | 'atk';
      power: number;
    }
  | {
      type: 'apply_status';
      statusId: StatusId;
      duration: number;
      chance?: number; // 0..100, default 100
      targetSelf?: boolean;
    }
  | {
      type: 'cleanse';
      count: number;
    }
  | {
      type: 'modify_points';
      pointType: 'AP' | 'PP';
      delta: number;
      targetSelf?: boolean;
    }
  | {
      type: 'guard_intercept';
      damageReductionPct: number; // 0..1
      grantStatus?: { statusId: StatusId; duration: number };
    }
  | {
      type: 'shield';
      scalingStat: 'def' | 'mag' | 'maxHp';
      power: number;
    };

export type VfxStyle =
  | 'melee_slash'
  | 'heavy_cleave'
  | 'pierce_thrust'
  | 'arrow_shot'
  | 'arrow_volley'
  | 'fire_orb'
  | 'dark_hex'
  | 'holy_light'
  | 'shield_guard'
  | 'warcry_aura';

export interface SkillVfxSpec {
  style: VfxStyle;
  color: string;
  secondaryColor?: string;
  lunge?: boolean;
  hitStopMs?: number;
  shakeIntensity?: number;
}

export interface SkillDef {
  id: string;
  name: string;
  englishName: string;
  description: string;
  kind: 'active' | 'passive';
  trigger: SkillTrigger;
  costType: 'AP' | 'PP';
  cost: number;
  priority: number;
  conditions?: SkillCondition[];
  targetRule: TargetRule;
  vfx: SkillVfxSpec;
  effects: EffectPrimitive[];
}

// ============================================================================
// Runtime Units, Squads, Relics
// ============================================================================

export interface UnitInstance {
  id: string;
  name: string;
  gender?: UnitGender;
  bio?: string;
  classId: string;
  level: number;
  xp: number;
  currentHp: number;
  maxHp: number;
  /** Position inside squad 3x3 grid; undefined if in barracks reserve */
  row?: GridRow;
  col?: GridCol;
  skillIds: string[];
  /** Permanent bonus stats (includes stats inherited from previous class tiers upon promotion) */
  bonusStats?: Partial<BaseStats>;
  /** Career lineage of previous class IDs */
  promotionHistory?: string[];
  /** True for the 8 core Iron Oath protagonists (higher stats & commander leadership) */
  isProtagonist?: boolean;
}

export type SquadAiRole = 'aggressive' | 'guard' | 'flank' | 'boss';

export type EliteAffixId =
  | 'frenzy'
  | 'iron_wall'
  | 'regeneration'
  | 'swift'
  | 'reinforcement';

export interface Squad {
  id: string;
  name: string;
  faction: Faction;
  leaderUnitId: string;
  unitIds: string[];
  maxLeadership: number;
  /** Position on tactical map */
  mapX: number;
  mapY: number;
  hasMoved: boolean;
  hasActed: boolean;
  morale: number; // 0..100
  bannerColor: string;
  /** Enemy AI behavioral role */
  aiRole?: SquadAiRole;
  homeX?: number;
  homeY?: number;
}

export interface RelicDef {
  id: string;
  name: string;
  englishName: string;
  description: string;
  rarity: 'common' | 'rare' | 'legendary';
  icon: 'banner' | 'chalice' | 'anvil' | 'lantern' | 'crown' | 'dagger' | 'tome' | 'shield';
  modifiers: {
    statBonus?: Partial<BaseStats>;
    leadershipBonus?: number;
    goldBonusPct?: number;
    healAfterBattlePct?: number;
    startingStatus?: { statusId: StatusId; duration: number; roleFilter?: UnitRole };
    damageBonusPct?: number;
    moveRangeBonus?: number;
    attackRangeBonus?: number;
    xpBonusPct?: number;
  };
}

// ============================================================================
// Auto-Battle Simulation Timeline & Events (Unicorn Overlord Presentation)
// ============================================================================

export interface CombatStatusInstance {
  id: StatusId;
  duration: number;
}

export interface CombatUnitSnapshot {
  unitId: string;
  name: string;
  classId: string;
  faction: Faction;
  row: GridRow;
  col: GridCol;
  level: number;
  hp: number;
  maxHp: number;
  shield: number;
  ap: number;
  maxAp: number;
  pp: number;
  maxPp: number;
  stats: BaseStats;
  alive: boolean;
  statuses: CombatStatusInstance[];
}

export type CombatEvent =
  | {
      type: 'battle_start';
      attackerSquadName: string;
      defenderSquadName: string;
      backgroundId: string;
    }
  | {
      type: 'round_start';
      round: number;
    }
  | {
      type: 'skill_activate';
      actorId: string;
      skillId: string;
      skillName: string;
      kind: 'active' | 'passive';
      costType: 'AP' | 'PP';
      cost: number;
      targetIds: string[];
      vfx: SkillVfxSpec;
      actorApAfter: number;
      actorPpAfter: number;
    }
  | {
      type: 'guard_intercept';
      guardianId: string;
      protectedId: string;
      skillName: string;
      damageReductionPct: number;
      guardianPpAfter: number;
    }
  | {
      type: 'damage';
      attackerId: string;
      targetId: string;
      amount: number;
      shieldAbsorbed: number;
      damageType: 'physical' | 'magical' | 'true';
      isCrit: boolean;
      isMiss: boolean;
      isGuarded: boolean;
      targetHpAfter: number;
      targetMaxHp: number;
      targetShieldAfter: number;
    }
  | {
      type: 'heal';
      sourceId: string;
      targetId: string;
      amount: number;
      targetHpAfter: number;
      targetMaxHp: number;
    }
  | {
      type: 'shield_gain';
      sourceId: string;
      targetId: string;
      amount: number;
      targetShieldAfter: number;
    }
  | {
      type: 'status_apply';
      sourceId: string;
      targetId: string;
      statusId: StatusId;
      duration: number;
    }
  | {
      type: 'status_tick';
      targetId: string;
      statusId: StatusId;
      deltaHp: number;
      targetHpAfter: number;
    }
  | {
      type: 'points_change';
      targetId: string;
      pointType: 'AP' | 'PP';
      delta: number;
      valueAfter: number;
    }
  | {
      type: 'unit_death';
      unitId: string;
      killerId?: string;
    }
  | {
      type: 'battle_end';
      winner: Faction | 'draw';
      attackerTotalDamage: number;
      defenderTotalDamage: number;
      rounds: number;
    };

export interface BattleResult {
  seed: number;
  attackerSquadId: string;
  defenderSquadId: string;
  backgroundId: string;
  initialUnits: CombatUnitSnapshot[];
  finalUnits: CombatUnitSnapshot[];
  events: CombatEvent[];
  winner: Faction | 'draw';
  attackerTotalDamage: number;
  defenderTotalDamage: number;
  attackerCasualties: number;
  defenderCasualties: number;
  xpEarned: number;
}

export interface CombatForecast {
  attackerExpectedDmg: number;
  defenderExpectedDmg: number;
  attackerExpectedLosses: number;
  defenderExpectedLosses: number;
  attackerRemainingHpPct: number;
  defenderRemainingHpPct: number;
  predictedWinner: Faction | 'draw';
}

// ============================================================================
// Tactical SRPG Map & Optional Custom Stage System
// ============================================================================

export type TerrainType =
  | 'plains'
  | 'forest'
  | 'hill'
  | 'road'
  | 'ruins'
  | 'fort'
  | 'water'
  | 'mountain'
  | 'bridge'
  | 'village'
  | 'stronghold'
  | 'swamp'
  | 'snow';

export interface TerrainDef {
  type: TerrainType;
  name: string;
  moveCost: number; // >= 99 means impassable
  defBonus: number;
  evaBonus: number;
  healPctPerTurn: number;
  backgroundId: string;
  capturable?: boolean;
}

export interface MapTile {
  x: number;
  y: number;
  terrain: TerrainType;
  isObjective?: boolean;
  owner?: Faction | 'neutral';
  captureGold?: number;
  isDeploymentZone?: boolean;
}

export type TacticalObjective =
  | 'rout'
  | 'defeat_boss'
  | 'capture_stronghold'
  | 'survive_turns';

export interface ReinforcementWave {
  turn: number;
  announcement: string;
  triggered?: boolean;
  enemies: CustomStageEnemySpec[];
}

export interface TacticalMapState {
  id: string;
  title: string;
  subtitle: string;
  act: number;
  chapter: number;
  battleType: 'skirmish' | 'elite' | 'story';
  nodeType: CampaignNodeType;
  width: number;
  height: number;
  tiles: MapTile[][]; // [y][x]
  turn: number;
  phase: 'deploy' | 'player' | 'enemy';
  objective: TacticalObjective;
  surviveTurnsTarget?: number;
  bossSquadId?: string;
  deploymentCap: number;
  deploymentZones: Array<{ x: number; y: number }>;
  affixes: EliteAffixId[];
  reinforcements: ReinforcementWave[];
  enemySquads: Squad[];
  enemyUnits: Record<string, UnitInstance>;
  playerSquadsDeployed: string[];
  battleLog: string[];
  isCustomStage?: boolean;
  customRewardGold?: number;
}

export interface CustomStageEnemySpec {
  squadName: string;
  isBoss?: boolean;
  aiRole?: SquadAiRole;
  mapX: number;
  mapY: number;
  units: Array<{
    classId: string;
    name?: string;
    level: number;
    row: GridRow;
    col: GridCol;
  }>;
}

export interface CustomStageDef {
  id: string;
  title: string;
  subtitle: string;
  /** Chapter 1..6 (alias of legacy act) */
  act?: number;
  chapter?: number;
  /** Target battle slots in fixed story mode */
  battleTypes?: Array<'skirmish' | 'elite' | 'story'>;
  /** Legacy layer bindings kept for automatic workshop migration */
  layers?: number[];
  nodeTypes?: CampaignNodeType[];
  width: number;
  height: number;
  objective: TacticalObjective;
  surviveTurnsTarget?: number;
  deploymentCap?: number;
  /** ASCII legend: . plains, F forest, H hill, R road, U ruins, C fort, W water, M mountain, B bridge, V village, K stronghold, S swamp, I snow */
  layout: string[];
  playerSpawns: Array<{ x: number; y: number }>;
  enemies: CustomStageEnemySpec[];
  reinforcements?: ReinforcementWave[];
  rewardGold: number;
}

// ============================================================================
// Fixed Story Chapter Campaign Structure (6 Chapters × 9 Steps)
// ============================================================================

export type CampaignNodeType =
  | 'skirmish'
  | 'elite'
  | 'camp'
  | 'merchant'
  | 'shrine'
  | 'boss';

export type ChapterStepType =
  | 'skirmish'
  | 'interlude_choice'
  | 'elite'
  | 'shrine'
  | 'interlude_full'
  | 'story_battle';

export interface ChapterStep {
  id: string;
  index: number; // 0..8
  chapter: number; // 1..6
  type: ChapterStepType;
  title: string;
  subtitle: string;
  cleared: boolean;
  seed: number;
  affixes?: EliteAffixId[];
  archetype?: string;
  customStageId?: string;
}

export interface ChapterCampaignState {
  chapter: number; // 1..6
  chapterName: string;
  chapterSubtitle: string;
  steps: ChapterStep[];
  currentStepIndex: number; // 0..8
}

export interface CampaignNode {
  id: string;
  act: number;
  layer: number;
  lane: number;
  type: CampaignNodeType;
  title: string;
  connections: string[];
  cleared: boolean;
  customStageId?: string;
  seed: number;
}

export interface CampaignActMap {
  act: number;
  actName: string;
  nodes: CampaignNode[];
  currentNodeId: string | null;
}

export interface ShopOffer {
  id: string;
  kind: 'unit' | 'relic' | 'leadership' | 'deploy_cap';
  price: number;
  purchased: boolean;
  unit?: UnitInstance;
  relicId?: string;
  leadershipAmount?: number;
  deployCapAmount?: number;
}

export interface StoryBeat {
  speakerName: string;
  speakerTitle?: string;
  classId?: string;
  text: string;
}

export interface VictoryReward {
  gold: number;
  xpPerUnit: number;
  recruitChoices: UnitInstance[];
  relicChoices: string[];
  claimedRecruit: boolean;
  claimedRelic: boolean;
  isActBoss: boolean;
  /** Present on the first 4 victories when a core protagonist rejoins with bespoke story */
  protagonistReunion?: {
    title: string;
    subtitle: string;
    beats: StoryBeat[];
    unitId: string;
  };
}
