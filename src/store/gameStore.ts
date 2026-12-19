// ============================================================================
// Zustand Global Game State + Fixed 6-Chapter Story SRPG Engine Orchestrator
// ============================================================================

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  BaseStats,
  BattleResult,
  CampaignEventDef,
  ChapterCampaignState,
  ClassDef,
  CustomDifficultyConfig,
  CustomStageDef,
  DifficultyLevel,
  EquipmentInstance,
  EquipmentSlot,
  GridCol,
  GridRow,
  OfficerRankId,
  ReinforcementWave,
  RelicDef,
  RunStats,
  ShopOffer,
  SkillDef,
  Squad,
  SquadDoctrineId,
  TacticalMapState,
  UnitGender,
  UnitInstance,
  VictoryReward,
} from '../engine/types';
import { bootstrapGameData } from '../data/bootstrap';
import {
  DIFFICULTY_CONFIGS,
  generateChapterBattle,
  generateChapterCampaign,
  generateChapterVictoryReward,
  generateShopOffers,
  pickWeightedEquipmentIds,
  spawnReinforcementWave,
  TOTAL_CAMPAIGN_ACTS,
} from '../engine/campaignGenerator';
import { simulateSquadBattle } from '../engine/combatSimulator';
import {
  awardUnitXp,
  canAssignOfficerRank,
  canPlaceUnitInSquad,
  canPromoteUnit,
  canUnitBeCaptain,
  computeSmartAutoEquip,
  createUnitInstance,
  getSquadHpSummary,
  getSquadMaxMembers,
  MAX_PLAYER_SQUADS,
  promoteUnit,
  syncSquadAutoNames,
} from '../engine/rosterManager';
import {
  canSquadCaptureTile,
  checkTacticalVictory,
  computeEnemyAiAction,
  getAttackableEnemyIds,
  getBallistaTargetsForSquad,
  getInteractableFeatureForSquad,
  getReachableTiles,
} from '../engine/tacticalEngine';
import {
  classRegistry,
  doctrineRegistry,
  equipmentRegistry,
  getCustomDifficultyConfig,
  relicRegistry,
  terrainRegistry,
} from '../engine/registries';
import { getOfficerRankDef } from '../data/ranks';
import { pickCampaignEventForStep } from '../data/events';
import { ALL_FEATS, createEmptyRunStats, evaluateFeatProgress } from '../data/achievements';
import { computeUnitStats } from '../engine/statCalculator';
import { SeededRNG } from '../engine/rng';
import { soundEngine } from '../audio/soundEngine';
import {
  CHAPTER_STORY_SCRIPTS,
  PROLOGUE_STORY,
  PROTAGONIST_REUNION_STORIES,
  StoryDialogSpec,
} from '../data/story/campaignStory';
import {
  applyPermanentModsToRegistries,
  createEmptyPermanentMods,
  loadPermanentMods,
  PermanentModsData,
  savePermanentMods,
  StarterHeroOverride,
} from '../workshopBridge';

bootstrapGameData();
const initialPermanentMods = loadPermanentMods();
applyPermanentModsToRegistries(initialPermanentMods);

export interface DefaultStarterSpec {
  id: string;
  name: string;
  gender: UnitGender;
  bio: string;
  classId: string;
  squadIdx: number; // 0, 1, or -1 (joins via first 4 victory reunions)
  reunionOrder?: 1 | 2 | 3 | 4;
  row?: GridRow;
  col?: GridCol;
  /** 主角团专属基础属性优势（仅主角可任队长） */
  protagonistBonus: Partial<BaseStats>;
}

/** Built-in default 8 core protagonists (preserving user's custom Chinese names & genders) */
export const DEFAULT_STARTER_HEROES: DefaultStarterSpec[] = [
  {
    id: 'p_unit_1',
    name: '石明月',
    gender: 'female',
    bio: '铁誓边防军团的盾墙队长，信守盾在人在的誓言。',
    classId: 'iron_vanguard',
    squadIdx: 0,
    row: 1,
    col: 2,
    protagonistBonus: { maxHp: 14, atk: 3, def: 4, res: 2, spd: 1 },
  },
  {
    id: 'p_unit_4',
    name: '叶知秋',
    gender: 'female',
    bio: '圣堂修女，战火中最可靠的圣光治疗者。',
    classId: 'acolyte',
    squadIdx: 0,
    row: 1,
    col: 0,
    protagonistBonus: { maxHp: 10, mag: 4, res: 3, spd: 2 },
  },
  {
    id: 'p_unit_5',
    name: '慕容雪',
    gender: 'female',
    bio: '没落贵族次女，率领先锋铁骑撕开敌阵缺口。',
    classId: 'squire_cavalier',
    squadIdx: 1,
    row: 1,
    col: 2,
    protagonistBonus: { maxHp: 12, atk: 4, def: 2, spd: 2 },
  },
  {
    id: 'p_unit_3',
    name: '林清秋',
    gender: 'female',
    bio: '灰松林出身的神射手，擅长点杀敌方后排施法者。',
    classId: 'longbowman',
    squadIdx: 1,
    row: 1,
    col: 0,
    protagonistBonus: { maxHp: 10, atk: 4, spd: 3, crit: 4 },
  },
  {
    id: 'p_unit_2',
    name: '独孤绝',
    gender: 'female',
    bio: '高地铁匠之女，双手大剑令敌方前排胆寒。',
    classId: 'oath_footman',
    squadIdx: -1,
    reunionOrder: 1,
    protagonistBonus: { maxHp: 13, atk: 4, def: 2, spd: 2 },
  },
  {
    id: 'p_unit_7',
    name: '苏曼卿',
    gender: 'female',
    bio: '被学院驱逐的炎术学徒，以余烬火球融化重甲。',
    classId: 'hedge_mage',
    squadIdx: -1,
    reunionOrder: 2,
    protagonistBonus: { maxHp: 10, mag: 5, res: 3, spd: 2 },
  },
  {
    id: 'p_unit_6',
    name: '裴青鸾',
    gender: 'female',
    bio: '沉默如铁砧的重装盾卫，专职保护后排法师。',
    classId: 'iron_vanguard',
    squadIdx: -1,
    reunionOrder: 3,
    protagonistBonus: { maxHp: 15, atk: 3, def: 4, res: 2 },
  },
  {
    id: 'p_unit_8',
    name: '拓跋烈',
    gender: 'female',
    bio: '久经战场的自由剑士，随时待命增援前线。',
    classId: 'oath_footman',
    squadIdx: -1,
    reunionOrder: 4,
    protagonistBonus: { maxHp: 13, atk: 4, def: 2, spd: 2, crit: 3 },
  },
];

function mergeBonusStats(
  base?: Partial<BaseStats>,
  extra?: Partial<BaseStats>
): Partial<BaseStats> | undefined {
  if (!base && !extra) return undefined;
  const out: Partial<BaseStats> = { ...(base ?? {}) };
  if (extra) {
    for (const k of Object.keys(extra) as Array<keyof BaseStats>) {
      const v = extra[k];
      if (typeof v === 'number') {
        out[k] = (out[k] ?? 0) + v;
      }
    }
  }
  return out;
}

function buildProtagonistUnit(
  spec: DefaultStarterSpec,
  level: number,
  seedIndex: number,
  mods: PermanentModsData
): UnitInstance {
  const ov = mods.starterHeroOverrides[spec.id];
  const resolvedClassId =
    ov && classRegistry.has(ov.classId) ? ov.classId : spec.classId;
  const mergedBonus = mergeBonusStats(spec.protagonistBonus, ov?.bonusStats);
  return createUnitInstance(resolvedClassId, Math.max(level, ov?.level ?? 1), {
    id: spec.id,
    name: ov?.name ?? spec.name,
    gender: ov?.gender ?? spec.gender,
    bio: ov?.bio ?? spec.bio,
    faction: 'player',
    row: spec.row,
    col: spec.col,
    seedIndex,
    bonusStats: mergedBonus,
    isProtagonist: true,
  });
}

export type GameScreen =
  | 'title'
  | 'campaign'
  | 'tactical'
  | 'camp'
  | 'merchant'
  | 'shrine'
  | 'event'
  | 'victory_reward'
  | 'campaign_victory'
  | 'game_over';

export interface PhaseBannerState {
  text: string;
  subtext?: string;
  tone: 'deploy' | 'player' | 'enemy' | 'reinforcement';
}

interface PendingEnemyTurnStep {
  remainingEnemyIds: string[];
}

type PostStoryAction =
  | 'none'
  | 'launch_story_battle'
  | 'advance_chapter'
  | 'campaign_victory';

interface GameState {
  screen: GameScreen;
  hasActiveRun: boolean;
  difficulty: DifficultyLevel;
  runSeed: number;
  act: number; // Current Chapter 1..6 (7+ = Endless Abyss Expedition!)
  isEndlessMode: boolean;
  gold: number;
  relicIds: string[];
  equipmentInventory: Record<string, EquipmentInstance>;
  protagonistJoinStep: number;
  pendingPromotionUnitIds: string[];

  // Permanent Workshop Mods (independent storage across ALL future runs!)
  permanentMods: PermanentModsData;

  // Audio Settings
  bgmVolume: number;
  sfxVolume: number;
  audioMuted: boolean;

  // Roster & 3x3 Squads
  units: Record<string, UnitInstance>;
  squads: Squad[];

  // Fixed Story Chapter State
  chapterCampaign: ChapterCampaignState | null;
  activeStepIndex: number | null;
  interludeFullCampDone: boolean;

  // Tactical Big-Map Battle State
  tacticalMap: TacticalMapState | null;
  selectedSquadId: string | null;
  pendingMoveUndo: { squadId: string; fromX: number; fromY: number } | null;
  activeBattleResult: BattleResult | null;
  pendingEnemyTurn: PendingEnemyTurnStep | null;
  phaseBanner: PhaseBannerState | null;
  cameraFocusTarget: { x: number; y: number; seq: number } | null;

  // Node-specific States
  shopOffers: ShopOffer[];
  shrineRelicChoices: string[];
  activeCampaignEvent: CampaignEventDef | null;
  eventOutcomeText: string | null;
  victoryReward: VictoryReward | null;

  // Run Milestones & Feats
  runStats: RunStats;
  claimedFeatIds: string[];

  // Story & UI Modals
  activeStoryDialog: StoryDialogSpec | null;
  pendingAfterStoryAction: PostStoryAction;
  showBarracks: boolean;
  showCodex: boolean;
  showFeats: boolean;
  showSystemMenu: boolean;
  showStageEditor: boolean;
  exitedGame: boolean;
  inspectedUnitId: string | null;
  toastMessage: string | null;

  // Core Run Actions
  setDifficulty: (difficulty: DifficultyLevel) => void;
  startNewRun: (seed?: number, difficulty?: DifficultyLevel) => void;
  continueRun: () => void;
  returnToTitle: () => void;
  retreatToCampaignMap: () => void;
  clearSavedRun: () => void;
  exitGame: () => void;
  reenterFromExit: () => void;
  openStoryDialog: (dialog: StoryDialogSpec, afterAction?: PostStoryAction) => void;
  closeStoryDialog: () => void;
  clearPhaseBanner: () => void;
  setShowBarracks: (open: boolean) => void;
  setShowCodex: (open: boolean) => void;
  setShowFeats: (open: boolean) => void;
  setShowSystemMenu: (open: boolean) => void;
  setShowStageEditor: (open: boolean) => void;
  setInspectedUnitId: (unitId: string | null) => void;
  clearToast: () => void;

  // Permanent Workshop Mod Actions
  saveUserCustomStage: (stage: CustomStageDef) => void;
  deleteUserCustomStage: (stageId: string) => void;
  savePermanentClass: (cls: ClassDef) => void;
  deletePermanentClass: (classId: string) => void;
  savePermanentSkill: (skill: SkillDef) => void;
  deletePermanentSkill: (skillId: string) => void;
  savePermanentRelic: (relic: RelicDef) => void;
  deletePermanentRelic: (relicId: string) => void;
  saveCustomDifficultyConfig: (cfg: CustomDifficultyConfig) => void;
  savePermanentStarterHero: (override: StarterHeroOverride, alsoApplyToCurrentRun?: boolean) => void;
  deletePermanentStarterHero: (unitId: string) => void;
  updateActiveUnitStats: (unitId: string, bonusStats: Partial<BaseStats>, level?: number, classId?: string) => void;
  exportPermanentModsJson: () => string;
  importPermanentModsJson: (raw: string) => boolean;
  resetAllPermanentMods: () => void;

  // Audio Actions
  setAudioConfig: (cfg: { bgmVolume?: number; sfxVolume?: number; audioMuted?: boolean }) => void;

  // Fixed Chapter Step Actions
  enterCurrentChapterStep: (interludePick?: 'camp' | 'merchant') => void;
  campRestAll: () => void;
  campTrainXp: () => void;
  buyShopOffer: (offerId: string) => void;
  leaveNonCombatNode: () => void;
  chooseShrineRelic: (relicId: string) => void;
  chooseShrineBlessingHeal: () => void;
  resolveCampaignEventChoice: (choiceId: string) => void;
  claimFeatReward: (featId: string) => void;

  // Squad & Roster Management (Three Kingdoms Officer Ranks + Gear + Doctrines)
  createNewSquad: (leaderUnitId?: string) => void;
  disbandSquad: (squadId: string) => void;
  renameSquad: (squadId: string, newName: string) => void;
  placeUnitInSquad: (squadId: string, unitId: string, row: GridRow, col: GridCol) => void;
  removeUnitFromSquad: (squadId: string, unitId: string) => void;
  setSquadLeader: (squadId: string, unitId: string) => void;
  assignOfficerRank: (unitId: string, rankId: OfficerRankId) => void;
  dismissReserveUnit: (unitId: string, mode: 'gold' | 'xp') => void;
  equipItem: (unitId: string, equipUid: string) => void;
  unequipItem: (unitId: string, slot: EquipmentSlot) => void;
  enhanceEquipment: (equipUid: string) => void;
  autoEquipUnits: (unitIds?: string[]) => void;
  setSquadDoctrine: (squadId: string, doctrineId: SquadDoctrineId) => void;
  upgradeSquadDoctrine: (squadId: string) => void;
  promoteRosterUnit: (unitId: string, targetClassId: string) => void;
  dismissPromotionPopup: (unitId?: string) => void;
  updateUnitProfile: (
    unitId: string,
    profile: { name: string; gender: UnitGender; bio: string }
  ) => void;

  // Tactical Big-Map Actions (Deploy Phase + Combat Phase + Capture + Map Props)
  placeDeployingSquad: (squadId: string, x: number, y: number) => void;
  confirmDeploymentStartBattle: () => void;
  selectSquad: (squadId: string | null) => void;
  moveSelectedSquad: (x: number, y: number) => void;
  undoSelectedSquadMove: () => void;
  captureWithSelectedSquad: () => void;
  interactFeatureWithSelectedSquad: () => void;
  fireBallistaAtEnemy: (targetSquadId: string) => void;
  engageEnemySquad: (attackerSquadId: string, defenderSquadId: string) => void;
  waitSelectedSquad: () => void;
  endPlayerTurn: () => void;
  finishBattleCutscene: () => void;

  // Victory Reward & Endless Actions
  claimRecruitReward: (unitId: string) => void;
  claimRelicReward: (relicId: string) => void;
  claimEquipmentReward: (defId: string) => void;
  proceedAfterVictoryReward: () => void;
  enterEndlessExpedition: () => void;

  // Save/Load Export/Import
  exportSaveJson: () => string;
  importSaveJson: (raw: string) => boolean;
}

let eqSeq = 1;
function makeEquipmentInstance(defId: string): EquipmentInstance {
  return { uid: `eq_${Date.now().toString(36)}_${eqSeq++}`, defId };
}

function createInitialRoster(
  seed: number,
  mods: PermanentModsData
): {
  units: Record<string, UnitInstance>;
  squads: Squad[];
  equipmentInventory: Record<string, EquipmentInstance>;
} {
  const units: Record<string, UnitInstance> = {};
  const sq0Ids: string[] = [];
  const sq1Ids: string[] = [];

  DEFAULT_STARTER_HEROES.filter((spec) => !spec.reunionOrder).forEach((spec, idx) => {
    const inst = buildProtagonistUnit(spec, 1, (seed + idx) % 28, mods);
    // Grant initial Banner Officer (旗官, 4-member cap) to the 2 starting squad leaders
    if (spec.id === 'p_unit_1' || spec.id === 'p_unit_5') {
      inst.officerRank = 'banner_officer';
    }
    units[inst.id] = inst;
    if (spec.squadIdx === 0) sq0Ids.push(inst.id);
    else if (spec.squadIdx === 1) sq1Ids.push(inst.id);
  });

  // Starter war chest: 2 starter weapons & 2 starter accessories
  const eqList = [
    makeEquipmentInstance('w_iron_broadsword'),
    makeEquipmentInstance('w_steel_joust_lance'),
    makeEquipmentInstance('a_iron_buckler'),
    makeEquipmentInstance('a_linen_prayer_shawl'),
  ];
  const equipmentInventory: Record<string, EquipmentInstance> = {};
  for (const eq of eqList) equipmentInventory[eq.uid] = eq;

  const rawSquads: Squad[] = [
    {
      id: 'psquad_1',
      name: `${units[sq0Ids[0] ?? 'p_unit_1']?.name ?? '石明月'}战团`,
      faction: 'player',
      leaderUnitId: sq0Ids[0] ?? 'p_unit_1',
      unitIds: sq0Ids,
      doctrineId: 'turtle_phalanx',
      doctrineLevel: 1,
      mapX: 2,
      mapY: 4,
      hasMoved: false,
      hasActed: false,
      morale: 100,
      bannerColor: '#1e3a5f',
    },
    {
      id: 'psquad_2',
      name: `${units[sq1Ids[0] ?? 'p_unit_5']?.name ?? '慕容雪'}战团`,
      faction: 'player',
      leaderUnitId: sq1Ids[0] ?? 'p_unit_5',
      unitIds: sq1Ids,
      doctrineId: 'wedge_charge',
      doctrineLevel: 1,
      mapX: 2,
      mapY: 6,
      hasMoved: false,
      hasActed: false,
      morale: 100,
      bannerColor: '#2c4c3b',
    },
  ];

  return { units, squads: syncSquadAutoNames(rawSquads, units), equipmentInventory };
}

function getUnitSquadContext(unitId: string, squads: Squad[], units: Record<string, UnitInstance>) {
  const sq = squads.find((s) => s.unitIds.includes(unitId));
  if (!sq) return {};
  const leader = units[sq.leaderUnitId];
  return {
    captainRankId: leader?.officerRank,
    doctrineId: sq.doctrineId,
    doctrineLevel: sq.doctrineLevel,
  };
}

function launchBattleFromStep(
  st: GameState,
  stepIdx: number,
  set: (partial: Partial<GameState>) => void
) {
  if (!st.chapterCampaign) return;
  const step = st.chapterCampaign.steps[stepIdx];
  if (!step) return;

  // Ensure every squad has at least 1 alive unit (revive fallen units at 35% HP before new battle; no permadeath!)
  const preparedUnits: Record<string, UnitInstance> = {};
  for (const [id, u] of Object.entries(st.units)) {
    const ctx = getUnitSquadContext(id, st.squads, st.units);
    const stats = computeUnitStats(u, st.relicIds, undefined, {
      equipmentByUid: st.equipmentInventory,
      ...ctx,
    });
    preparedUnits[id] = {
      ...u,
      maxHp: stats.maxHp,
      currentHp: u.currentHp <= 0 ? Math.max(1, Math.round(stats.maxHp * 0.35)) : Math.min(stats.maxHp, u.currentHp),
    };
  }

  const { map, deployedSquadPositions } = generateChapterBattle(
    step,
    st.squads,
    st.difficulty
  );

  const nextSquads = st.squads.map((sq) => {
    const pos = deployedSquadPositions[sq.id];
    return {
      ...sq,
      mapX: pos ? pos.x : sq.mapX,
      mapY: pos ? pos.y : sq.mapY,
      hasMoved: false,
      hasActed: false,
    };
  });

  const firstDeployedId = map.playerSquadsDeployed[0] ?? nextSquads[0]?.id ?? null;
  const firstPos = firstDeployedId ? deployedSquadPositions[firstDeployedId] : { x: 2, y: 5 };

  set({
    screen: 'tactical',
    activeStepIndex: stepIdx,
    units: preparedUnits,
    squads: nextSquads,
    tacticalMap: map,
    selectedSquadId: firstDeployedId,
    activeBattleResult: null,
    pendingEnemyTurn: null,
    cameraFocusTarget: firstPos ? { x: firstPos.x, y: firstPos.y, seq: Date.now() } : null,
    phaseBanner: {
      text: '战前部署 PHASE',
      subtext: `${map.title} · 全军 ${map.playerSquadsDeployed.length} 支战团出战`,
      tone: 'deploy',
    },
  });
}

function advanceToNextChapterOrVictory(
  st: GameState,
  set: (partial: Partial<GameState>) => void
) {
  // Show celebratory Campaign Victory screen right after clearing Chapter 6!
  // (From there, the player can click "踏入无尽深渊远征（第 7 幕 → ∞）" to keep playing forever!)
  if (st.act === TOTAL_CAMPAIGN_ACTS && !st.isEndlessMode) {
    set({
      screen: 'campaign_victory',
      hasActiveRun: true, // Keep active run alive so Endless Mode inherits the entire army!
      victoryReward: null,
      activeStoryDialog: null,
      pendingAfterStoryAction: 'none',
    });
    return;
  }

  const nextChapter = st.act + 1;
  const nextCampaign = generateChapterCampaign(nextChapter, st.runSeed);
  const healedUnits: Record<string, UnitInstance> = {};
  for (const [id, u] of Object.entries(st.units)) {
    const ctx = getUnitSquadContext(id, st.squads, st.units);
    const stats = computeUnitStats(u, st.relicIds, undefined, {
      equipmentByUid: st.equipmentInventory,
      ...ctx,
    });
    healedUnits[id] = { ...u, maxHp: stats.maxHp, currentHp: stats.maxHp };
  }
  const openingStory =
    nextChapter <= TOTAL_CAMPAIGN_ACTS ? CHAPTER_STORY_SCRIPTS[nextChapter]?.opening ?? null : null;

  set({
    act: nextChapter,
    isEndlessMode: nextChapter > TOTAL_CAMPAIGN_ACTS,
    units: healedUnits,
    chapterCampaign: nextCampaign,
    activeStepIndex: null,
    interludeFullCampDone: false,
    victoryReward: null,
    screen: 'campaign',
    activeStoryDialog: openingStory,
    pendingAfterStoryAction: 'none',
    toastMessage:
      nextChapter > TOTAL_CAMPAIGN_ACTS
        ? `无尽远征推进至【无尽第 ${nextChapter} 幕】！全军休整完毕，新官职名额与传说掉落已更新！`
        : `捷报频传！全军休整完毕，进入 ${nextCampaign.chapterName}（新官职名额已解锁！）`,
  });
}

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      screen: 'title',
      hasActiveRun: false,
      difficulty: 'standard',
      runSeed: 202607,
      act: 1,
      isEndlessMode: false,
      gold: 150,
      relicIds: [],
      equipmentInventory: {},
      protagonistJoinStep: 0,
      pendingPromotionUnitIds: [],
      permanentMods: initialPermanentMods,
      bgmVolume: 0.35,
      sfxVolume: 0.65,
      audioMuted: false,
      units: {},
      squads: [],
      chapterCampaign: null,
      activeStepIndex: null,
      interludeFullCampDone: false,
      tacticalMap: null,
      selectedSquadId: null,
      pendingMoveUndo: null,
      activeBattleResult: null,
      pendingEnemyTurn: null,
      phaseBanner: null,
      cameraFocusTarget: null,
      shopOffers: [],
      shrineRelicChoices: [],
      activeCampaignEvent: null,
      eventOutcomeText: null,
      victoryReward: null,
      runStats: createEmptyRunStats(),
      claimedFeatIds: [],
      activeStoryDialog: null,
      pendingAfterStoryAction: 'none',
      showBarracks: false,
      showCodex: false,
      showFeats: false,
      showSystemMenu: false,
      showStageEditor: false,
      exitedGame: false,
      inspectedUnitId: null,
      toastMessage: null,

      setDifficulty: (difficulty) =>
        set({
          difficulty,
          toastMessage: `已切换难度为【${DIFFICULTY_CONFIGS[difficulty].name}】`,
        }),

      startNewRun: (seed, diffArg) => {
        bootstrapGameData();
        const st = get();
        const mods = loadPermanentMods();
        applyPermanentModsToRegistries(mods);
        const chosenDiff: DifficultyLevel =
          diffArg && DIFFICULTY_CONFIGS[diffArg]
            ? diffArg
            : DIFFICULTY_CONFIGS[st.difficulty]
            ? st.difficulty
            : 'standard';
        const finalSeed = seed ?? Math.floor(100000 + Math.random() * 899999);
        const { units, squads, equipmentInventory } = createInitialRoster(finalSeed, mods);
        const chapterCampaign = generateChapterCampaign(1, finalSeed);

        set({
          screen: 'campaign',
          hasActiveRun: true,
          difficulty: chosenDiff,
          permanentMods: mods,
          runSeed: finalSeed,
          act: 1,
          isEndlessMode: false,
          gold: 150,
          relicIds: ['ashen_chalice'],
          equipmentInventory,
          protagonistJoinStep: 0,
          pendingPromotionUnitIds: [],
          units,
          squads,
          chapterCampaign,
          activeStepIndex: null,
          interludeFullCampDone: false,
          tacticalMap: null,
          selectedSquadId: null,
          activeBattleResult: null,
          pendingEnemyTurn: null,
          phaseBanner: null,
          cameraFocusTarget: null,
          shopOffers: [],
          shrineRelicChoices: [],
          activeCampaignEvent: null,
          eventOutcomeText: null,
          victoryReward: null,
          runStats: createEmptyRunStats(),
          claimedFeatIds: [],
          activeStoryDialog: PROLOGUE_STORY,
          pendingAfterStoryAction: 'none',
          showBarracks: false,
          showCodex: false,
          showFeats: false,
          showSystemMenu: false,
          showStageEditor: false,
          exitedGame: false,
          inspectedUnitId: null,
          toastMessage: `新远征启程（${DIFFICULTY_CONFIGS[chosenDiff].name} · 种子 #${finalSeed}）`,
        });
      },

      continueRun: () => {
        const st = get();
        if (!st.hasActiveRun || !st.chapterCampaign) return;
        if (st.tacticalMap) {
          set({ screen: 'tactical' });
        } else {
          set({ screen: 'campaign' });
        }
      },

      returnToTitle: () =>
        set({
          screen: 'title',
          showBarracks: false,
          showCodex: false,
          showSystemMenu: false,
          activeStoryDialog: null,
          pendingAfterStoryAction: 'none',
          inspectedUnitId: null,
          activeBattleResult: null,
          pendingEnemyTurn: null,
          toastMessage: '当前战役进度已自动保存。',
        }),

      retreatToCampaignMap: () =>
        set({
          screen: 'campaign',
          tacticalMap: null,
          activeStepIndex: null,
          selectedSquadId: null,
          pendingMoveUndo: null,
          activeBattleResult: null,
          pendingEnemyTurn: null,
          phaseBanner: null,
          showSystemMenu: false,
          toastMessage: '已撤回章节整备界面。',
        }),

      clearSavedRun: () =>
        set({
          hasActiveRun: false,
          screen: 'title',
          units: {},
          squads: [],
          chapterCampaign: null,
          activeStepIndex: null,
          tacticalMap: null,
          activeBattleResult: null,
          pendingEnemyTurn: null,
          victoryReward: null,
          activeStoryDialog: null,
          pendingAfterStoryAction: 'none',
          showSystemMenu: false,
          toastMessage: '已重置并清空当前进度存档。',
        }),

      exitGame: () =>
        set({
          showSystemMenu: false,
          showBarracks: false,
          showCodex: false,
          showStageEditor: false,
          activeStoryDialog: null,
          inspectedUnitId: null,
          exitedGame: true,
        }),

      reenterFromExit: () =>
        set({
          exitedGame: false,
          screen: 'title',
        }),

      openStoryDialog: (dialog, afterAction = 'none') =>
        set({ activeStoryDialog: dialog, pendingAfterStoryAction: afterAction }),

      closeStoryDialog: () => {
        const st = get();
        const action = st.pendingAfterStoryAction;
        set({ activeStoryDialog: null, pendingAfterStoryAction: 'none' });
        if (action === 'launch_story_battle' && st.chapterCampaign) {
          launchBattleFromStep(get(), st.chapterCampaign.currentStepIndex, set);
        } else if (action === 'advance_chapter') {
          advanceToNextChapterOrVictory(get(), set);
        } else if (action === 'campaign_victory') {
          set({
            screen: 'campaign_victory',
            hasActiveRun: true,
            victoryReward: null,
          });
        }
      },

      clearPhaseBanner: () => set({ phaseBanner: null }),
      setShowBarracks: (open) => set({ showBarracks: open }),
      setShowCodex: (open) => set({ showCodex: open }),
      setShowFeats: (open) => set({ showFeats: open }),
      setShowSystemMenu: (open) => set({ showSystemMenu: open }),
      setShowStageEditor: (open) => set({ showStageEditor: open }),
      setInspectedUnitId: (unitId) => set({ inspectedUnitId: unitId }),
      clearToast: () => set({ toastMessage: null }),

      // -------------------- Permanent Visual Data Workshop Actions --------------------
      saveUserCustomStage: (stage) => {
        const st = get();
        const normalized: CustomStageDef = {
          ...stage,
          chapter: stage.chapter ?? stage.act,
          act: stage.chapter ?? stage.act,
        };
        const curr = st.permanentMods;
        const idx = curr.customStages.findIndex((s) => s.id === normalized.id);
        const nextStages =
          idx >= 0
            ? curr.customStages.map((s, i) => (i === idx ? normalized : s))
            : [...curr.customStages, normalized];
        const nextMods: PermanentModsData = { ...curr, customStages: nextStages };
        savePermanentMods(nextMods);
        applyPermanentModsToRegistries(nextMods);
        set({
          permanentMods: nextMods,
          toastMessage: `关卡【${normalized.title}】已永久保存，将自动加入对应章节关卡池！`,
        });
      },

      deleteUserCustomStage: (stageId) => {
        const st = get();
        const nextMods: PermanentModsData = {
          ...st.permanentMods,
          customStages: st.permanentMods.customStages.filter((s) => s.id !== stageId),
        };
        savePermanentMods(nextMods);
        applyPermanentModsToRegistries(nextMods);
        set({
          permanentMods: nextMods,
          toastMessage: '已删除该永久自定义关卡。',
        });
      },

      savePermanentClass: (cls) => {
        const st = get();
        const curr = st.permanentMods;
        const idx = curr.customClasses.findIndex((c) => c.id === cls.id);
        const nextClasses =
          idx >= 0
            ? curr.customClasses.map((c, i) => (i === idx ? cls : c))
            : [...curr.customClasses, cls];
        const nextMods: PermanentModsData = { ...curr, customClasses: nextClasses };
        savePermanentMods(nextMods);
        applyPermanentModsToRegistries(nextMods);
        const nextUnits: Record<string, UnitInstance> = {};
        for (const [uid, u] of Object.entries(st.units)) {
          if (u.classId === cls.id) {
            const stats = computeUnitStats(u, st.relicIds);
            nextUnits[uid] = { ...u, maxHp: stats.maxHp, currentHp: Math.min(stats.maxHp, u.currentHp) };
          } else {
            nextUnits[uid] = u;
          }
        }
        set({
          permanentMods: nextMods,
          units: nextUnits,
          toastMessage: `职业【${cls.name}】已永久保存并立即生效！`,
        });
      },

      deletePermanentClass: (classId) => {
        const st = get();
        const nextMods: PermanentModsData = {
          ...st.permanentMods,
          customClasses: st.permanentMods.customClasses.filter((c) => c.id !== classId),
        };
        savePermanentMods(nextMods);
        applyPermanentModsToRegistries(nextMods);
        set({
          permanentMods: nextMods,
          toastMessage: '已恢复该职业默认设定。',
        });
      },

      savePermanentSkill: (skill) => {
        const st = get();
        const curr = st.permanentMods;
        const idx = curr.customSkills.findIndex((sk) => sk.id === skill.id);
        const nextSkills =
          idx >= 0
            ? curr.customSkills.map((sk, i) => (i === idx ? skill : sk))
            : [...curr.customSkills, skill];
        const nextMods: PermanentModsData = { ...curr, customSkills: nextSkills };
        savePermanentMods(nextMods);
        applyPermanentModsToRegistries(nextMods);
        set({
          permanentMods: nextMods,
          toastMessage: `技能【${skill.name}】已永久保存并生效！`,
        });
      },

      deletePermanentSkill: (skillId) => {
        const st = get();
        const nextMods: PermanentModsData = {
          ...st.permanentMods,
          customSkills: st.permanentMods.customSkills.filter((sk) => sk.id !== skillId),
        };
        savePermanentMods(nextMods);
        applyPermanentModsToRegistries(nextMods);
        set({
          permanentMods: nextMods,
          toastMessage: '已恢复该技能默认设定。',
        });
      },

      savePermanentRelic: (relic) => {
        const st = get();
        const curr = st.permanentMods;
        const idx = curr.customRelics.findIndex((r) => r.id === relic.id);
        const nextRelics =
          idx >= 0
            ? curr.customRelics.map((r, i) => (i === idx ? relic : r))
            : [...curr.customRelics, relic];
        const nextMods: PermanentModsData = { ...curr, customRelics: nextRelics };
        savePermanentMods(nextMods);
        applyPermanentModsToRegistries(nextMods);
        set({
          permanentMods: nextMods,
          toastMessage: `遗物【${relic.name}】已永久保存并加入遗物池！`,
        });
      },

      deletePermanentRelic: (relicId) => {
        const st = get();
        const nextMods: PermanentModsData = {
          ...st.permanentMods,
          customRelics: st.permanentMods.customRelics.filter((r) => r.id !== relicId),
        };
        savePermanentMods(nextMods);
        applyPermanentModsToRegistries(nextMods);
        set({
          permanentMods: nextMods,
          toastMessage: '已恢复该遗物默认设定。',
        });
      },

      saveCustomDifficultyConfig: (cfg) => {
        const st = get();
        const nextMods: PermanentModsData = {
          ...st.permanentMods,
          customDifficulty: cfg,
        };
        savePermanentMods(nextMods);
        applyPermanentModsToRegistries(nextMods);
        set({
          permanentMods: nextMods,
          toastMessage: cfg.enabled
            ? '自定义难度曲线已永久保存并立即生效！'
            : '自定义难度曲线已暂停（已切回默认难度曲线）。',
        });
      },

      savePermanentStarterHero: (override, alsoApplyToCurrentRun = true) => {
        const st = get();
        const nextMods: PermanentModsData = {
          ...st.permanentMods,
          starterHeroOverrides: {
            ...st.permanentMods.starterHeroOverrides,
            [override.unitId]: override,
          },
        };
        savePermanentMods(nextMods);

        const nextUnits = { ...st.units };
        if (alsoApplyToCurrentRun && nextUnits[override.unitId]) {
          const existing = nextUnits[override.unitId];
          const cls = classRegistry.get(override.classId);
          const updated: UnitInstance = {
            ...existing,
            name: override.name,
            gender: override.gender,
            bio: override.bio,
            classId: cls ? override.classId : existing.classId,
            level: override.level,
            skillIds: cls ? [...cls.defaultSkills] : existing.skillIds,
            bonusStats: override.bonusStats ? { ...override.bonusStats } : undefined,
          };
          const stats = computeUnitStats(updated, st.relicIds);
          updated.maxHp = stats.maxHp;
          updated.currentHp = Math.min(stats.maxHp, Math.max(1, updated.currentHp));
          nextUnits[override.unitId] = updated;
        }

        set({
          permanentMods: nextMods,
          units: nextUnits,
          squads: syncSquadAutoNames(st.squads, nextUnits),
          toastMessage: `角色【${override.name}】属性与资料已永久保存！`,
        });
      },

      deletePermanentStarterHero: (unitId) => {
        const st = get();
        const nextOverrides = { ...st.permanentMods.starterHeroOverrides };
        delete nextOverrides[unitId];
        const nextMods: PermanentModsData = {
          ...st.permanentMods,
          starterHeroOverrides: nextOverrides,
        };
        savePermanentMods(nextMods);
        set({
          permanentMods: nextMods,
          toastMessage: '已恢复该角色初始默认属性。',
        });
      },

      updateActiveUnitStats: (unitId, bonusStats, level, classId) => {
        const st = get();
        const existing = st.units[unitId];
        if (!existing) return;
        const nextCls = classId ? classRegistry.get(classId) : undefined;
        const updated: UnitInstance = {
          ...existing,
          classId: nextCls ? nextCls.id : existing.classId,
          level: level ?? existing.level,
          skillIds: nextCls ? [...nextCls.defaultSkills] : existing.skillIds,
          bonusStats: { ...bonusStats },
        };
        const stats = computeUnitStats(updated, st.relicIds);
        updated.maxHp = stats.maxHp;
        updated.currentHp = stats.maxHp;
        set({
          units: { ...st.units, [unitId]: updated },
          toastMessage: `已更新 ${updated.name} 当前战局属性。`,
        });
      },

      exportPermanentModsJson: () => JSON.stringify(get().permanentMods, null, 2),

      importPermanentModsJson: (raw) => {
        try {
          const parsed = JSON.parse(raw) as Partial<PermanentModsData>;
          const mods: PermanentModsData = {
            version: 1,
            customStages: Array.isArray(parsed.customStages) ? parsed.customStages : [],
            customClasses: Array.isArray(parsed.customClasses) ? parsed.customClasses : [],
            customSkills: Array.isArray(parsed.customSkills) ? parsed.customSkills : [],
            customRelics: Array.isArray(parsed.customRelics) ? parsed.customRelics : [],
            starterHeroOverrides:
              parsed.starterHeroOverrides && typeof parsed.starterHeroOverrides === 'object'
                ? parsed.starterHeroOverrides
                : {},
            ...(parsed.customDifficulty ? { customDifficulty: parsed.customDifficulty } : {}),
          };
          savePermanentMods(mods);
          applyPermanentModsToRegistries(mods);
          set({
            permanentMods: mods,
            toastMessage: '已导入并永久生效全部自定义工坊数据！',
          });
          return true;
        } catch {
          return false;
        }
      },

      resetAllPermanentMods: () => {
        const empty = createEmptyPermanentMods();
        savePermanentMods(empty);
        applyPermanentModsToRegistries(empty);
        set({
          permanentMods: empty,
          toastMessage: '已清空全部永久自定义修改并恢复游戏默认设定。',
        });
      },

      setAudioConfig: (cfg) => {
        const st = get();
        const bgmVolume = cfg.bgmVolume ?? st.bgmVolume;
        const sfxVolume = cfg.sfxVolume ?? st.sfxVolume;
        const audioMuted = cfg.audioMuted ?? st.audioMuted;
        soundEngine.configure({ bgmVolume, sfxVolume, muted: audioMuted });
        set({ bgmVolume, sfxVolume, audioMuted });
      },

      // -------------------- Fixed 6-Chapter Campaign Progression --------------------
      enterCurrentChapterStep: (interludePick) => {
        const st = get();
        if (!st.chapterCampaign) return;
        const idx = st.chapterCampaign.currentStepIndex;
        const step = st.chapterCampaign.steps[idx];
        if (!step || step.cleared) return;

        const getPlayerMaxTier = (): 1 | 2 | 3 => {
          let maxT: 1 | 2 | 3 = 1;
          for (const u of Object.values(st.units)) {
            const t = classRegistry.get(u.classId)?.tier ?? 1;
            if (t > maxT) maxT = t;
          }
          return maxT;
        };

        const existingNames = new Set(Object.values(st.units).map((u) => u.name));

        if (step.type === 'interlude_choice') {
          if (interludePick === 'merchant') {
            const offers = generateShopOffers(
              st.act,
              step.seed,
              st.relicIds,
              step.index,
              getPlayerMaxTier(),
              existingNames
            );
            set({ screen: 'merchant', activeStepIndex: idx, shopOffers: offers });
          } else {
            set({ screen: 'camp', activeStepIndex: idx });
          }
          return;
        }

        if (step.type === 'interlude_full') {
          if (!st.interludeFullCampDone) {
            set({ screen: 'camp', activeStepIndex: idx });
          } else {
            const offers = generateShopOffers(
              st.act,
              step.seed,
              st.relicIds,
              step.index,
              getPlayerMaxTier(),
              existingNames
            );
            set({ screen: 'merchant', activeStepIndex: idx, shopOffers: offers });
          }
          return;
        }

        if (step.type === 'shrine') {
          const pool = relicRegistry
            .getAll()
            .filter((r) => !st.relicIds.includes(r.id));
          const shuffled = [...pool].sort(
            (a, b) =>
              ((a.id.charCodeAt(0) * 31 + step.seed) % 97) -
              ((b.id.charCodeAt(0) * 31 + step.seed) % 97)
          );
          set({
            screen: 'shrine',
            activeStepIndex: idx,
            shrineRelicChoices: shuffled.slice(0, 3).map((r) => r.id),
          });
          return;
        }

        if (step.type === 'event') {
          const evt = pickCampaignEventForStep(st.act, step.seed);
          set({
            screen: 'event',
            activeStepIndex: idx,
            activeCampaignEvent: evt,
            eventOutcomeText: null,
          });
          return;
        }

        if (step.type === 'story_battle') {
          const preDialog = CHAPTER_STORY_SCRIPTS[st.act]?.preStoryBattle;
          if (preDialog) {
            set({
              activeStepIndex: idx,
              activeStoryDialog: preDialog,
              pendingAfterStoryAction: 'launch_story_battle',
            });
            return;
          }
        }

        launchBattleFromStep(st, idx, set);
      },

      campRestAll: () => {
        const st = get();
        const nextUnits: Record<string, UnitInstance> = {};
        for (const [id, u] of Object.entries(st.units)) {
          const stats = computeUnitStats(u, st.relicIds, undefined, {
            equipmentByUid: st.equipmentInventory,
          });
          nextUnits[id] = { ...u, maxHp: stats.maxHp, currentHp: stats.maxHp };
        }
        const currStep =
          st.chapterCampaign && st.activeStepIndex !== null
            ? st.chapterCampaign.steps[st.activeStepIndex]
            : null;
        if (currStep?.type === 'interlude_full' && !st.interludeFullCampDone) {
          let maxT: 1 | 2 | 3 = 1;
          for (const u of Object.values(nextUnits)) {
            const t = classRegistry.get(u.classId)?.tier ?? 1;
            if (t > maxT) maxT = t;
          }
          const offers = generateShopOffers(
            st.act,
            currStep.seed,
            st.relicIds,
            currStep.index,
            maxT,
            new Set(Object.values(nextUnits).map((u) => u.name))
          );
          set({
            units: nextUnits,
            interludeFullCampDone: true,
            shopOffers: offers,
            screen: 'merchant',
            toastMessage: '全军休整完毕！接下来进入决战前黑市补给。',
          });
          return;
        }
        set({
          units: nextUnits,
          toastMessage: '全军在篝火旁充分休整，生命值已完全恢复！',
        });
        get().leaveNonCombatNode();
      },

      campTrainXp: () => {
        const st = get();
        const currStep =
          st.chapterCampaign && st.activeStepIndex !== null
            ? st.chapterCampaign.steps[st.activeStepIndex]
            : null;

        const nextUnits = { ...st.units };
        const newlyReady: string[] = [];
        for (const uid of Object.keys(nextUnits)) {
          const res = awardUnitXp(nextUnits[uid], 130, st.relicIds, st.equipmentInventory);
          nextUnits[uid] = res.unit;
          if (res.readyToPromote) newlyReady.push(uid);
        }
        const mergedPromo = mergePromotionQueue(st.pendingPromotionUnitIds, newlyReady);
        const msg = '完成战地特训：全军所有成员获得 +130 实战经验值！';

        if (currStep?.type === 'interlude_full' && !st.interludeFullCampDone) {
          let maxT: 1 | 2 | 3 = 1;
          for (const u of Object.values(nextUnits)) {
            const t = classRegistry.get(u.classId)?.tier ?? 1;
            if (t > maxT) maxT = t;
          }
          const offers = generateShopOffers(
            st.act,
            currStep.seed,
            st.relicIds,
            currStep.index,
            maxT,
            new Set(Object.values(nextUnits).map((u) => u.name))
          );
          set({
            units: nextUnits,
            pendingPromotionUnitIds: mergedPromo,
            interludeFullCampDone: true,
            shopOffers: offers,
            screen: 'merchant',
            toastMessage: `${msg} 接下来进入决战前黑市补给。`,
          });
          return;
        }

        set({
          units: nextUnits,
          pendingPromotionUnitIds: mergedPromo,
          toastMessage: msg,
        });
        get().leaveNonCombatNode();
      },

      buyShopOffer: (offerId) => {
        const st = get();
        const offer = st.shopOffers.find((o) => o.id === offerId);
        if (!offer || offer.purchased || st.gold < offer.price) return;

        const nextOffers = st.shopOffers.map((o) =>
          o.id === offerId ? { ...o, purchased: true } : o
        );

        if (offer.kind === 'unit' && offer.unit) {
          set({
            gold: st.gold - offer.price,
            shopOffers: nextOffers,
            units: { ...st.units, [offer.unit.id]: offer.unit },
            toastMessage: `已招募 ${offer.unit.name} 加入兵营！可在「编队整备」编入战团或封授官职带队。`,
          });
        } else if (offer.kind === 'relic' && offer.relicId) {
          set({
            gold: st.gold - offer.price,
            shopOffers: nextOffers,
            relicIds: [...st.relicIds, offer.relicId],
            toastMessage: `获得遗物【${relicRegistry.get(offer.relicId)?.name ?? ''}】！`,
          });
        } else if (offer.kind === 'equipment' && offer.equipmentDefId) {
          const def = equipmentRegistry.get(offer.equipmentDefId);
          if (!def) return;
          const inst = makeEquipmentInstance(def.id);
          set({
            gold: st.gold - offer.price,
            shopOffers: nextOffers,
            equipmentInventory: { ...st.equipmentInventory, [inst.uid]: inst },
            toastMessage: `购入军械【${def.name}】！可在军营「军械装备库」一键配装。`,
          });
        }
      },

      chooseShrineRelic: (relicId) => {
        const st = get();
        if (st.relicIds.includes(relicId)) return;
        set({
          relicIds: [...st.relicIds, relicId],
          toastMessage: `古老祭坛赐予遗物【${relicRegistry.get(relicId)?.name ?? ''}】！`,
        });
        get().leaveNonCombatNode();
      },

      chooseShrineBlessingHeal: () => {
        const st = get();
        const nextUnits: Record<string, UnitInstance> = {};
        const newlyReady: string[] = [];
        for (const [id, u] of Object.entries(st.units)) {
          const res = awardUnitXp(u, 115, st.relicIds, st.equipmentInventory);
          nextUnits[id] = { ...res.unit, currentHp: res.unit.maxHp };
          if (res.readyToPromote) newlyReady.push(id);
        }
        set({
          units: nextUnits,
          pendingPromotionUnitIds: mergePromotionQueue(st.pendingPromotionUnitIds, newlyReady),
          toastMessage: '英灵赐福：全军回复满血并获得 +115 经验值！',
        });
        get().leaveNonCombatNode();
      },

      resolveCampaignEventChoice: (choiceId) => {
        const st = get();
        const evt = st.activeCampaignEvent;
        if (!evt || st.eventOutcomeText) return;
        const choice = evt.choices.find((c) => c.id === choiceId);
        if (!choice) return;
        const cost = choice.costGold ?? 0;
        if (cost > 0 && st.gold < cost) {
          set({ toastMessage: `此选项需要 ${cost} 金币，当前军费不足。` });
          return;
        }

        const rng = new SeededRNG(st.runSeed + st.act * 919 + (st.activeStepIndex ?? 0) * 73 + choiceId.length * 19);
        let nextGold = st.gold - cost;
        const nextUnits: Record<string, UnitInstance> = { ...st.units };
        let nextSquads = [...st.squads];
        const nextRelics = [...st.relicIds];
        const nextEq = { ...st.equipmentInventory };
        const newlyReady: string[] = [];
        let outcome = '';
        let forgedDelta = 0;
        let maxForgeNow = st.runStats.maxForgeLevel;

        const pickEquipmentByRarity = (hint?: 'common' | 'rare' | 'legendary') => {
          const all = equipmentRegistry.getAll();
          const filtered = hint ? all.filter((e) => e.rarity === hint) : all;
          return rng.pick(filtered.length > 0 ? filtered : all);
        };

        const pickRelicByRarity = (hint?: 'common' | 'rare' | 'legendary') => {
          const unowned = relicRegistry.getAll().filter((r) => !nextRelics.includes(r.id));
          if (unowned.length === 0) return null;
          const pref = hint ? unowned.filter((r) => r.rarity === hint || (hint === 'rare' && r.rarity === 'legendary')) : unowned;
          return rng.pick(pref.length > 0 ? pref : unowned);
        };

        switch (choice.effectKind) {
          case 'gain_gold': {
            const gain = choice.value ?? 100;
            nextGold += gain;
            outcome = `奇遇收获：军库入账 +${gain} 金币！`;
            break;
          }
          case 'gain_xp': {
            const xp = choice.value ?? 140;
            for (const uid of Object.keys(nextUnits)) {
              const res = awardUnitXp(nextUnits[uid], xp, nextRelics, nextEq);
              nextUnits[uid] = res.unit;
              if (res.readyToPromote) newlyReady.push(uid);
            }
            outcome = `奇遇演练完成：全军所有成员获得 +${xp} 实战经验值！`;
            break;
          }
          case 'heal_all': {
            const xp = choice.value ?? 80;
            for (const uid of Object.keys(nextUnits)) {
              const res = awardUnitXp(nextUnits[uid], xp, nextRelics, nextEq);
              nextUnits[uid] = { ...res.unit, currentHp: res.unit.maxHp };
              if (res.readyToPromote) newlyReady.push(uid);
            }
            outcome = `全军在奇遇中得到充分休整：生命值完全恢复，且全员获得 +${xp} 经验！`;
            break;
          }
          case 'gain_random_relic': {
            const r = pickRelicByRarity(choice.rarityHint);
            if (r) {
              nextRelics.push(r.id);
              outcome = `奇遇赐福：获得遗物【${r.name}】（${r.description}）！`;
            } else {
              nextGold += 150;
              outcome = '你已集齐全部遗物，古老宝匣化为 +150 金币军费！';
            }
            break;
          }
          case 'gain_random_equipment': {
            const def = pickEquipmentByRarity(choice.rarityHint);
            const inst = makeEquipmentInstance(def.id);
            nextEq[inst.uid] = inst;
            outcome = `奇遇缴获：获得个人军械【${def.name}】（${def.description}）！已入库军械库。`;
            break;
          }
          case 'forge_best_equipment': {
            const addLv = choice.value ?? 1;
            const rarityRank = { legendary: 3, rare: 2, common: 1 };
            const candidates = Object.values(nextEq)
              .filter((e) => (e.enhanceLevel ?? 0) < 5)
              .sort((a, b) => {
                const da = equipmentRegistry.get(a.defId);
                const db = equipmentRegistry.get(b.defId);
                return (rarityRank[db?.rarity ?? 'common'] - rarityRank[da?.rarity ?? 'common']) || ((b.enhanceLevel ?? 0) - (a.enhanceLevel ?? 0));
              });
            if (candidates.length > 0) {
              const target = candidates[0];
              const nextLv = Math.min(5, (target.enhanceLevel ?? 0) + addLv);
              nextEq[target.uid] = { ...target, enhanceLevel: nextLv };
              forgedDelta += 1;
              maxForgeNow = Math.max(maxForgeNow, nextLv);
              const def = equipmentRegistry.get(target.defId);
              outcome = `熔炉淬火成功！【${def?.name ?? '军械'}】精炼提升至 +${nextLv}，属性大幅飞跃！`;
            } else {
              const def = pickEquipmentByRarity('rare');
              const inst = makeEquipmentInstance(def.id);
              nextEq[inst.uid] = inst;
              outcome = `炉火重铸出全新稀有军械【${def.name}】！`;
            }
            break;
          }
          case 'upgrade_random_doctrine': {
            const upgradable = nextSquads.filter((sq) => (sq.doctrineLevel ?? 1) < 3);
            if (upgradable.length > 0) {
              const targetSq = upgradable[0];
              const nextLv = ((targetSq.doctrineLevel ?? 1) + 1) as 2 | 3;
              const doc = doctrineRegistry.get(targetSq.doctrineId ?? 'turtle_phalanx');
              nextSquads = nextSquads.map((sq) =>
                sq.id === targetSq.id ? { ...sq, doctrineLevel: nextLv } : sq
              );
              outcome = `阵法悟道！【${targetSq.name}】的【${doc?.name ?? '战团阵法'}】免费晋升至 Lv.${nextLv}！`;
            } else {
              nextGold += 150;
              outcome = '全军阵法均已炉火纯青，改获军团赏金 +150 金币！';
            }
            break;
          }
          case 'recruit_veteran': {
            const playable = classRegistry.getAll().filter((c) => !c.enemyOnly);
            const targetTier: 1 | 2 | 3 = st.act >= 8 ? 3 : st.act >= 4 ? 2 : 1;
            const pool = playable.filter((c) => c.tier === targetTier);
            const cls = rng.pick(pool.length > 0 ? pool : playable);
            const startLv =
              targetTier === 3 ? Math.min(30, 3 + (st.act - 8) * 5) : targetTier === 2 ? Math.min(30, 3 + (st.act - 4) * 7) : Math.min(18, 2 + (st.act - 1) * 6);
            const existingNames = new Set(Object.values(nextUnits).map((u) => u.name));
            const vet = createUnitInstance(cls.id, startLv, {
              faction: 'player',
              seedIndex: rng.int(1, 500),
              usedNames: existingNames,
            });
            nextUnits[vet.id] = vet;
            outcome = `女杰投效！【${cls.tier}阶 · ${cls.name}】${vet.name}（Lv.${vet.level}）已加入我军预备营！`;
            break;
          }
          case 'gamble_treasure': {
            if (rng.chance(65)) {
              if (rng.chance(50)) {
                const def = pickEquipmentByRarity('legendary');
                const inst = makeEquipmentInstance(def.id);
                nextEq[inst.uid] = inst;
                outcome = `大获全胜！圣印掷出，你赢下了传说军械【${def.name}】！`;
              } else {
                const r = pickRelicByRarity('legendary');
                if (r) {
                  nextRelics.push(r.id);
                  outcome = `大获全胜！独眼旅人愿赌服输，献上圣物【${r.name}】！`;
                } else {
                  nextGold += 180;
                  outcome = '大获全胜！赢得彩金 +180 金币！';
                }
              }
            } else {
              for (const uid of Object.keys(nextUnits)) {
                const res = awardUnitXp(nextUnits[uid], 110, nextRelics, nextEq);
                nextUnits[uid] = res.unit;
                if (res.readyToPromote) newlyReady.push(uid);
              }
              outcome = '差之毫厘惜败一局，旅人笑着赠你一卷兵法心得：全军获得 +110 经验值！';
            }
            break;
          }
        }

        soundEngine.playSfx('victory');
        set({
          gold: nextGold,
          units: nextUnits,
          squads: nextSquads,
          relicIds: nextRelics,
          equipmentInventory: nextEq,
          pendingPromotionUnitIds: mergePromotionQueue(st.pendingPromotionUnitIds, newlyReady),
          eventOutcomeText: outcome,
          runStats: {
            ...st.runStats,
            eventsResolved: st.runStats.eventsResolved + 1,
            equipmentForged: st.runStats.equipmentForged + forgedDelta,
            maxForgeLevel: maxForgeNow,
          },
          toastMessage: outcome,
        });
      },

      claimFeatReward: (featId) => {
        const st = get();
        if (st.claimedFeatIds.includes(featId)) return;
        const feat = ALL_FEATS.find((f) => f.id === featId);
        if (!feat) return;
        const prog = evaluateFeatProgress(feat, {
          act: st.act,
          isEndlessMode: st.isEndlessMode,
          units: st.units,
          squads: st.squads,
          relicIds: st.relicIds,
          equipmentInventory: st.equipmentInventory,
          runStats: st.runStats,
        });
        if (!prog.completed) return;

        const nextUnits = { ...st.units };
        const newlyReady: string[] = [];
        if (feat.rewardXp && feat.rewardXp > 0) {
          for (const uid of Object.keys(nextUnits)) {
            const res = awardUnitXp(nextUnits[uid], feat.rewardXp, st.relicIds, st.equipmentInventory);
            nextUnits[uid] = res.unit;
            if (res.readyToPromote) newlyReady.push(uid);
          }
        }

        const nextEq = { ...st.equipmentInventory };
        let gearMsg = '';
        if (feat.rewardEquipmentRarity) {
          const pool = equipmentRegistry
            .getAll()
            .filter((e) => e.rarity === feat.rewardEquipmentRarity);
          const rng = new SeededRNG(st.runSeed + featId.length * 131 + st.claimedFeatIds.length * 37);
          const def = rng.pick(pool.length > 0 ? pool : equipmentRegistry.getAll());
          const inst = makeEquipmentInstance(def.id);
          nextEq[inst.uid] = inst;
          gearMsg = `、军械【${def.name}】`;
        }

        soundEngine.playSfx('victory');
        set({
          gold: st.gold + feat.rewardGold,
          units: nextUnits,
          equipmentInventory: nextEq,
          claimedFeatIds: [...st.claimedFeatIds, featId],
          pendingPromotionUnitIds: mergePromotionQueue(st.pendingPromotionUnitIds, newlyReady),
          toastMessage: `已领取战功【${feat.title}】奖赏：+${feat.rewardGold} G${
            feat.rewardXp ? `、全军 +${feat.rewardXp} XP` : ''
          }${gearMsg}！`,
        });
      },

      leaveNonCombatNode: () => {
        const st = get();
        if (!st.chapterCampaign || st.activeStepIndex === null) {
          set({ screen: 'campaign', interludeFullCampDone: false });
          return;
        }
        const idx = st.activeStepIndex;
        const steps = st.chapterCampaign.steps.map((s, i) =>
          i === idx ? { ...s, cleared: true } : s
        );
        const nextIdx = Math.min(steps.length - 1, idx + 1);
        set({
          screen: 'campaign',
          chapterCampaign: {
            ...st.chapterCampaign,
            steps,
            currentStepIndex: nextIdx,
          },
          activeStepIndex: null,
          interludeFullCampDone: false,
        });
      },

      // -------------------- Roster, Officer Ranks, Equipment, Doctrines & Promotion --------------------
      createNewSquad: (leaderUnitId) => {
        const st = get();
        if (st.squads.length >= MAX_PLAYER_SQUADS) {
          set({ toastMessage: `最多同时编组 ${MAX_PLAYER_SQUADS} 支远征战团。` });
          return;
        }
        const assignedIds = new Set(st.squads.flatMap((s) => s.unitIds));
        const reserveUnits = Object.values(st.units).filter((u) => !assignedIds.has(u.id));

        const chosenLeader = leaderUnitId
          ? st.units[leaderUnitId]
          : [...reserveUnits].sort((a, b) => {
              const rDiff =
                getOfficerRankDef(b.officerRank).order - getOfficerRankDef(a.officerRank).order;
              if (rDiff !== 0) return rDiff;
              const pDiff = Number(Boolean(b.isProtagonist)) - Number(Boolean(a.isProtagonist));
              if (pDiff !== 0) return pDiff;
              return b.level - a.level;
            })[0];

        if (!chosenLeader) {
          set({
            toastMessage: '预备营当前没有闲置成员可担任新队长，可先从现有战团调出一名成员或招募新兵。',
          });
          return;
        }
        if (assignedIds.has(chosenLeader.id)) {
          set({
            toastMessage: `${chosenLeader.name} 已在其它战团中，请先将其移出再任命为新队长。`,
          });
          return;
        }

        const cls = classRegistry.get(chosenLeader.classId);
        const startCol: GridCol =
          cls && (cls.role === 'ranged' || cls.role === 'arcane' || cls.role === 'support') ? 0 : 2;
        const nextUnits: Record<string, UnitInstance> = {
          ...st.units,
          [chosenLeader.id]: { ...chosenLeader, row: 1, col: startCol },
        };

        const idx = st.squads.length + 1;
        const bannerColors = [
          '#1e3a5f',
          '#2c4c3b',
          '#4c2c52',
          '#5c3d1e',
          '#3b242c',
          '#1f3f4a',
          '#2e3c5c',
          '#52341c',
        ];
        const rankDef = getOfficerRankDef(chosenLeader.officerRank);
        const newSquad: Squad = {
          id: `psquad_${Date.now().toString(36)}`,
          name: `${chosenLeader.name}战团`,
          faction: 'player',
          leaderUnitId: chosenLeader.id,
          unitIds: [chosenLeader.id],
          mapX: 1,
          mapY: 2,
          hasMoved: false,
          hasActed: false,
          morale: 100,
          bannerColor: bannerColors[(idx - 1) % bannerColors.length],
          doctrineId: 'turtle_phalanx',
          doctrineLevel: 1,
        };
        const synced = syncSquadAutoNames([...st.squads, newSquad], nextUnits);
        const created = synced[synced.length - 1];
        soundEngine.playSfx('click');
        set({
          units: nextUnits,
          squads: synced,
          toastMessage: `已免费组建【${created.name}】（队长官职：${rankDef.name}，编制上限 ${rankDef.maxMembers} 人）！`,
        });
      },

      disbandSquad: (squadId) => {
        const st = get();
        if (st.squads.length <= 1) {
          set({ toastMessage: '至少需要保留 1 支远征小队。' });
          return;
        }
        const target = st.squads.find((s) => s.id === squadId);
        if (!target) return;
        const nextUnits = { ...st.units };
        for (const uid of target.unitIds) {
          if (nextUnits[uid]) {
            nextUnits[uid] = { ...nextUnits[uid], row: undefined, col: undefined };
          }
        }
        set({
          units: nextUnits,
          squads: syncSquadAutoNames(
            st.squads.filter((s) => s.id !== squadId),
            nextUnits
          ),
          toastMessage: `已解散【${target.name}】，成员已返回预备营。`,
        });
      },

      renameSquad: (squadId, newName) => {
        const st = get();
        const trimmed = newName.trim();
        const updated = st.squads.map((sq) => {
          if (sq.id !== squadId) return sq;
          if (!trimmed) {
            return { ...sq, customName: false };
          }
          return { ...sq, name: trimmed, customName: true };
        });
        const synced = syncSquadAutoNames(updated, st.units);
        const target = synced.find((s) => s.id === squadId);
        set({
          squads: synced,
          toastMessage: trimmed
            ? `战团已更名为【${target?.name ?? trimmed}】。`
            : `已恢复自动随队长命名：【${target?.name ?? ''}】。`,
        });
      },

      placeUnitInSquad: (squadId, unitId, row, col) => {
        const st = get();
        const squad = st.squads.find((s) => s.id === squadId);
        const unit = st.units[unitId];
        if (!squad || !unit) return;

        const check = canPlaceUnitInSquad(squad, unit, row, col, st.units);
        if (!check.ok) {
          set({ toastMessage: check.reason ?? '无法编入该位置' });
          return;
        }

        const nextUnits = { ...st.units };
        const alreadyInSquad = squad.unitIds.includes(unitId);

        const occupantId = squad.unitIds.find((id) => {
          const u = nextUnits[id];
          return u && u.id !== unitId && u.row === row && u.col === col;
        });

        if (occupantId && alreadyInSquad) {
          nextUnits[occupantId] = {
            ...nextUnits[occupantId],
            row: unit.row,
            col: unit.col,
          };
        }

        nextUnits[unitId] = { ...unit, row, col };

        let extraNotice: string | null = null;
        const rawSquads = st.squads.map((sq) => {
          if (sq.id === squadId) {
            const ids = sq.unitIds.includes(unitId) ? sq.unitIds : [...sq.unitIds, unitId];
            const validLeader =
              sq.leaderUnitId && ids.includes(sq.leaderUnitId)
                ? sq.leaderUnitId
                : pickBestLeaderFromIds(ids, nextUnits);
            return { ...sq, unitIds: ids, leaderUnitId: validLeader };
          }
          if (sq.unitIds.includes(unitId)) {
            const filtered = sq.unitIds.filter((id) => id !== unitId);
            if (sq.leaderUnitId === unitId) {
              const replacementCaptain = pickBestLeaderFromIds(filtered, nextUnits);
              if (replacementCaptain) {
                const trimmed = trimSquadToCaptainCap(
                  { ...sq, unitIds: filtered, leaderUnitId: replacementCaptain },
                  nextUnits
                );
                if (trimmed.removedNames.length > 0) {
                  extraNotice = `原战团新队长编制上限不足，${trimmed.removedNames.join('、')} 已退回预备营。`;
                }
                return trimmed.squad;
              }
              return { ...sq, unitIds: [], leaderUnitId: '' };
            }
            return { ...sq, unitIds: filtered };
          }
          return sq;
        });

        const nextSquads = syncSquadAutoNames(rawSquads, nextUnits);
        set({
          units: nextUnits,
          squads: nextSquads,
          ...(extraNotice ? { toastMessage: extraNotice } : {}),
        });
      },

      removeUnitFromSquad: (squadId, unitId) => {
        const st = get();
        const unit = st.units[unitId];
        const sq = st.squads.find((s) => s.id === squadId);
        if (!unit || !sq) return;

        const nextUnits: Record<string, UnitInstance> = {
          ...st.units,
          [unitId]: { ...unit, row: undefined, col: undefined },
        };

        let notice: string | null = null;
        const rawSquads = st.squads.map((s) => {
          if (s.id !== squadId) return s;
          const filtered = s.unitIds.filter((id) => id !== unitId);
          if (s.leaderUnitId === unitId) {
            const replacement = pickBestLeaderFromIds(filtered, nextUnits);
            if (replacement) {
              const trimmed = trimSquadToCaptainCap(
                { ...s, unitIds: filtered, leaderUnitId: replacement },
                nextUnits
              );
              if (trimmed.removedNames.length > 0) {
                notice = `新队长 ${nextUnits[replacement]?.name ?? ''} 编制上限不足，${trimmed.removedNames.join('、')} 已自动退回预备营。`;
              }
              return trimmed.squad;
            }
            return { ...s, unitIds: [], leaderUnitId: '' };
          }
          return { ...s, unitIds: filtered };
        });

        set({
          units: nextUnits,
          squads: syncSquadAutoNames(rawSquads, nextUnits),
          ...(notice ? { toastMessage: notice } : {}),
        });
      },

      setSquadLeader: (squadId, unitId) => {
        const st = get();
        const u = st.units[unitId];
        if (!canUnitBeCaptain(u)) return;
        const nextUnits = { ...st.units };
        let trimmedNote = '';
        const rawSquads = st.squads.map((sq) => {
          if (sq.id !== squadId || !sq.unitIds.includes(unitId)) return sq;
          const trimmed = trimSquadToCaptainCap({ ...sq, leaderUnitId: unitId }, nextUnits);
          if (trimmed.removedNames.length > 0) {
            trimmedNote = `（因新队长官职上限，${trimmed.removedNames.join('、')} 已退回预备营）`;
          }
          return trimmed.squad;
        });
        const synced = syncSquadAutoNames(rawSquads, nextUnits);
        const target = synced.find((s) => s.id === squadId);
        const rankDef = getOfficerRankDef(u.officerRank);
        set({
          units: nextUnits,
          squads: synced,
          toastMessage: `已任命 ${u.name}（${rankDef.name}·限 ${rankDef.maxMembers} 人）为【${target?.name ?? '小队'}】队长！${trimmedNote}`,
        });
      },

      assignOfficerRank: (unitId, rankId) => {
        const st = get();
        const u = st.units[unitId];
        if (!u) return;
        const check = canAssignOfficerRank(unitId, rankId, st.act, st.units);
        if (!check.ok) {
          set({ toastMessage: check.reason ?? '无法封授该官职' });
          return;
        }
        const nextUnits: Record<string, UnitInstance> = {
          ...st.units,
          [unitId]: { ...u, officerRank: rankId },
        };
        const trimmedAll: string[] = [];
        const nextSquads = st.squads.map((sq) => {
          if (sq.leaderUnitId !== unitId) return sq;
          const trimmed = trimSquadToCaptainCap(sq, nextUnits);
          trimmedAll.push(...trimmed.removedNames);
          return trimmed.squad;
        });
        const rankDef = getOfficerRankDef(rankId);
        soundEngine.playSfx('click');
        set({
          units: nextUnits,
          squads: nextSquads,
          toastMessage:
            trimmedAll.length > 0
              ? `已将 ${u.name} 封授为【${rankDef.name}】（上限 ${rankDef.maxMembers} 人），超编成员 ${trimmedAll.join('、')} 已安全返回预备营。`
              : `已免费封授 ${u.name} 为【${rankDef.name}】（带队上限 ${rankDef.maxMembers} 人 · ${rankDef.auraDescription}）！`,
        });
      },

      dismissReserveUnit: (unitId, mode) => {
        const st = get();
        const u = st.units[unitId];
        if (!u) return;
        if (u.isProtagonist) {
          set({ toastMessage: '★铁誓主角团成员不可遣散！' });
          return;
        }
        const inSquad = st.squads.some((sq) => sq.unitIds.includes(unitId));
        if (inSquad) {
          set({ toastMessage: '请先将该成员移出战团返回预备营，再进行遣散整编。' });
          return;
        }
        const cls = classRegistry.get(u.classId);
        const tier = cls?.tier ?? 1;
        const nextUnits: Record<string, UnitInstance> = {};
        for (const [id, item] of Object.entries(st.units)) {
          if (id !== unitId) nextUnits[id] = item;
        }
        if (mode === 'gold') {
          const goldRefund = Math.round((tier === 3 ? 110 : tier === 2 ? 70 : 40) + u.level * 2.5);
          soundEngine.playSfx('click');
          set({
            units: nextUnits,
            gold: st.gold + goldRefund,
            pendingPromotionUnitIds: st.pendingPromotionUnitIds.filter((id) => id !== unitId),
            toastMessage: `已遣散 ${u.name}，回收军备资金 +${goldRefund} G（其佩戴装备已自动归还军械库）。`,
          });
        } else {
          const xpBook = Math.round((tier === 3 ? 180 : tier === 2 ? 120 : 75) + u.level * 4);
          const newlyReady: string[] = [];
          for (const id of Object.keys(nextUnits)) {
            const res = awardUnitXp(nextUnits[id], xpBook, st.relicIds, st.equipmentInventory);
            nextUnits[id] = res.unit;
            if (res.readyToPromote) newlyReady.push(id);
          }
          soundEngine.playSfx('click');
          set({
            units: nextUnits,
            pendingPromotionUnitIds: mergePromotionQueue(
              st.pendingPromotionUnitIds.filter((id) => id !== unitId),
              newlyReady
            ),
            toastMessage: `${u.name} 退居二线担任教官：全军所有现役成员获得 +${xpBook} 实战经验值！`,
          });
        }
      },

      equipItem: (unitId, equipUid) => {
        const st = get();
        const u = st.units[unitId];
        const inst = st.equipmentInventory[equipUid];
        if (!u || !inst) return;
        const def = equipmentRegistry.get(inst.defId);
        if (!def) return;

        const nextUnits: Record<string, UnitInstance> = { ...st.units };
        // Unequip from previous holder if someone else wore it
        for (const [otherId, other] of Object.entries(nextUnits)) {
          if (otherId === unitId) continue;
          if (other.weaponUid === equipUid || other.accessoryUid === equipUid) {
            const stripped: UnitInstance = {
              ...other,
              weaponUid: other.weaponUid === equipUid ? undefined : other.weaponUid,
              accessoryUid: other.accessoryUid === equipUid ? undefined : other.accessoryUid,
            };
            const s = computeUnitStats(stripped, st.relicIds, undefined, {
              equipmentByUid: st.equipmentInventory,
            });
            nextUnits[otherId] = {
              ...stripped,
              maxHp: s.maxHp,
              currentHp: Math.min(s.maxHp, stripped.currentHp),
            };
          }
        }

        const updated: UnitInstance = {
          ...u,
          ...(def.slot === 'weapon' ? { weaponUid: equipUid } : { accessoryUid: equipUid }),
        };
        const stats = computeUnitStats(updated, st.relicIds, undefined, {
          equipmentByUid: st.equipmentInventory,
        });
        const hpDiff = Math.max(0, stats.maxHp - u.maxHp);
        nextUnits[unitId] = {
          ...updated,
          maxHp: stats.maxHp,
          currentHp: Math.min(stats.maxHp, Math.max(1, u.currentHp + hpDiff)),
        };

        soundEngine.playSfx('click');
        set({
          units: nextUnits,
          toastMessage: `${u.name} 已装备【${def.name}】！`,
        });
      },

      unequipItem: (unitId, slot) => {
        const st = get();
        const u = st.units[unitId];
        if (!u) return;
        const updated: UnitInstance = {
          ...u,
          ...(slot === 'weapon' ? { weaponUid: undefined } : { accessoryUid: undefined }),
        };
        const stats = computeUnitStats(updated, st.relicIds, undefined, {
          equipmentByUid: st.equipmentInventory,
        });
        set({
          units: {
            ...st.units,
            [unitId]: {
              ...updated,
              maxHp: stats.maxHp,
              currentHp: Math.min(stats.maxHp, updated.currentHp),
            },
          },
          toastMessage: `${u.name} 已卸下${slot === 'weapon' ? '武器' : '饰品'}。`,
        });
      },

      enhanceEquipment: (equipUid) => {
        const st = get();
        const inst = st.equipmentInventory[equipUid];
        if (!inst) return;
        const def = equipmentRegistry.get(inst.defId);
        if (!def) return;
        const currLv = inst.enhanceLevel ?? 0;
        if (currLv >= 5) {
          set({ toastMessage: `【${def.name}】已达最高精炼等级 +5！` });
          return;
        }
        const forgeCosts = [60, 100, 155, 220, 310];
        const cost = forgeCosts[currLv] ?? 200;
        if (st.gold < cost) {
          set({ toastMessage: `锻造精炼至 +${currLv + 1} 需要 ${cost} 金币，当前军费不足。` });
          return;
        }
        const nextLv = currLv + 1;
        const nextEq: Record<string, EquipmentInstance> = {
          ...st.equipmentInventory,
          [equipUid]: { ...inst, enhanceLevel: nextLv },
        };
        // Recompute holder maxHp if equipped
        const nextUnits: Record<string, UnitInstance> = { ...st.units };
        for (const [uid, u] of Object.entries(nextUnits)) {
          if (u.weaponUid === equipUid || u.accessoryUid === equipUid) {
            const stats = computeUnitStats(u, st.relicIds, undefined, { equipmentByUid: nextEq });
            const hpDiff = Math.max(0, stats.maxHp - u.maxHp);
            nextUnits[uid] = {
              ...u,
              maxHp: stats.maxHp,
              currentHp: Math.min(stats.maxHp, u.currentHp + hpDiff),
            };
          }
        }
        soundEngine.playSfx('promote');
        set({
          gold: st.gold - cost,
          equipmentInventory: nextEq,
          units: nextUnits,
          runStats: {
            ...st.runStats,
            equipmentForged: st.runStats.equipmentForged + 1,
            maxForgeLevel: Math.max(st.runStats.maxForgeLevel, nextLv),
          },
          toastMessage: `铁匠锻造成功！【${def.name}】已精炼至 +${nextLv}（属性 +${nextLv * 22}%）！`,
        });
      },

      autoEquipUnits: (unitIds) => {
        const st = get();
        const targets =
          unitIds && unitIds.length > 0
            ? unitIds.filter((id) => Boolean(st.units[id]))
            : st.squads.flatMap((sq) => sq.unitIds);
        if (targets.length === 0) return;

        const { assignments, equippedCount, unassignedCount } = computeSmartAutoEquip(
          targets,
          st.units,
          st.equipmentInventory
        );
        if (equippedCount === 0) {
          set({
            toastMessage:
              unassignedCount > 0
                ? `当前 ${unassignedCount} 件无主装备没有对应的第一优先职业空位，请手动按需选配。`
                : '当前没有可自动分配的无主装备（已有装备均保持不变）。',
          });
          return;
        }

        const nextUnits: Record<string, UnitInstance> = { ...st.units };
        for (const [uid, assign] of Object.entries(assignments)) {
          const u = nextUnits[uid];
          if (!u) continue;
          const updated: UnitInstance = {
            ...u,
            weaponUid: assign.weaponUid ?? u.weaponUid,
            accessoryUid: assign.accessoryUid ?? u.accessoryUid,
          };
          const stats = computeUnitStats(updated, st.relicIds, undefined, {
            equipmentByUid: st.equipmentInventory,
          });
          const hpDiff = Math.max(0, stats.maxHp - u.maxHp);
          nextUnits[uid] = {
            ...updated,
            maxHp: stats.maxHp,
            currentHp: Math.min(stats.maxHp, Math.max(1, u.currentHp + hpDiff)),
          };
        }

        soundEngine.playSfx('click');
        set({
          units: nextUnits,
          toastMessage:
            unassignedCount > 0
              ? `精准配装完成：已为第一优先职业空位装备 ${equippedCount} 件无主装备，其余 ${unassignedCount} 件留待手动选配。`
              : `精准配装完成：已将全部 ${equippedCount} 件无主装备精准配给对应第一优先职业！`,
        });
      },

      setSquadDoctrine: (squadId, doctrineId) => {
        const st = get();
        const doc = doctrineRegistry.get(doctrineId);
        if (!doc) return;
        soundEngine.playSfx('click');
        set({
          squads: st.squads.map((sq) =>
            sq.id === squadId ? { ...sq, doctrineId, doctrineLevel: sq.doctrineLevel ?? 1 } : sq
          ),
          toastMessage: `战团阵法已切换为【${doc.name}】！`,
        });
      },

      upgradeSquadDoctrine: (squadId) => {
        const st = get();
        const sq = st.squads.find((s) => s.id === squadId);
        if (!sq) return;
        const docId: SquadDoctrineId = sq.doctrineId ?? 'turtle_phalanx';
        const doc = doctrineRegistry.get(docId);
        if (!doc) return;
        const currLv = sq.doctrineLevel ?? 1;
        if (currLv >= 3) {
          set({ toastMessage: `【${doc.name}】已达最高等级 Lv.3！` });
          return;
        }
        const cost = currLv === 1 ? doc.upgradeCosts[0] : doc.upgradeCosts[1];
        if (st.gold < cost) {
          set({ toastMessage: `升级阵法至 Lv.${currLv + 1} 需要 ${cost} 金币，当前军费不足。` });
          return;
        }
        const nextLv = (currLv + 1) as 2 | 3;
        soundEngine.playSfx('promote');
        set({
          gold: st.gold - cost,
          squads: st.squads.map((s) =>
            s.id === squadId ? { ...s, doctrineId: docId, doctrineLevel: nextLv } : s
          ),
          toastMessage: `【${sq.name}】的阵法【${doc.name}】已晋升至 Lv.${nextLv}！`,
        });
      },

      promoteRosterUnit: (unitId, targetClassId) => {
        const st = get();
        const unit = st.units[unitId];
        if (!unit) return;
        const check = canPromoteUnit(unit, targetClassId);
        if (!check.ok) {
          set({ toastMessage: check.reason ?? '尚未满足转职条件' });
          return;
        }
        const targetCls = classRegistry.get(targetClassId);
        if (!targetCls) return;
        const cost = targetCls.promoteCost ?? (targetCls.tier === 3 ? 140 : 75);
        if (st.gold < cost) {
          set({ toastMessage: `转职需要 ${cost} 金币，当前军费不足。` });
          return;
        }

        const promoted = promoteUnit(unit, targetClassId);
        const eqStats = computeUnitStats(promoted, st.relicIds, undefined, {
          equipmentByUid: st.equipmentInventory,
        });
        promoted.maxHp = eqStats.maxHp;
        promoted.currentHp = Math.min(eqStats.maxHp, Math.max(promoted.currentHp, Math.round(eqStats.maxHp * 0.85)));

        soundEngine.playSfx('promote');
        set({
          gold: st.gold - cost,
          units: { ...st.units, [unitId]: promoted },
          pendingPromotionUnitIds: st.pendingPromotionUnitIds.filter((id) => id !== unitId),
          toastMessage: `${promoted.name} 已成功转职为【${targetCls.tier}阶 · ${targetCls.name}】！属性完整保留，等级重置为 Lv.1！`,
        });
      },

      dismissPromotionPopup: (unitId) => {
        const st = get();
        if (!unitId) {
          set({ pendingPromotionUnitIds: [] });
          return;
        }
        set({
          pendingPromotionUnitIds: st.pendingPromotionUnitIds.filter((id) => id !== unitId),
        });
      },

      updateUnitProfile: (unitId, profile) => {
        const st = get();
        const existing = st.units[unitId];
        if (!existing) return;
        const cleanName = profile.name.trim() || existing.name;
        const nextUnits: Record<string, UnitInstance> = {
          ...st.units,
          [unitId]: {
            ...existing,
            name: cleanName,
            gender: profile.gender,
            bio: profile.bio.trim(),
          },
        };
        set({
          units: nextUnits,
          squads: syncSquadAutoNames(st.squads, nextUnits),
          toastMessage: `已更新 ${cleanName} 的人物资料。`,
        });
      },

      // -------------------- Tactical Big-Map Deployment & Combat Actions --------------------
      placeDeployingSquad: (squadId, x, y) => {
        const st = get();
        if (!st.tacticalMap || st.tacticalMap.phase !== 'deploy') return;
        const isZone = st.tacticalMap.deploymentZones.some((z) => z.x === x && z.y === y);
        if (!isZone) return;
        const mover = st.squads.find((s) => s.id === squadId);
        if (!mover || !st.tacticalMap.playerSquadsDeployed.includes(squadId)) return;

        const occupant = st.squads.find(
          (s) =>
            s.id !== squadId &&
            st.tacticalMap!.playerSquadsDeployed.includes(s.id) &&
            s.mapX === x &&
            s.mapY === y
        );

        soundEngine.playSfx('click');
        set({
          squads: st.squads.map((s) => {
            if (s.id === squadId) return { ...s, mapX: x, mapY: y };
            if (occupant && s.id === occupant.id) return { ...s, mapX: mover.mapX, mapY: mover.mapY };
            return s;
          }),
        });
      },

      confirmDeploymentStartBattle: () => {
        const st = get();
        if (!st.tacticalMap || st.tacticalMap.phase !== 'deploy') return;
        if (st.tacticalMap.playerSquadsDeployed.length === 0) {
          set({ toastMessage: '请至少部署 1 支战团后再开战！' });
          return;
        }
        soundEngine.playSfx('click');
        set({
          tacticalMap: {
            ...st.tacticalMap,
            phase: 'player',
            battleLog: [
              ...st.tacticalMap.battleLog.slice(-18),
              `══ 第 1 回合 · 我军阶段（${st.tacticalMap.playerSquadsDeployed.length} 支战团出击！）══`,
            ],
          },
          phaseBanner: {
            text: 'PLAYER PHASE',
            subtext: '第 1 回合 · 我军行动',
            tone: 'player',
          },
        });
      },

      selectSquad: (squadId) => {
        const st = get();
        if (st.pendingMoveUndo && squadId !== st.pendingMoveUndo.squadId) {
          const { squadId: undoId, fromX, fromY } = st.pendingMoveUndo;
          set({
            squads: st.squads.map((sq) =>
              sq.id === undoId
                ? { ...sq, mapX: fromX, mapY: fromY, hasMoved: false, hasActed: false }
                : sq
            ),
            pendingMoveUndo: null,
            selectedSquadId: squadId,
          });
          return;
        }
        set({ selectedSquadId: squadId });
      },

      moveSelectedSquad: (x, y) => {
        const st = get();
        if (!st.tacticalMap || st.tacticalMap.phase !== 'player' || !st.selectedSquadId) return;
        const squad = st.squads.find((s) => s.id === st.selectedSquadId);
        if (!squad || squad.hasMoved || squad.hasActed) return;
        if (!st.tacticalMap.playerSquadsDeployed.includes(squad.id)) return;

        const deployedPlayers = st.squads.filter((s) =>
          st.tacticalMap!.playerSquadsDeployed.includes(s.id)
        );
        const allUnits = { ...st.units, ...st.tacticalMap.enemyUnits };
        const allSquads = [...deployedPlayers, ...st.tacticalMap.enemySquads];
        const reachable = getReachableTiles(st.tacticalMap, squad, allSquads, allUnits, st.relicIds);
        if (!reachable.has(`${x},${y}`)) return;

        const fromX = squad.mapX;
        const fromY = squad.mapY;
        const movedActually = fromX !== x || fromY !== y;

        const nextSquads = st.squads.map((sq) =>
          sq.id === squad.id ? { ...sq, mapX: x, mapY: y, hasMoved: true } : sq
        );

        soundEngine.playSfx('click');

        // Classic SRPG Move-Aim-Undo: always keep the moved squad active & undoable until player commits attack/action/wait!
        set({
          squads: nextSquads,
          selectedSquadId: squad.id,
          pendingMoveUndo: movedActually ? { squadId: squad.id, fromX, fromY } : null,
          tacticalMap: {
            ...st.tacticalMap,
            battleLog: [
              ...st.tacticalMap.battleLog.slice(-18),
              `${squad.name} 试探行军至 (${x + 1}, ${y + 1})（未发起进攻前可随时撤回）。`,
            ],
          },
        });
      },

      undoSelectedSquadMove: () => {
        const st = get();
        if (!st.tacticalMap || st.tacticalMap.phase !== 'player' || !st.pendingMoveUndo) return;
        const { squadId, fromX, fromY } = st.pendingMoveUndo;
        const sq = st.squads.find((s) => s.id === squadId);
        if (!sq || sq.hasActed) {
          set({ pendingMoveUndo: null });
          return;
        }
        soundEngine.playSfx('click');
        set({
          squads: st.squads.map((s) =>
            s.id === squadId
              ? { ...s, mapX: fromX, mapY: fromY, hasMoved: false, hasActed: false }
              : s
          ),
          selectedSquadId: squadId,
          pendingMoveUndo: null,
        });
      },

      captureWithSelectedSquad: () => {
        const st = get();
        if (!st.tacticalMap || st.tacticalMap.phase !== 'player' || !st.selectedSquadId) return;
        const squad = st.squads.find((s) => s.id === st.selectedSquadId);
        if (!squad || squad.hasActed) return;
        if (!canSquadCaptureTile(st.tacticalMap, squad)) return;

        const tile = st.tacticalMap.tiles[squad.mapY][squad.mapX];
        const terrain = terrainRegistry.get(tile.terrain);
        let captureBonusPct = 0;
        for (const rId of st.relicIds) {
          captureBonusPct += relicRegistry.get(rId)?.modifiers.captureGoldBonusPct ?? 0;
        }
        const baseGold = tile.captureGold ?? (tile.terrain === 'village' ? 55 : 0);
        const goldGain = Math.round(baseGold * (1 + captureBonusPct / 100));

        const nextTiles = st.tacticalMap.tiles.map((row, y) =>
          y !== squad.mapY
            ? row
            : row.map((t, x) =>
                x !== squad.mapX ? t : { ...t, owner: 'player' as const, captureGold: 0 }
              )
        );

        // Capturing a village/fort heals the capturing squad +30% HP!
        const nextUnits = { ...st.units };
        for (const uid of squad.unitIds) {
          const u = nextUnits[uid];
          if (u && u.currentHp > 0) {
            nextUnits[uid] = {
              ...u,
              currentHp: Math.min(u.maxHp, u.currentHp + Math.round(u.maxHp * 0.3)),
            };
          }
        }

        const nextSquads = st.squads.map((sq) =>
          sq.id === squad.id ? { ...sq, hasMoved: true, hasActed: true } : sq
        );

        const logMsg =
          tile.terrain === 'stronghold'
            ? `【${squad.name}】一举攻占敌军本阵，升起铁誓战旗！`
            : `【${squad.name}】光复${terrain.name}！获得军费 +${goldGain} G，本队士气大振回复 30% 生命！`;

        const nextMap: TacticalMapState = {
          ...st.tacticalMap,
          tiles: nextTiles,
          battleLog: [...st.tacticalMap.battleLog.slice(-18), logMsg],
        };

        soundEngine.playSfx('victory');
        const allUnits = { ...nextUnits, ...nextMap.enemyUnits };
        const status = checkTacticalVictory(nextMap, nextSquads, allUnits);

        if (status === 'victory') {
          set({
            gold: st.gold + goldGain,
            units: nextUnits,
            squads: nextSquads,
            tacticalMap: nextMap,
            selectedSquadId: null,
          });
          completeTacticalVictory(get, set);
          return;
        }

        set({
          gold: st.gold + goldGain,
          units: nextUnits,
          squads: nextSquads,
          tacticalMap: nextMap,
          selectedSquadId: null,
          pendingMoveUndo: null,
          toastMessage: logMsg,
        });
        maybeAutoEndPlayerTurn(get);
      },

      interactFeatureWithSelectedSquad: () => {
        const st = get();
        if (!st.tacticalMap || st.tacticalMap.phase !== 'player' || !st.selectedSquadId) return;
        const squad = st.squads.find((s) => s.id === st.selectedSquadId);
        if (!squad || squad.hasActed) return;
        const feat = getInteractableFeatureForSquad(st.tacticalMap, squad);
        if (!feat) return;

        const rng = new SeededRNG(
          st.runSeed + st.tacticalMap.turn * 131 + feat.x * 19 + feat.y * 53
        );
        let nextGold = st.gold;
        let nextRelics = [...st.relicIds];
        let nextEq = { ...st.equipmentInventory };
        let logMsg = '';
        let keepSelected = false;

        const nextFeatures = (st.tacticalMap.features ?? []).map((f) => {
          if (f.id !== feat.id) return f;
          if (f.type === 'treasure_chest') {
            const roll = rng.int(1, 100);
            if (roll <= 62) {
              const eqIds = pickWeightedEquipmentIds(rng, st.act, st.tacticalMap!.battleType !== 'skirmish', 1);
              const def = eqIds[0] ? equipmentRegistry.get(eqIds[0]) : undefined;
              if (def) {
                const inst = makeEquipmentInstance(def.id);
                nextEq[inst.uid] = inst;
                const bonusG = 35 + st.act * 10;
                nextGold += bonusG;
                logMsg = `【${squad.name}】开启战场宝箱！获得军械【${def.name}】与 +${bonusG} G！`;
              }
            } else if (roll <= 85) {
              const unowned = relicRegistry.getAll().filter((r) => !nextRelics.includes(r.id));
              if (unowned.length > 0) {
                const r = rng.pick(unowned);
                nextRelics.push(r.id);
                logMsg = `【${squad.name}】开启战场宝箱！发现失落遗物【${r.name}】！`;
              }
            }
            if (!logMsg) {
              const bigGold = 90 + st.act * 25;
              nextGold += bigGold;
              logMsg = `【${squad.name}】开启军需宝箱，缴获军费 +${bigGold} G！`;
            }
            return { ...f, opened: true };
          }
          if (f.type === 'enemy_barracks') {
            const bonusG = 75 + st.act * 18;
            nextGold += bonusG;
            const eqIds = pickWeightedEquipmentIds(rng, st.act, true, 1);
            const def = eqIds[0] ? equipmentRegistry.get(eqIds[0]) : undefined;
            if (def) {
              const inst = makeEquipmentInstance(def.id);
              nextEq[inst.uid] = inst;
              logMsg = `【${squad.name}】彻底摧毁【${f.label}】！敌军无法再从此出兵，缴获【${def.name}】与 +${bonusG} G！`;
            } else {
              logMsg = `【${squad.name}】彻底摧毁【${f.label}】！缴获军费 +${bonusG} G！`;
            }
            return { ...f, destroyed: true, owner: 'player' as const };
          }
          // ballista_tower capture
          logMsg = `【${squad.name}】成功夺取【${f.label}】控制权！现在可直接向 2~5 格内敌军倾泻弩炮齐射！`;
          keepSelected = true;
          return { ...f, owner: 'player' as const, usedThisTurn: false };
        });

        const nextSquads = keepSelected
          ? st.squads
          : st.squads.map((sq) =>
              sq.id === squad.id ? { ...sq, hasMoved: true, hasActed: true } : sq
            );

        soundEngine.playSfx('victory');
        set({
          gold: nextGold,
          relicIds: nextRelics,
          equipmentInventory: nextEq,
          squads: nextSquads,
          selectedSquadId: keepSelected ? squad.id : null,
          pendingMoveUndo: null,
          runStats: {
            ...st.runStats,
            chestsOpened: st.runStats.chestsOpened + (feat.type === 'treasure_chest' ? 1 : 0),
            barracksDestroyed: st.runStats.barracksDestroyed + (feat.type === 'enemy_barracks' ? 1 : 0),
          },
          tacticalMap: {
            ...st.tacticalMap,
            features: nextFeatures,
            battleLog: [...st.tacticalMap.battleLog.slice(-18), logMsg],
          },
          toastMessage: logMsg,
        });
        if (!keepSelected) maybeAutoEndPlayerTurn(get);
      },

      fireBallistaAtEnemy: (targetSquadId) => {
        const st = get();
        if (!st.tacticalMap || st.tacticalMap.phase !== 'player' || !st.selectedSquadId) return;
        const squad = st.squads.find((s) => s.id === st.selectedSquadId);
        if (!squad || squad.hasActed) return;

        const allUnits = { ...st.units, ...st.tacticalMap.enemyUnits };
        const validTargets = getBallistaTargetsForSquad(st.tacticalMap, squad, allUnits);
        if (!validTargets.includes(targetSquadId)) return;

        const targetSquad = st.tacticalMap.enemySquads.find((e) => e.id === targetSquadId);
        if (!targetSquad) return;

        const nextEnemyUnits = { ...st.tacticalMap.enemyUnits };
        let totalDmg = 0;
        let killed = 0;
        for (const uid of targetSquad.unitIds) {
          const eu = nextEnemyUnits[uid];
          if (!eu || eu.currentHp <= 0) continue;
          const dmg = Math.max(12, Math.round(eu.maxHp * 0.24));
          const nextHp = Math.max(0, eu.currentHp - dmg);
          totalDmg += eu.currentHp - nextHp;
          if (nextHp === 0) killed++;
          nextEnemyUnits[uid] = { ...eu, currentHp: nextHp };
        }

        const nextFeatures = (st.tacticalMap.features ?? []).map((f) =>
          f.type === 'ballista_tower' && f.x === squad.mapX && f.y === squad.mapY
            ? { ...f, usedThisTurn: true }
            : f
        );
        const nextSquads = st.squads.map((sq) =>
          sq.id === squad.id ? { ...sq, hasMoved: true, hasActed: true } : sq
        );

        const logMsg = `【${squad.name}】操控攻城弩炮轰击【${targetSquad.name}】，造成 ${totalDmg} 点齐射伤害${
          killed > 0 ? `并击溃 ${killed} 名敌兵` : ''
        }！`;

        const nextMap: TacticalMapState = {
          ...st.tacticalMap,
          enemyUnits: nextEnemyUnits,
          features: nextFeatures,
          battleLog: [...st.tacticalMap.battleLog.slice(-18), logMsg],
        };

        soundEngine.playSfx('heavy_impact');
        const nextStatsAfterBallista: RunStats = {
          ...st.runStats,
          ballistaKills: st.runStats.ballistaKills + killed,
        };
        const postAllUnits = { ...st.units, ...nextEnemyUnits };
        const status = checkTacticalVictory(nextMap, nextSquads, postAllUnits);
        if (status === 'victory') {
          set({
            squads: nextSquads,
            tacticalMap: nextMap,
            selectedSquadId: null,
            runStats: nextStatsAfterBallista,
          });
          completeTacticalVictory(get, set);
          return;
        }

        set({
          squads: nextSquads,
          tacticalMap: nextMap,
          selectedSquadId: null,
          pendingMoveUndo: null,
          runStats: nextStatsAfterBallista,
          toastMessage: logMsg,
        });
        maybeAutoEndPlayerTurn(get);
      },

      waitSelectedSquad: () => {
        const st = get();
        if (!st.tacticalMap || !st.selectedSquadId) return;
        set({
          squads: st.squads.map((sq) =>
            sq.id === st.selectedSquadId ? { ...sq, hasMoved: true, hasActed: true } : sq
          ),
          selectedSquadId: null,
          pendingMoveUndo: null,
        });
        maybeAutoEndPlayerTurn(get);
      },

      engageEnemySquad: (attackerSquadId, defenderSquadId) => {
        const st = get();
        if (!st.tacticalMap) return;

        const allSquads = [...st.squads, ...st.tacticalMap.enemySquads];
        const attacker = allSquads.find((s) => s.id === attackerSquadId);
        const defender = allSquads.find((s) => s.id === defenderSquadId);
        if (!attacker || !defender) return;

        const allUnits = { ...st.units, ...st.tacticalMap.enemyUnits };
        const atkTerrain = terrainRegistry.get(
          st.tacticalMap.tiles[attacker.mapY][attacker.mapX].terrain
        );
        const defTerrain = terrainRegistry.get(
          st.tacticalMap.tiles[defender.mapY][defender.mapX].terrain
        );

        const battleSeed =
          st.runSeed +
          st.tacticalMap.turn * 977 +
          attacker.mapX * 31 +
          defender.mapY * 131 +
          st.tacticalMap.battleLog.length * 17;

        const bgId =
          st.tacticalMap.battleType === 'story'
            ? 'bg_cathedral_eclipse'
            : defTerrain.backgroundId;

        const result = simulateSquadBattle({
          seed: battleSeed,
          attackerSquad: attacker,
          defenderSquad: defender,
          unitsById: allUnits,
          playerRelicIds: st.relicIds,
          equipmentByUid: st.equipmentInventory,
          enemyAffixes: st.tacticalMap.affixes,
          attackerTerrain: atkTerrain,
          defenderTerrain: defTerrain,
          backgroundId: bgId,
        });

        set({ activeBattleResult: result, pendingMoveUndo: null });
      },

      finishBattleCutscene: () => {
        const st = get();
        if (!st.activeBattleResult || !st.tacticalMap) return;
        const result = st.activeBattleResult;

        const nextPlayerUnits = { ...st.units };
        const nextEnemyUnits = { ...st.tacticalMap.enemyUnits };
        const newlyReady: string[] = [];

        for (const snap of result.finalUnits) {
          if (snap.faction === 'player' && nextPlayerUnits[snap.unitId]) {
            const base = { ...nextPlayerUnits[snap.unitId], currentHp: snap.hp };
            const res = awardUnitXp(base, result.xpEarned, st.relicIds, st.equipmentInventory);
            nextPlayerUnits[snap.unitId] = res.unit;
            if (res.readyToPromote) newlyReady.push(snap.unitId);
          } else if (snap.faction === 'enemy' && nextEnemyUnits[snap.unitId]) {
            nextEnemyUnits[snap.unitId] = {
              ...nextEnemyUnits[snap.unitId],
              currentHp: snap.hp,
            };
          }
        }

        const mergedPromo = mergePromotionQueue(st.pendingPromotionUnitIds, newlyReady);

        const nextSquads = st.squads.map((sq) =>
          sq.id === result.attackerSquadId ? { ...sq, hasMoved: true, hasActed: true } : sq
        );

        const logMsg = `接战结束：输出 ${result.attackerTotalDamage} vs ${result.defenderTotalDamage}，${
          result.winner === 'player' ? '我方占优' : result.winner === 'enemy' ? '敌军反扑' : '僵持'
        }。`;

        const nextMap: TacticalMapState = {
          ...st.tacticalMap,
          enemyUnits: nextEnemyUnits,
          battleLog: [...st.tacticalMap.battleLog.slice(-18), logMsg],
        };

        const playerDealtThisClash =
          st.squads.some((s) => s.id === result.attackerSquadId)
            ? result.attackerTotalDamage
            : result.defenderTotalDamage;
        const nextRunStats: RunStats = {
          ...st.runStats,
          maxSingleBattleDmg: Math.max(st.runStats.maxSingleBattleDmg, playerDealtThisClash),
        };

        const allUnits = { ...nextPlayerUnits, ...nextEnemyUnits };
        const status = checkTacticalVictory(nextMap, nextSquads, allUnits);

        if (status === 'victory') {
          set({
            units: nextPlayerUnits,
            squads: nextSquads,
            tacticalMap: nextMap,
            activeBattleResult: null,
            pendingEnemyTurn: null,
            pendingPromotionUnitIds: mergedPromo,
            runStats: nextRunStats,
          });
          completeTacticalVictory(get, set);
          return;
        }

        if (status === 'defeat') {
          set({
            units: nextPlayerUnits,
            squads: nextSquads,
            tacticalMap: null,
            activeBattleResult: null,
            pendingEnemyTurn: null,
            hasActiveRun: false,
            runStats: nextRunStats,
            screen: 'game_over',
          });
          return;
        }

        const pending = st.pendingEnemyTurn;
        set({
          units: nextPlayerUnits,
          squads: nextSquads,
          tacticalMap: nextMap,
          activeBattleResult: null,
          selectedSquadId: null,
          pendingPromotionUnitIds: mergedPromo,
          runStats: nextRunStats,
        });

        if (pending && pending.remainingEnemyIds.length > 0) {
          setTimeout(() => runEnemyStep(get, set), 160);
        } else if (nextMap.phase === 'enemy') {
          finishEnemyPhase(get, set);
        } else {
          maybeAutoEndPlayerTurn(get);
        }
      },

      endPlayerTurn: () => {
        const st = get();
        if (!st.tacticalMap || st.tacticalMap.phase !== 'player') return;

        const allUnits = { ...st.units, ...st.tacticalMap.enemyUnits };
        const aliveEnemies = st.tacticalMap.enemySquads
          .filter((e) => getSquadHpSummary(e, allUnits).aliveCount > 0)
          .map((e) => e.id);

        set({
          selectedSquadId: null,
          pendingMoveUndo: null,
          phaseBanner: {
            text: 'ENEMY PHASE',
            subtext: `第 ${st.tacticalMap.turn} 回合 · 敌军行动`,
            tone: 'enemy',
          },
          tacticalMap: {
            ...st.tacticalMap,
            phase: 'enemy',
            battleLog: [...st.tacticalMap.battleLog.slice(-18), '── 敌军行动阶段 ──'],
          },
          pendingEnemyTurn: { remainingEnemyIds: aliveEnemies },
        });

        setTimeout(() => runEnemyStep(get, set), 650);
      },

      // -------------------- Victory Reward Actions --------------------
      claimRecruitReward: (unitId) => {
        const st = get();
        if (!st.victoryReward || st.victoryReward.claimedRecruit) return;
        const picked = st.victoryReward.recruitChoices.find((u) => u.id === unitId);
        if (!picked) return;
        set({
          units: { ...st.units, [picked.id]: picked },
          victoryReward: { ...st.victoryReward, claimedRecruit: true },
          toastMessage: `${picked.name} 已加入我军兵营！`,
        });
      },

      claimRelicReward: (relicId) => {
        const st = get();
        if (!st.victoryReward || st.victoryReward.claimedRelic) return;
        set({
          relicIds: [...st.relicIds, relicId],
          victoryReward: { ...st.victoryReward, claimedRelic: true },
          toastMessage: `获得战利品遗物【${relicRegistry.get(relicId)?.name ?? ''}】！`,
        });
      },

      claimEquipmentReward: (defId) => {
        const st = get();
        if (!st.victoryReward || st.victoryReward.claimedEquipment) return;
        const def = equipmentRegistry.get(defId);
        if (!def) return;
        const inst = makeEquipmentInstance(def.id);
        set({
          equipmentInventory: { ...st.equipmentInventory, [inst.uid]: inst },
          victoryReward: { ...st.victoryReward, claimedEquipment: true },
          toastMessage: `获得战利品军械【${def.name}】！已收入军械库。`,
        });
      },

      proceedAfterVictoryReward: () => {
        const st = get();
        const isStoryFinale = st.victoryReward?.isActBoss ?? false;

        if (isStoryFinale) {
          if (st.isEndlessMode || st.act > TOTAL_CAMPAIGN_ACTS) {
            const nextAct = st.act + 1;
            const nextCampaign = generateChapterCampaign(nextAct, st.runSeed);
            set({
              act: nextAct,
              isEndlessMode: true,
              chapterCampaign: nextCampaign,
              activeStepIndex: null,
              interludeFullCampDone: false,
              victoryReward: null,
              screen: 'campaign',
              toastMessage: `已深入无尽深渊第 ${nextAct} 幕！全军继续征战！`,
            });
            return;
          }
          const postStory = CHAPTER_STORY_SCRIPTS[st.act]?.postStoryBattle;
          const afterAction: PostStoryAction =
            st.act >= TOTAL_CAMPAIGN_ACTS ? 'campaign_victory' : 'advance_chapter';
          if (postStory) {
            set({
              victoryReward: null,
              screen: 'campaign',
              activeStoryDialog: postStory,
              pendingAfterStoryAction: afterAction,
            });
            return;
          }
          advanceToNextChapterOrVictory(st, set);
          return;
        }

        if (st.chapterCampaign && st.activeStepIndex !== null) {
          const idx = st.activeStepIndex;
          const steps = st.chapterCampaign.steps.map((s, i) =>
            i === idx ? { ...s, cleared: true } : s
          );
          const nextIdx = Math.min(steps.length - 1, idx + 1);
          set({
            chapterCampaign: {
              ...st.chapterCampaign,
              steps,
              currentStepIndex: nextIdx,
            },
            activeStepIndex: null,
            victoryReward: null,
            screen: 'campaign',
          });
        } else {
          set({ screen: 'campaign', victoryReward: null });
        }
      },

      enterEndlessExpedition: () => {
        const st = get();
        const nextAct = Math.max(TOTAL_CAMPAIGN_ACTS + 1, st.act + 1);
        const nextCampaign = generateChapterCampaign(nextAct, st.runSeed);
        // Full heal army before stepping into the Endless Abyss
        const nextUnits: Record<string, UnitInstance> = {};
        for (const [id, u] of Object.entries(st.units)) {
          const stats = computeUnitStats(u, st.relicIds, undefined, {
            equipmentByUid: st.equipmentInventory,
          });
          nextUnits[id] = { ...u, maxHp: stats.maxHp, currentHp: stats.maxHp };
        }
        soundEngine.playSfx('victory');
        set({
          hasActiveRun: true,
          isEndlessMode: true,
          act: nextAct,
          units: nextUnits,
          chapterCampaign: nextCampaign,
          activeStepIndex: null,
          interludeFullCampDone: false,
          victoryReward: null,
          tacticalMap: null,
          screen: 'campaign',
          toastMessage: `欢迎踏入无尽深渊远征（第 ${nextAct} 幕）！三阶职业晋升与 9 人铁誓大将军满编全面解锁！`,
        });
      },

      exportSaveJson: () => {
        const st = get();
        const payload = {
          version: 5,
          runSeed: st.runSeed,
          act: st.act,
          isEndlessMode: st.isEndlessMode,
          gold: st.gold,
          relicIds: st.relicIds,
          equipmentInventory: st.equipmentInventory,
          runStats: st.runStats,
          claimedFeatIds: st.claimedFeatIds,
          protagonistJoinStep: st.protagonistJoinStep ?? 0,
          units: st.units,
          squads: st.squads,
          chapterCampaign: st.chapterCampaign,
          hasActiveRun: st.hasActiveRun,
        };
        return JSON.stringify(payload, null, 2);
      },

      importSaveJson: (raw) => {
        try {
          const data = JSON.parse(raw);
          if (!data || !data.units || !data.squads || !data.chapterCampaign) return false;
          set({
            hasActiveRun: true,
            runSeed: data.runSeed ?? 202607,
            act: data.act ?? 1,
            isEndlessMode: Boolean(data.isEndlessMode || (data.act ?? 1) > TOTAL_CAMPAIGN_ACTS),
            gold: data.gold ?? 130,
            relicIds: data.relicIds ?? [],
            equipmentInventory: data.equipmentInventory ?? {},
            runStats: data.runStats ?? createEmptyRunStats(),
            claimedFeatIds: Array.isArray(data.claimedFeatIds) ? data.claimedFeatIds : [],
            protagonistJoinStep: data.protagonistJoinStep ?? 4,
            units: data.units,
            squads: syncSquadAutoNames(data.squads, data.units),
            chapterCampaign: data.chapterCampaign,
            tacticalMap: null,
            activeBattleResult: null,
            pendingPromotionUnitIds: [],
            screen: 'campaign',
            toastMessage: '存档导入成功！',
          });
          return true;
        } catch {
          return false;
        }
      },
    }),
    {
      name: 'iron-oath-tactics-save-v2',
      partialize: (state) => ({
        hasActiveRun: state.hasActiveRun,
        difficulty: state.difficulty,
        bgmVolume: state.bgmVolume,
        sfxVolume: state.sfxVolume,
        audioMuted: state.audioMuted,
        runSeed: state.runSeed,
        act: state.act,
        isEndlessMode: state.isEndlessMode,
        gold: state.gold,
        relicIds: state.relicIds,
        equipmentInventory: state.equipmentInventory,
        pendingPromotionUnitIds: state.pendingPromotionUnitIds,
        runStats: state.runStats,
        claimedFeatIds: state.claimedFeatIds,
        protagonistJoinStep: state.protagonistJoinStep,
        units: state.units,
        squads: state.squads,
        chapterCampaign: state.chapterCampaign,
        activeStepIndex: state.activeStepIndex,
        interludeFullCampDone: state.interludeFullCampDone,
        tacticalMap: state.tacticalMap,
      }),
      onRehydrateStorage: () => (state) => {
        const mods = loadPermanentMods();
        applyPermanentModsToRegistries(mods);
        if (state) {
          state.permanentMods = mods;
          if (!DIFFICULTY_CONFIGS[state.difficulty]) {
            state.difficulty = 'standard';
          }
          if (!state.equipmentInventory) {
            state.equipmentInventory = {};
          }
          if (!Array.isArray(state.pendingPromotionUnitIds)) {
            state.pendingPromotionUnitIds = [];
          }
          if (!state.runStats) {
            state.runStats = createEmptyRunStats();
          }
          if (!Array.isArray(state.claimedFeatIds)) {
            state.claimedFeatIds = [];
          }
          if (typeof state.isEndlessMode !== 'boolean') {
            state.isEndlessMode = (state.act ?? 1) > TOTAL_CAMPAIGN_ACTS;
          }
          if (state.units) {
            for (const uid of Object.keys(state.units)) {
              if (state.units[uid]) {
                state.units[uid] = { ...state.units[uid], gender: 'female' };
              }
            }
          }
          if (Array.isArray(state.squads) && state.units) {
            state.squads = syncSquadAutoNames(state.squads, state.units);
          }
          soundEngine.configure({
            bgmVolume: state.bgmVolume ?? 0.35,
            sfxVolume: state.sfxVolume ?? 0.65,
            muted: state.audioMuted ?? false,
          });
        }
      },
    }
  )
);

// -------------------- Squad Rank Cap & Promotion Queue Helpers --------------------
function mergePromotionQueue(existing: readonly string[], newlyReady: readonly string[]): string[] {
  if (newlyReady.length === 0) return [...existing];
  const seen = new Set(existing);
  const out = [...existing];
  for (const id of newlyReady) {
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

function pickBestLeaderFromIds(ids: readonly string[], unitsById: Record<string, UnitInstance>): string {
  if (ids.length === 0) return '';
  const sorted = [...ids].sort((a, b) => {
    const ua = unitsById[a];
    const ub = unitsById[b];
    const rDiff =
      getOfficerRankDef(ub?.officerRank).order - getOfficerRankDef(ua?.officerRank).order;
    if (rDiff !== 0) return rDiff;
    const pDiff = Number(Boolean(ub?.isProtagonist)) - Number(Boolean(ua?.isProtagonist));
    if (pDiff !== 0) return pDiff;
    return (ub?.level ?? 0) - (ua?.level ?? 0);
  });
  return sorted[0];
}

function trimSquadToCaptainCap(
  squad: Squad,
  unitsById: Record<string, UnitInstance>
): { squad: Squad; removedNames: string[] } {
  const maxMembers = getSquadMaxMembers(squad, unitsById);
  if (squad.unitIds.length <= maxMembers) {
    return { squad, removedNames: [] };
  }
  const kept: string[] = [];
  if (squad.leaderUnitId && squad.unitIds.includes(squad.leaderUnitId)) {
    kept.push(squad.leaderUnitId);
  }
  for (const uid of squad.unitIds) {
    if (uid === squad.leaderUnitId) continue;
    if (kept.length < maxMembers) {
      kept.push(uid);
    }
  }
  const keptSet = new Set(kept);
  const removedNames: string[] = [];
  for (const uid of squad.unitIds) {
    if (!keptSet.has(uid) && unitsById[uid]) {
      removedNames.push(unitsById[uid].name);
      unitsById[uid] = { ...unitsById[uid], row: undefined, col: undefined };
    }
  }
  return { squad: { ...squad, unitIds: kept }, removedNames };
}

// -------------------- Victory Settlement Helper --------------------
function completeTacticalVictory(
  get: () => GameState,
  set: (partial: Partial<GameState>) => void
) {
  const st = get();
  if (!st.tacticalMap) return;

  const customCfg = getCustomDifficultyConfig();
  const nextPlayerUnits: Record<string, UnitInstance> = { ...st.units };
  let healPct =
    customCfg?.enabled && typeof customCfg.postBattleHealOverride === 'number'
      ? customCfg.postBattleHealOverride
      : DIFFICULTY_CONFIGS[st.difficulty].postBattleHealPct;
  let goldBonusPct = 0;
  for (const rId of st.relicIds) {
    const r = relicRegistry.get(rId);
    healPct += r?.modifiers.healAfterBattlePct ?? 0;
    goldBonusPct += r?.modifiers.goldBonusPct ?? 0;
  }

  for (const uid of Object.keys(nextPlayerUnits)) {
    const u = nextPlayerUnits[uid];
    // No permadeath! Fallen units recover to 20% HP + postBattleHealPct after battle
    const baseHp = u.currentHp <= 0 ? Math.max(1, Math.round(u.maxHp * 0.2)) : u.currentHp;
    const healed =
      healPct > 0
        ? Math.min(u.maxHp, baseHp + Math.round((u.maxHp * healPct) / 100))
        : baseHp;
    nextPlayerUnits[uid] = { ...u, currentHp: healed };
  }

  let playerMaxTier: 1 | 2 | 3 = 1;
  for (const u of Object.values(nextPlayerUnits)) {
    const t = classRegistry.get(u.classId)?.tier ?? 1;
    if (t > playerMaxTier) playerMaxTier = t;
  }

  const activeStep =
    st.chapterCampaign && st.activeStepIndex !== null
      ? st.chapterCampaign.steps[st.activeStepIndex]
      : null;

  const existingPlayerNames = new Set(Object.values(nextPlayerUnits).map((u) => u.name));
  const reward = activeStep
    ? generateChapterVictoryReward(
        activeStep,
        st.relicIds,
        st.difficulty,
        playerMaxTier,
        st.tacticalMap.customRewardGold,
        existingPlayerNames
      )
    : {
        gold: 100,
        xpPerUnit: 85,
        recruitChoices: [],
        relicChoices: [],
        equipmentChoices: [],
        claimedRecruit: true,
        claimedRelic: true,
        claimedEquipment: true,
        isActBoss: false,
        isEndlessChapter: st.isEndlessMode,
      };

  const newlyReady: string[] = [];
  if (reward.xpPerUnit > 0) {
    for (const uid of Object.keys(nextPlayerUnits)) {
      const res = awardUnitXp(
        nextPlayerUnits[uid],
        reward.xpPerUnit,
        st.relicIds,
        st.equipmentInventory
      );
      nextPlayerUnits[uid] = res.unit;
      if (res.readyToPromote) newlyReady.push(uid);
    }
  }

  // First 4 victories: guaranteed reunion with remaining 4 protagonists + bespoke story!
  let nextJoinStep = st.protagonistJoinStep ?? 0;
  if (nextJoinStep < PROTAGONIST_REUNION_STORIES.length) {
    const storySpec = PROTAGONIST_REUNION_STORIES[nextJoinStep];
    const heroSpec = DEFAULT_STARTER_HEROES.find((h) => h.id === storySpec.heroId);
    if (heroSpec && !nextPlayerUnits[heroSpec.id]) {
      const existingLevels = Object.values(nextPlayerUnits)
        .filter((u) => (classRegistry.get(u.classId)?.tier ?? 1) === 1)
        .map((u) => u.level);
      const avgLv =
        existingLevels.length > 0
          ? Math.max(
              1,
              Math.min(
                20,
                Math.round(existingLevels.reduce((a, b) => a + b, 0) / existingLevels.length)
              )
            )
          : 1;
      const reunionHero = buildProtagonistUnit(
        heroSpec,
        avgLv,
        (st.runSeed + nextJoinStep + 10) % 28,
        st.permanentMods
      );
      reward.recruitChoices = [reunionHero];
      reward.protagonistReunion = {
        title: storySpec.title,
        subtitle: storySpec.subtitle,
        beats: storySpec.beats,
        unitId: reunionHero.id,
      };
      nextJoinStep += 1;
    }
  }

  const customGoldMult = customCfg?.enabled ? customCfg.goldMult ?? 1.0 : 1.0;
  reward.gold = Math.round(reward.gold * (1 + goldBonusPct / 100) * customGoldMult);

  soundEngine.playSfx('victory');
  set({
    units: nextPlayerUnits,
    tacticalMap: null,
    selectedSquadId: null,
    pendingMoveUndo: null,
    activeBattleResult: null,
    pendingEnemyTurn: null,
    phaseBanner: null,
    gold: st.gold + reward.gold,
    protagonistJoinStep: nextJoinStep,
    victoryReward: reward,
    runStats: { ...st.runStats, battlesWon: st.runStats.battlesWon + 1 },
    pendingPromotionUnitIds: mergePromotionQueue(st.pendingPromotionUnitIds, newlyReady),
    screen: 'victory_reward',
  });
}

// -------------------- Enemy AI Phase Sequencer Helpers --------------------
function maybeAutoEndPlayerTurn(get: () => GameState) {
  const st = get();
  if (!st.tacticalMap || st.tacticalMap.phase !== 'player') return;
  if (st.activeBattleResult || st.pendingMoveUndo) return;
  const allUnits = { ...st.units, ...st.tacticalMap.enemyUnits };
  const deployedPlayers = st.squads.filter((s) =>
    st.tacticalMap!.playerSquadsDeployed.includes(s.id)
  );
  const alivePlayers = deployedPlayers.filter(
    (s) => getSquadHpSummary(s, allUnits, st.relicIds).aliveCount > 0
  );
  if (alivePlayers.length === 0) return;
  if (alivePlayers.every((s) => s.hasActed)) {
    setTimeout(() => {
      const latest = get();
      if (
        latest.tacticalMap &&
        latest.tacticalMap.phase === 'player' &&
        !latest.activeBattleResult &&
        !latest.pendingMoveUndo
      ) {
        latest.endPlayerTurn();
      }
    }, 340);
  }
}

function runEnemyStep(
  get: () => GameState,
  set: (partial: Partial<GameState>) => void
) {
  const st = get();
  if (!st.tacticalMap || !st.pendingEnemyTurn) return;

  const queue = [...st.pendingEnemyTurn.remainingEnemyIds];
  while (queue.length > 0) {
    const enemyId = queue.shift()!;
    const enemy = st.tacticalMap.enemySquads.find((e) => e.id === enemyId);
    const allUnits = { ...st.units, ...st.tacticalMap.enemyUnits };
    if (!enemy || getSquadHpSummary(enemy, allUnits).aliveCount === 0) {
      continue;
    }

    const action = computeEnemyAiAction(st.tacticalMap, enemy, st.squads, allUnits);
    const moved = action.moveToX !== enemy.mapX || action.moveToY !== enemy.mapY;

    const updatedEnemies = st.tacticalMap.enemySquads.map((e) =>
      e.id === enemy.id
        ? { ...e, mapX: action.moveToX, mapY: action.moveToY, hasMoved: true, hasActed: true }
        : e
    );

    const logText = action.attackTargetSquadId
      ? `敌军【${enemy.name}】推进并向我方发起猛攻！`
      : moved
      ? `敌军【${enemy.name}】移动至 (${action.moveToX + 1}, ${action.moveToY + 1})。`
      : `敌军【${enemy.name}】固守阵地待机。`;

    set({
      tacticalMap: {
        ...st.tacticalMap,
        enemySquads: updatedEnemies,
        battleLog: [...st.tacticalMap.battleLog.slice(-18), logText],
      },
      pendingEnemyTurn: { remainingEnemyIds: queue },
      ...(moved || action.attackTargetSquadId
        ? { cameraFocusTarget: { x: action.moveToX, y: action.moveToY, seq: Date.now() } }
        : {}),
    });

    if (action.attackTargetSquadId) {
      const atkTargetId = action.attackTargetSquadId;
      // Pause briefly after moving so players clearly watch the enemy squad march up before combat opens!
      setTimeout(() => {
        if (get().tacticalMap) {
          get().engageEnemySquad(enemy.id, atkTargetId);
        }
      }, moved ? 420 : 180);
      return;
    }

    setTimeout(() => runEnemyStep(get, set), moved ? 460 : 140);
    return;
  }

  finishEnemyPhase(get, set);
}

function finishEnemyPhase(
  get: () => GameState,
  set: (partial: Partial<GameState>) => void
) {
  const st = get();
  if (!st.tacticalMap) return;

  const nextTurn = st.tacticalMap.turn + 1;

  // Apply Fort / Village / Stronghold terrain healing for player squads
  const nextUnits = { ...st.units };
  for (const sq of st.squads) {
    if (!st.tacticalMap.playerSquadsDeployed.includes(sq.id)) continue;
    const tile = st.tacticalMap.tiles[sq.mapY]?.[sq.mapX];
    if (!tile) continue;
    const terrain = terrainRegistry.get(tile.terrain);
    if (terrain.healPctPerTurn > 0) {
      for (const uid of sq.unitIds) {
        const u = nextUnits[uid];
        if (u && u.currentHp > 0) {
          nextUnits[uid] = {
            ...u,
            currentHp: Math.min(
              u.maxHp,
              u.currentHp + Math.round((u.maxHp * terrain.healPctPerTurn) / 100)
            ),
          };
        }
      }
    }
  }

  // Trigger Timed Reinforcements if any wave matches nextTurn!
  let nextEnemySquads = [...st.tacticalMap.enemySquads];
  let nextEnemyUnits = { ...st.tacticalMap.enemyUnits };
  const nextBattleLog = [...st.tacticalMap.battleLog.slice(-16)];
  let reinfBannerText: string | null = null;
  let reinfFocus: { x: number; y: number } | null = null;

  const occupied = new Set<string>();
  for (const s of st.squads) {
    if (st.tacticalMap.playerSquadsDeployed.includes(s.id)) occupied.add(`${s.mapX},${s.mapY}`);
  }
  for (const e of nextEnemySquads) {
    if (getSquadHpSummary(e, { ...nextUnits, ...nextEnemyUnits }).aliveCount > 0) {
      occupied.add(`${e.mapX},${e.mapY}`);
    }
  }

  const nextReinforcements = st.tacticalMap.reinforcements.map((wave, wIdx) => {
    if (!wave.triggered && wave.turn <= nextTurn) {
      const spawned = spawnReinforcementWave(
        st.tacticalMap!,
        wave,
        st.difficulty,
        wIdx,
        occupied
      );
      nextEnemySquads = [...nextEnemySquads, ...spawned.enemySquads];
      nextEnemyUnits = { ...nextEnemyUnits, ...spawned.enemyUnits };
      nextBattleLog.push(`⚠ ${wave.announcement}`);
      reinfBannerText = wave.announcement;
      if (spawned.enemySquads[0]) {
        reinfFocus = { x: spawned.enemySquads[0].mapX, y: spawned.enemySquads[0].mapY };
      }
      return { ...wave, triggered: true };
    }
    return wave;
  });

  // Reset ballista towers for the new turn & spawn patrols from undestroyed enemy barracks!
  const nextFeatures = (st.tacticalMap.features ?? []).map((feat, fIdx) => {
    if (feat.type === 'ballista_tower') {
      return { ...feat, usedThisTurn: false };
    }
    if (feat.type === 'enemy_barracks' && !feat.destroyed) {
      const interval = feat.spawnInterval ?? 3;
      const lastTurn = feat.lastSpawnTurn ?? 0;
      const aliveEnemyCount = nextEnemySquads.filter(
        (e) => getSquadHpSummary(e, { ...nextUnits, ...nextEnemyUnits }).aliveCount > 0
      ).length;
      if (nextTurn - lastTurn >= interval && aliveEnemyCount < 14) {
        const chapter = st.tacticalMap!.chapter;
        const unitCount = Math.min(6, Math.max(2, 2 + Math.floor(chapter / 2)));
        const patrolClasses =
          chapter >= 4
            ? ['grave_knight', 'ash_executioner', 'cult_arcanist', 'blood_archer', 'dread_outrider', 'plague_alchemist']
            : ['bone_pikeman', 'raider_bandit', 'poacher_crossbow', 'heretic_preacher'];
        const barrackWave: ReinforcementWave = {
          turn: nextTurn,
          announcement: `敌军【${feat.label}】派出一支巡逻战团！（进驻该格可彻底摧毁）`,
          triggered: false,
          enemies: [
            {
              squadName: `${feat.label}巡逻队`,
              mapX: feat.x,
              mapY: feat.y,
              units: Array.from({ length: unitCount }, (_, idx) => ({
                classId: patrolClasses[idx % patrolClasses.length],
                level: Math.max(1, Math.min(35, chapter * 4)),
                row: (idx % 3) as GridRow,
                col: (idx < Math.ceil(unitCount / 2) ? 0 : 2) as GridCol,
              })),
            },
          ],
        };
        const spawned = spawnReinforcementWave(
          st.tacticalMap!,
          barrackWave,
          st.difficulty,
          200 + nextTurn * 10 + fIdx,
          occupied
        );
        if (spawned.enemySquads.length > 0) {
          nextEnemySquads = [...nextEnemySquads, ...spawned.enemySquads];
          nextEnemyUnits = { ...nextEnemyUnits, ...spawned.enemyUnits };
          nextBattleLog.push(`🏰 ${barrackWave.announcement}`);
          if (!reinfBannerText) {
            reinfBannerText = barrackWave.announcement;
            reinfFocus = { x: spawned.enemySquads[0].mapX, y: spawned.enemySquads[0].mapY };
          }
          return { ...feat, lastSpawnTurn: nextTurn };
        }
      }
    }
    return feat;
  });

  nextBattleLog.push(`══ 第 ${nextTurn} 回合 · 我军阶段 ══`);

  const nextMap: TacticalMapState = {
    ...st.tacticalMap,
    turn: nextTurn,
    phase: 'player',
    enemySquads: nextEnemySquads,
    enemyUnits: nextEnemyUnits,
    reinforcements: nextReinforcements,
    features: nextFeatures,
    battleLog: nextBattleLog,
  };

  // Check survive_turns victory condition cleanly at start of new turn!
  const allUnits = { ...nextUnits, ...nextEnemyUnits };
  const status = checkTacticalVictory(nextMap, st.squads, allUnits);
  if (status === 'victory') {
    set({
      units: nextUnits,
      tacticalMap: nextMap,
      pendingEnemyTurn: null,
    });
    completeTacticalVictory(get, set);
    return;
  }

  const focusObj = reinfFocus as { x: number; y: number } | null;

  set({
    units: nextUnits,
    squads: st.squads.map((sq) => ({ ...sq, hasMoved: false, hasActed: false })),
    tacticalMap: nextMap,
    pendingEnemyTurn: null,
    ...(focusObj ? { cameraFocusTarget: { x: focusObj.x, y: focusObj.y, seq: Date.now() } } : {}),
    phaseBanner: reinfBannerText
      ? {
          text: '敌军增援抵达！',
          subtext: reinfBannerText,
          tone: 'reinforcement',
        }
      : {
          text: 'PLAYER PHASE',
          subtext: `第 ${nextTurn} 回合 · 我军行动`,
          tone: 'player',
        },
  });
}
