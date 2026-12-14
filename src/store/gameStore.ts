// ============================================================================
// Zustand Global Game State + Fixed 6-Chapter Story SRPG Engine Orchestrator
// ============================================================================

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  BaseStats,
  BattleResult,
  ChapterCampaignState,
  ClassDef,
  CustomStageDef,
  DifficultyLevel,
  GridCol,
  GridRow,
  ShopOffer,
  SkillDef,
  Squad,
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
  spawnReinforcementWave,
  TOTAL_CAMPAIGN_ACTS,
} from '../engine/campaignGenerator';
import { simulateSquadBattle } from '../engine/combatSimulator';
import {
  awardUnitXp,
  canPlaceUnitInSquad,
  canPromoteUnit,
  canUnitBeCaptain,
  createUnitInstance,
  getSquadHpSummary,
  getSquadLeadershipStatus,
  MAX_GLOBAL_LEADERSHIP_BONUS,
  MAX_PLAYER_SQUADS,
  promoteUnit,
} from '../engine/rosterManager';
import {
  canSquadCaptureTile,
  checkTacticalVictory,
  computeEnemyAiAction,
  getAttackableEnemyIds,
  getReachableTiles,
} from '../engine/tacticalEngine';
import {
  classRegistry,
  relicRegistry,
  terrainRegistry,
} from '../engine/registries';
import { computeUnitStats } from '../engine/statCalculator';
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
} from './permanentMods';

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
  /** 主角团专属基础属性与初始统御优势（仅主角可任队长） */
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
    // 18 + 4 = 22（队长半价4 + 叶知秋8 = 12/22，初始可再编1人成3人队）
    protagonistBonus: { maxHp: 14, atk: 3, def: 4, res: 2, spd: 1, leadership: 4 },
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
    protagonistBonus: { maxHp: 10, mag: 4, res: 3, spd: 2, leadership: 3 },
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
    // 18 + 1 = 19（队长半价4 + 林清秋8 = 12/19，初始稳编2人，升2级解锁第3人）
    protagonistBonus: { maxHp: 12, atk: 4, def: 2, spd: 2, leadership: 1 },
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
    protagonistBonus: { maxHp: 10, atk: 4, spd: 3, crit: 4, leadership: 3 },
  },
  {
    id: 'p_unit_2',
    name: '独孤绝',
    gender: 'female',
    bio: '高地铁匠之女，双手大剑令敌方前排胆寒。',
    classId: 'oath_footman',
    squadIdx: -1,
    reunionOrder: 1,
    protagonistBonus: { maxHp: 13, atk: 4, def: 2, spd: 2, leadership: 4 },
  },
  {
    id: 'p_unit_7',
    name: '苏曼卿',
    gender: 'female',
    bio: '被学院驱逐的炎术学徒，以余烬火球融化重甲。',
    classId: 'hedge_mage',
    squadIdx: -1,
    reunionOrder: 2,
    protagonistBonus: { maxHp: 10, mag: 5, res: 3, spd: 2, leadership: 3 },
  },
  {
    id: 'p_unit_6',
    name: '裴青鸾',
    gender: 'female',
    bio: '沉默如铁砧的重装盾卫，专职保护后排法师。',
    classId: 'iron_vanguard',
    squadIdx: -1,
    reunionOrder: 3,
    protagonistBonus: { maxHp: 15, atk: 3, def: 4, res: 2, leadership: 4 },
  },
  {
    id: 'p_unit_8',
    name: '拓跋烈',
    gender: 'female',
    bio: '久经战场的自由剑士，随时待命增援前线。',
    classId: 'oath_footman',
    squadIdx: -1,
    reunionOrder: 4,
    protagonistBonus: { maxHp: 13, atk: 4, def: 2, spd: 2, crit: 3, leadership: 4 },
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
  act: number; // Current Chapter 1..6
  gold: number;
  relicIds: string[];
  globalLeadershipBonus: number;
  bonusDeployCap: number;
  protagonistJoinStep: number;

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
  activeBattleResult: BattleResult | null;
  pendingEnemyTurn: PendingEnemyTurnStep | null;
  phaseBanner: PhaseBannerState | null;
  cameraFocusTarget: { x: number; y: number; seq: number } | null;

  // Node-specific States
  shopOffers: ShopOffer[];
  shrineRelicChoices: string[];
  victoryReward: VictoryReward | null;

  // Story & UI Modals
  activeStoryDialog: StoryDialogSpec | null;
  pendingAfterStoryAction: PostStoryAction;
  showBarracks: boolean;
  showCodex: boolean;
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
  campTrainLeadership: () => void;
  buyShopOffer: (offerId: string) => void;
  leaveNonCombatNode: () => void;
  chooseShrineRelic: (relicId: string) => void;
  chooseShrineBlessingHeal: () => void;

  // Squad & Roster Management (Protagonist-Only Captains + 4/5/6 Member Cap)
  createNewSquad: (leaderUnitId?: string) => void;
  disbandSquad: (squadId: string) => void;
  placeUnitInSquad: (squadId: string, unitId: string, row: GridRow, col: GridCol) => void;
  removeUnitFromSquad: (squadId: string, unitId: string) => void;
  setSquadLeader: (squadId: string, unitId: string) => void;
  promoteRosterUnit: (unitId: string, targetClassId: string) => void;
  updateUnitProfile: (
    unitId: string,
    profile: { name: string; gender: UnitGender; bio: string }
  ) => void;

  // Tactical Big-Map Actions (Deploy Phase + Combat Phase + Capture)
  toggleDeploySquad: (squadId: string) => void;
  placeDeployingSquad: (squadId: string, x: number, y: number) => void;
  confirmDeploymentStartBattle: () => void;
  selectSquad: (squadId: string | null) => void;
  moveSelectedSquad: (x: number, y: number) => void;
  captureWithSelectedSquad: () => void;
  engageEnemySquad: (attackerSquadId: string, defenderSquadId: string) => void;
  waitSelectedSquad: () => void;
  endPlayerTurn: () => void;
  finishBattleCutscene: () => void;

  // Victory Reward Actions
  claimRecruitReward: (unitId: string) => void;
  claimRelicReward: (relicId: string) => void;
  proceedAfterVictoryReward: () => void;

  // Save/Load Export/Import
  exportSaveJson: () => string;
  importSaveJson: (raw: string) => boolean;
}

function createInitialRoster(
  seed: number,
  mods: PermanentModsData
): {
  units: Record<string, UnitInstance>;
  squads: Squad[];
} {
  const units: Record<string, UnitInstance> = {};
  const sq0Ids: string[] = [];
  const sq1Ids: string[] = [];

  DEFAULT_STARTER_HEROES.filter((spec) => !spec.reunionOrder).forEach((spec, idx) => {
    const inst = buildProtagonistUnit(spec, 1, (seed + idx) % 28, mods);
    units[inst.id] = inst;
    if (spec.squadIdx === 0) sq0Ids.push(inst.id);
    else if (spec.squadIdx === 1) sq1Ids.push(inst.id);
  });

  const squads: Squad[] = [
    {
      id: 'psquad_1',
      name: '铁誓第一中队',
      faction: 'player',
      leaderUnitId: sq0Ids[0] ?? 'p_unit_1',
      unitIds: sq0Ids,
      maxLeadership: 22,
      mapX: 2,
      mapY: 4,
      hasMoved: false,
      hasActed: false,
      morale: 100,
      bannerColor: '#1e3a5f',
    },
    {
      id: 'psquad_2',
      name: '破晓游骑队',
      faction: 'player',
      leaderUnitId: sq1Ids[0] ?? 'p_unit_5',
      unitIds: sq1Ids,
      maxLeadership: 19,
      mapX: 2,
      mapY: 6,
      hasMoved: false,
      hasActed: false,
      morale: 100,
      bannerColor: '#2c4c3b',
    },
  ];

  return { units, squads };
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
    const stats = computeUnitStats(u, st.relicIds);
    preparedUnits[id] = {
      ...u,
      maxHp: stats.maxHp,
      currentHp: u.currentHp <= 0 ? Math.max(1, Math.round(stats.maxHp * 0.35)) : Math.min(stats.maxHp, u.currentHp),
    };
  }

  const { map, deployedSquadPositions } = generateChapterBattle(
    step,
    st.squads,
    st.difficulty,
    st.bonusDeployCap ?? 0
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
      subtext: `${map.title} · 可出战 ${map.deploymentCap} 支战团`,
      tone: 'deploy',
    },
  });
}

function advanceToNextChapterOrVictory(
  st: GameState,
  set: (partial: Partial<GameState>) => void
) {
  if (st.act >= TOTAL_CAMPAIGN_ACTS) {
    set({
      screen: 'campaign_victory',
      hasActiveRun: false,
      victoryReward: null,
      activeStoryDialog: null,
      pendingAfterStoryAction: 'none',
    });
    return;
  }

  const nextChapter = st.act + 1;
  const nextCampaign = generateChapterCampaign(nextChapter, st.runSeed);
  // Full heal between chapters
  const healedUnits: Record<string, UnitInstance> = {};
  for (const [id, u] of Object.entries(st.units)) {
    const stats = computeUnitStats(u, st.relicIds);
    healedUnits[id] = { ...u, maxHp: stats.maxHp, currentHp: stats.maxHp };
  }
  const openingStory = CHAPTER_STORY_SCRIPTS[nextChapter]?.opening ?? null;

  set({
    act: nextChapter,
    units: healedUnits,
    chapterCampaign: nextCampaign,
    activeStepIndex: null,
    interludeFullCampDone: false,
    victoryReward: null,
    screen: 'campaign',
    activeStoryDialog: openingStory,
    pendingAfterStoryAction: 'none',
    toastMessage: `捷报频传！全军休整完毕，进入 ${nextCampaign.chapterName}`,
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
      gold: 130,
      relicIds: [],
      globalLeadershipBonus: 0,
      bonusDeployCap: 0,
      protagonistJoinStep: 0,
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
      activeBattleResult: null,
      pendingEnemyTurn: null,
      phaseBanner: null,
      cameraFocusTarget: null,
      shopOffers: [],
      shrineRelicChoices: [],
      victoryReward: null,
      activeStoryDialog: null,
      pendingAfterStoryAction: 'none',
      showBarracks: false,
      showCodex: false,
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
        const { units, squads } = createInitialRoster(finalSeed, mods);
        const chapterCampaign = generateChapterCampaign(1, finalSeed);

        set({
          screen: 'campaign',
          hasActiveRun: true,
          difficulty: chosenDiff,
          permanentMods: mods,
          runSeed: finalSeed,
          act: 1,
          gold: 130,
          relicIds: ['ashen_chalice'],
          globalLeadershipBonus: 0,
          bonusDeployCap: 0,
          protagonistJoinStep: 0,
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
          victoryReward: null,
          activeStoryDialog: PROLOGUE_STORY,
          pendingAfterStoryAction: 'none',
          showBarracks: false,
          showCodex: false,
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
            hasActiveRun: false,
            victoryReward: null,
          });
        }
      },

      clearPhaseBanner: () => set({ phaseBanner: null }),
      setShowBarracks: (open) => set({ showBarracks: open }),
      setShowCodex: (open) => set({ showCodex: open }),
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

        if (step.type === 'interlude_choice') {
          if (interludePick === 'merchant') {
            const offers = generateShopOffers(
              st.act,
              step.seed,
              st.relicIds,
              step.index,
              getPlayerMaxTier(),
              st.bonusDeployCap ?? 0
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
              st.bonusDeployCap ?? 0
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
          const stats = computeUnitStats(u, st.relicIds);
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
            st.bonusDeployCap ?? 0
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

      campTrainLeadership: () => {
        const st = get();
        const currBonus = st.globalLeadershipBonus ?? 0;
        const nextBonus = Math.min(MAX_GLOBAL_LEADERSHIP_BONUS, currBonus + 2);
        const gained = nextBonus - currBonus;
        const currStep =
          st.chapterCampaign && st.activeStepIndex !== null
            ? st.chapterCampaign.steps[st.activeStepIndex]
            : null;

        const msg =
          gained > 0
            ? `完成全军阵法演练：全局统御奖励 +${gained}（累计 +${nextBonus}/${MAX_GLOBAL_LEADERSHIP_BONUS}）！`
            : `全局统御奖励已达上限 (+${MAX_GLOBAL_LEADERSHIP_BONUS})，改为全军获得 +100 实战演练经验！`;

        const nextUnits = { ...st.units };
        if (gained === 0) {
          for (const uid of Object.keys(nextUnits)) {
            nextUnits[uid] = awardUnitXp(nextUnits[uid], 100, st.relicIds).unit;
          }
        }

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
            st.bonusDeployCap ?? 0
          );
          set({
            units: nextUnits,
            globalLeadershipBonus: nextBonus,
            interludeFullCampDone: true,
            shopOffers: offers,
            screen: 'merchant',
            toastMessage: `${msg} 接下来进入决战前黑市补给。`,
          });
          return;
        }

        set({
          units: nextUnits,
          globalLeadershipBonus: nextBonus,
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
            toastMessage: `已招募 ${offer.unit.name} 加入兵营！打开「编队整备」编入主角战团。`,
          });
        } else if (offer.kind === 'relic' && offer.relicId) {
          set({
            gold: st.gold - offer.price,
            shopOffers: nextOffers,
            relicIds: [...st.relicIds, offer.relicId],
            toastMessage: `获得遗物【${relicRegistry.get(offer.relicId)?.name ?? ''}】！`,
          });
        } else if (offer.kind === 'deploy_cap' && offer.deployCapAmount) {
          set({
            gold: st.gold - offer.price,
            shopOffers: nextOffers,
            bonusDeployCap: Math.min(2, (st.bonusDeployCap ?? 0) + offer.deployCapAmount),
            toastMessage: `签署扩军军令：每场战斗额外出战名额 +${offer.deployCapAmount}！`,
          });
        } else if (offer.kind === 'leadership' && offer.leadershipAmount) {
          const nextBonus = Math.min(
            MAX_GLOBAL_LEADERSHIP_BONUS,
            (st.globalLeadershipBonus ?? 0) + offer.leadershipAmount
          );
          set({
            gold: st.gold - offer.price,
            shopOffers: nextOffers,
            globalLeadershipBonus: nextBonus,
            toastMessage: `购买全局兵权敕令：全军统御奖励提升至 +${nextBonus}/${MAX_GLOBAL_LEADERSHIP_BONUS}！`,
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
        for (const [id, u] of Object.entries(st.units)) {
          const { unit } = awardUnitXp(u, 140, st.relicIds);
          nextUnits[id] = { ...unit, currentHp: unit.maxHp };
        }
        set({
          units: nextUnits,
          toastMessage: '英灵赐福：全军回复满血并获得 +140 经验值！',
        });
        get().leaveNonCombatNode();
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

      // -------------------- Roster & 3x3 Squad Management (Protagonist Captains Only!) --------------------
      createNewSquad: (leaderUnitId) => {
        const st = get();
        if (st.squads.length >= MAX_PLAYER_SQUADS) {
          set({ toastMessage: `最多同时编组 ${MAX_PLAYER_SQUADS} 支远征小队。` });
          return;
        }
        const assignedIds = new Set(st.squads.flatMap((s) => s.unitIds));
        const reserveCaptains = Object.values(st.units).filter(
          (u) => !assignedIds.has(u.id) && canUnitBeCaptain(u)
        );

        const chosenLeader = leaderUnitId
          ? st.units[leaderUnitId]
          : [...reserveCaptains].sort(
              (a, b) =>
                computeUnitStats(b, st.relicIds).leadership -
                computeUnitStats(a, st.relicIds).leadership
            )[0];

        if (!chosenLeader) {
          set({
            toastMessage:
              '仅「铁誓主角团」成员可担任队长建队！当前无闲置主角（可先从现小队调出一位主角，或继续推进迎回其余主角）。',
          });
          return;
        }
        if (!canUnitBeCaptain(chosenLeader)) {
          set({
            toastMessage: `普通佣兵 ${chosenLeader.name} 不可担任队长，请指定一名★铁誓主角团成员！`,
          });
          return;
        }
        if (assignedIds.has(chosenLeader.id)) {
          set({
            toastMessage: `${chosenLeader.name} 已在其它小队中，请先将其移出再任命为新队长。`,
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
        const bannerColors = ['#1e3a5f', '#2c4c3b', '#4c2c52', '#5c3d1e', '#3b242c', '#1f3f4a', '#2e3c5c', '#52341c'];
        const leaderLead = computeUnitStats(chosenLeader, st.relicIds).leadership;
        const newSquad: Squad = {
          id: `psquad_${Date.now().toString(36)}`,
          name: `${chosenLeader.name}战团`,
          faction: 'player',
          leaderUnitId: chosenLeader.id,
          unitIds: [chosenLeader.id],
          maxLeadership: leaderLead,
          mapX: 1,
          mapY: 2,
          hasMoved: false,
          hasActed: false,
          morale: 100,
          bannerColor: bannerColors[(idx - 1) % bannerColors.length],
        };
        soundEngine.playSfx('click');
        set({
          units: nextUnits,
          squads: [...st.squads, newSquad],
          toastMessage: `已免费组建【${newSquad.name}】！队长 ${chosenLeader.name} 自动享有全局统御 +${st.globalLeadershipBonus ?? 0}。`,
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
          squads: st.squads.filter((s) => s.id !== squadId),
          toastMessage: `已解散【${target.name}】，成员已返回预备营。`,
        });
      },

      placeUnitInSquad: (squadId, unitId, row, col) => {
        const st = get();
        const squad = st.squads.find((s) => s.id === squadId);
        const unit = st.units[unitId];
        if (!squad || !unit) return;

        // If target squad is empty, only a Protagonist can anchor it!
        if (squad.unitIds.length === 0 && !canUnitBeCaptain(unit)) {
          set({ toastMessage: '空小队必须先编入一名★铁誓主角担任队长！' });
          return;
        }

        const check = canPlaceUnitInSquad(
          squad,
          unit,
          row,
          col,
          st.units,
          st.globalLeadershipBonus ?? 0,
          st.relicIds
        );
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
        const nextSquads = st.squads.map((sq) => {
          if (sq.id === squadId) {
            const ids = sq.unitIds.includes(unitId) ? sq.unitIds : [...sq.unitIds, unitId];
            const validLeader =
              sq.leaderUnitId && ids.includes(sq.leaderUnitId) && canUnitBeCaptain(nextUnits[sq.leaderUnitId])
                ? sq.leaderUnitId
                : ids.find((id) => canUnitBeCaptain(nextUnits[id])) ?? ids[0] ?? '';
            return { ...sq, unitIds: ids, leaderUnitId: validLeader };
          }
          if (sq.unitIds.includes(unitId)) {
            const filtered = sq.unitIds.filter((id) => id !== unitId);
            if (sq.leaderUnitId === unitId) {
              const replacementCaptain = filtered.find((id) => canUnitBeCaptain(nextUnits[id]));
              if (replacementCaptain) {
                return { ...sq, unitIds: filtered, leaderUnitId: replacementCaptain };
              }
              // No protagonist left in source squad -> return remaining NPCs to reserve
              for (const remId of filtered) {
                if (nextUnits[remId]) {
                  nextUnits[remId] = { ...nextUnits[remId], row: undefined, col: undefined };
                }
              }
              extraNotice = `原小队【${sq.name}】已无主角坐镇，其余成员已自动退回预备营。`;
              return { ...sq, unitIds: [], leaderUnitId: '' };
            }
            return { ...sq, unitIds: filtered };
          }
          return sq;
        });

        const updatedSquad = nextSquads.find((s) => s.id === squadId);
        const leadSt = updatedSquad
          ? getSquadLeadershipStatus(
              updatedSquad,
              nextUnits,
              st.globalLeadershipBonus ?? 0,
              st.relicIds
            )
          : null;
        set({
          units: nextUnits,
          squads: nextSquads,
          ...(leadSt && leadSt.overcap > 0
            ? {
                toastMessage: `警告：【${updatedSquad!.name}】统御超载 +${leadSt.overcap}，全队战斗属性暂时 -${leadSt.penaltyPct}%！`,
              }
            : extraNotice
            ? { toastMessage: extraNotice }
            : {}),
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
        const nextSquads = st.squads.map((s) => {
          if (s.id !== squadId) return s;
          const filtered = s.unitIds.filter((id) => id !== unitId);
          if (s.leaderUnitId === unitId) {
            const replacement = filtered.find((id) => canUnitBeCaptain(nextUnits[id]));
            if (replacement) {
              return { ...s, unitIds: filtered, leaderUnitId: replacement };
            }
            // No protagonist left -> return remaining NPCs to reserve
            if (filtered.length > 0) {
              for (const remId of filtered) {
                if (nextUnits[remId]) {
                  nextUnits[remId] = { ...nextUnits[remId], row: undefined, col: undefined };
                }
              }
              notice = `队长 ${unit.name} 离队后【${s.name}】已无主角，其余 NPC 成员已自动退回预备营。`;
            }
            return { ...s, unitIds: [], leaderUnitId: '' };
          }
          return { ...s, unitIds: filtered };
        });

        set({
          units: nextUnits,
          squads: nextSquads,
          ...(notice ? { toastMessage: notice } : {}),
        });
      },

      setSquadLeader: (squadId, unitId) => {
        const st = get();
        const u = st.units[unitId];
        if (!canUnitBeCaptain(u)) {
          set({ toastMessage: '只有★铁誓主角团成员才能担任小队队长！' });
          return;
        }
        set({
          squads: st.squads.map((sq) =>
            sq.id === squadId && sq.unitIds.includes(unitId)
              ? { ...sq, leaderUnitId: unitId }
              : sq
          ),
          toastMessage: `已任命 ${u.name} 为小队队长！`,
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
        soundEngine.playSfx('promote');
        set({
          gold: st.gold - cost,
          units: { ...st.units, [unitId]: promoted },
          toastMessage: `${promoted.name} 已成功转职为【${targetCls.tier}阶 · ${targetCls.name}】！属性完整保留，等级重置为 Lv.1！`,
        });
      },

      updateUnitProfile: (unitId, profile) => {
        const st = get();
        const existing = st.units[unitId];
        if (!existing) return;
        const cleanName = profile.name.trim() || existing.name;
        set({
          units: {
            ...st.units,
            [unitId]: {
              ...existing,
              name: cleanName,
              gender: profile.gender,
              bio: profile.bio.trim(),
            },
          },
          toastMessage: `已更新 ${cleanName} 的人物资料。`,
        });
      },

      // -------------------- Tactical Big-Map Deployment & Combat Actions --------------------
      toggleDeploySquad: (squadId) => {
        const st = get();
        if (!st.tacticalMap || st.tacticalMap.phase !== 'deploy') return;
        const sq = st.squads.find((s) => s.id === squadId);
        if (!sq || sq.unitIds.length === 0) {
          set({ toastMessage: '空小队无法出战，请先在兵营配置成员。' });
          return;
        }
        const deployed = st.tacticalMap.playerSquadsDeployed;
        if (deployed.includes(squadId)) {
          if (deployed.length <= 1) {
            set({ toastMessage: '至少需要部署 1 支战团出战。' });
            return;
          }
          const nextDeployed = deployed.filter((id) => id !== squadId);
          set({
            tacticalMap: { ...st.tacticalMap, playerSquadsDeployed: nextDeployed },
            selectedSquadId: st.selectedSquadId === squadId ? nextDeployed[0] : st.selectedSquadId,
          });
          return;
        }

        if (deployed.length >= st.tacticalMap.deploymentCap) {
          set({
            toastMessage: `本战最多部署 ${st.tacticalMap.deploymentCap} 支战团（可先撤下其它战团替换）。`,
          });
          return;
        }

        // Find first unoccupied deployment zone tile
        const occupied = new Set(
          st.squads
            .filter((s) => deployed.includes(s.id))
            .map((s) => `${s.mapX},${s.mapY}`)
        );
        const freeZone =
          st.tacticalMap.deploymentZones.find((z) => !occupied.has(`${z.x},${z.y}`)) ??
          st.tacticalMap.deploymentZones[0];
        if (!freeZone) return;

        set({
          squads: st.squads.map((s) =>
            s.id === squadId ? { ...s, mapX: freeZone.x, mapY: freeZone.y } : s
          ),
          tacticalMap: {
            ...st.tacticalMap,
            playerSquadsDeployed: [...deployed, squadId],
          },
          selectedSquadId: squadId,
          cameraFocusTarget: { x: freeZone.x, y: freeZone.y, seq: Date.now() },
        });
      },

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

      selectSquad: (squadId) => set({ selectedSquadId: squadId }),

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

        const nextSquads = st.squads.map((sq) =>
          sq.id === squad.id ? { ...sq, mapX: x, mapY: y, hasMoved: true } : sq
        );

        soundEngine.playSfx('click');
        const movedSquad = nextSquads.find((s) => s.id === squad.id)!;
        const canAttackNow =
          getAttackableEnemyIds(
            movedSquad,
            x,
            y,
            st.tacticalMap.enemySquads,
            allUnits,
            st.relicIds,
            st.tacticalMap
          ).length > 0;
        const canCapNow = canSquadCaptureTile(st.tacticalMap, movedSquad);

        const finalizedSquads =
          canAttackNow || canCapNow
            ? nextSquads
            : nextSquads.map((sq) => (sq.id === squad.id ? { ...sq, hasActed: true } : sq));

        set({
          squads: finalizedSquads,
          selectedSquadId: canAttackNow || canCapNow ? squad.id : null,
          tacticalMap: {
            ...st.tacticalMap,
            battleLog: [
              ...st.tacticalMap.battleLog.slice(-18),
              `${squad.name} 行军至 (${x + 1}, ${y + 1})。`,
            ],
          },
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
        const goldGain = tile.captureGold ?? (tile.terrain === 'village' ? 55 : 0);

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
          toastMessage: logMsg,
        });
      },

      waitSelectedSquad: () => {
        const st = get();
        if (!st.tacticalMap || !st.selectedSquadId) return;
        set({
          squads: st.squads.map((sq) =>
            sq.id === st.selectedSquadId ? { ...sq, hasMoved: true, hasActed: true } : sq
          ),
          selectedSquadId: null,
        });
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
          globalLeadershipBonus: st.globalLeadershipBonus ?? 0,
          enemyAffixes: st.tacticalMap.affixes,
          attackerTerrain: atkTerrain,
          defenderTerrain: defTerrain,
          backgroundId: bgId,
        });

        set({ activeBattleResult: result });
      },

      finishBattleCutscene: () => {
        const st = get();
        if (!st.activeBattleResult || !st.tacticalMap) return;
        const result = st.activeBattleResult;

        const nextPlayerUnits = { ...st.units };
        const nextEnemyUnits = { ...st.tacticalMap.enemyUnits };

        for (const snap of result.finalUnits) {
          if (snap.faction === 'player' && nextPlayerUnits[snap.unitId]) {
            const base = { ...nextPlayerUnits[snap.unitId], currentHp: snap.hp };
            const { unit: leveled } = awardUnitXp(base, result.xpEarned, st.relicIds);
            nextPlayerUnits[snap.unitId] = leveled;
          } else if (snap.faction === 'enemy' && nextEnemyUnits[snap.unitId]) {
            nextEnemyUnits[snap.unitId] = {
              ...nextEnemyUnits[snap.unitId],
              currentHp: snap.hp,
            };
          }
        }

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

        const allUnits = { ...nextPlayerUnits, ...nextEnemyUnits };
        const status = checkTacticalVictory(nextMap, nextSquads, allUnits);

        if (status === 'victory') {
          set({
            units: nextPlayerUnits,
            squads: nextSquads,
            tacticalMap: nextMap,
            activeBattleResult: null,
            pendingEnemyTurn: null,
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
        });

        if (pending && pending.remainingEnemyIds.length > 0) {
          setTimeout(() => runEnemyStep(get, set), 160);
        } else if (nextMap.phase === 'enemy') {
          finishEnemyPhase(get, set);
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

      proceedAfterVictoryReward: () => {
        const st = get();
        const isStoryFinale = st.victoryReward?.isActBoss ?? false;

        if (isStoryFinale) {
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

      exportSaveJson: () => {
        const st = get();
        const payload = {
          version: 2,
          runSeed: st.runSeed,
          act: st.act,
          gold: st.gold,
          relicIds: st.relicIds,
          globalLeadershipBonus: st.globalLeadershipBonus ?? 0,
          bonusDeployCap: st.bonusDeployCap ?? 0,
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
            gold: data.gold ?? 130,
            relicIds: data.relicIds ?? [],
            globalLeadershipBonus: data.globalLeadershipBonus ?? 0,
            bonusDeployCap: data.bonusDeployCap ?? 0,
            protagonistJoinStep: data.protagonistJoinStep ?? 4,
            units: data.units,
            squads: data.squads,
            chapterCampaign: data.chapterCampaign,
            tacticalMap: null,
            activeBattleResult: null,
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
        gold: state.gold,
        relicIds: state.relicIds,
        globalLeadershipBonus: state.globalLeadershipBonus,
        bonusDeployCap: state.bonusDeployCap,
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

// -------------------- Victory Settlement Helper --------------------
function completeTacticalVictory(
  get: () => GameState,
  set: (partial: Partial<GameState>) => void
) {
  const st = get();
  if (!st.tacticalMap) return;

  const nextPlayerUnits: Record<string, UnitInstance> = { ...st.units };
  let healPct = DIFFICULTY_CONFIGS[st.difficulty].postBattleHealPct;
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

  const reward = activeStep
    ? generateChapterVictoryReward(
        activeStep,
        st.relicIds,
        st.difficulty,
        playerMaxTier,
        st.tacticalMap.customRewardGold
      )
    : {
        gold: 100,
        xpPerUnit: 120,
        recruitChoices: [],
        relicChoices: [],
        claimedRecruit: true,
        claimedRelic: true,
        isActBoss: false,
      };

  if (reward.xpPerUnit > 0) {
    for (const uid of Object.keys(nextPlayerUnits)) {
      const { unit: leveled } = awardUnitXp(nextPlayerUnits[uid], reward.xpPerUnit, st.relicIds);
      nextPlayerUnits[uid] = leveled;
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

  reward.gold = Math.round(reward.gold * (1 + goldBonusPct / 100));

  soundEngine.playSfx('victory');
  set({
    units: nextPlayerUnits,
    tacticalMap: null,
    activeBattleResult: null,
    pendingEnemyTurn: null,
    phaseBanner: null,
    gold: st.gold + reward.gold,
    protagonistJoinStep: nextJoinStep,
    victoryReward: reward,
    screen: 'victory_reward',
  });
}

// -------------------- Enemy AI Phase Sequencer Helpers --------------------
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
      get().engageEnemySquad(enemy.id, action.attackTargetSquadId);
      return;
    }

    setTimeout(() => runEnemyStep(get, set), moved ? 200 : 75);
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

  nextBattleLog.push(`══ 第 ${nextTurn} 回合 · 我军阶段 ══`);

  const nextMap: TacticalMapState = {
    ...st.tacticalMap,
    turn: nextTurn,
    phase: 'player',
    enemySquads: nextEnemySquads,
    enemyUnits: nextEnemyUnits,
    reinforcements: nextReinforcements,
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
