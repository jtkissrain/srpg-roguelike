// ============================================================================
// Zustand Global Game State + Persistent Save/Load Serialization
// ============================================================================

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  BaseStats,
  BattleResult,
  CampaignActMap,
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
  generateCampaignAct,
  generateShopOffers,
  generateTacticalEncounter,
  generateVictoryReward,
  TOTAL_CAMPAIGN_ACTS,
} from '../engine/campaignGenerator';
import { simulateSquadBattle } from '../engine/combatSimulator';
import {
  awardUnitXp,
  canPlaceUnitInSquad,
  canPromoteUnit,
  createUnitInstance,
  getSquadHpSummary,
  MAX_PLAYER_SQUADS,
  promoteUnit,
} from '../engine/rosterManager';
import {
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
  squadIdx: number; // 0, 1, or -1 (reserve)
  row?: GridRow;
  col?: GridCol;
}

/** Built-in default 8 starting heroes (preserving user's custom Chinese names & genders) */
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
  },
  {
    id: 'p_unit_2',
    name: '独孤绝',
    gender: 'female',
    bio: '高地铁匠之女，双手大剑令敌方前排胆寒。',
    classId: 'oath_footman',
    squadIdx: 0,
    row: 0,
    col: 2,
  },
  {
    id: 'p_unit_3',
    name: '林清秋',
    gender: 'female',
    bio: '灰松林出身的神射手，擅长点杀敌方后排施法者。',
    classId: 'longbowman',
    squadIdx: 0,
    row: 2,
    col: 0,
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
  },
  {
    id: 'p_unit_6',
    name: '裴青鸾',
    gender: 'female',
    bio: '沉默如铁砧的重装盾卫，专职保护后排法师。',
    classId: 'iron_vanguard',
    squadIdx: 1,
    row: 2,
    col: 2,
  },
  {
    id: 'p_unit_7',
    name: '苏曼卿',
    gender: 'female',
    bio: '被学院驱逐的炎术学徒，以余烬火球融化重甲。',
    classId: 'hedge_mage',
    squadIdx: 1,
    row: 0,
    col: 0,
  },
  {
    id: 'p_unit_8',
    name: '拓跋烈',
    gender: 'female',
    bio: '久经战场的自由剑士，随时待命增援前线。',
    classId: 'oath_footman',
    squadIdx: -1,
  },
];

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

interface PendingEnemyTurnStep {
  remainingEnemyIds: string[];
}

interface GameState {
  screen: GameScreen;
  hasActiveRun: boolean;
  difficulty: DifficultyLevel;
  runSeed: number;
  act: number;
  gold: number;
  relicIds: string[];

  // Permanent Workshop Mods (independent storage across ALL future runs!)
  permanentMods: PermanentModsData;

  // Audio Settings
  bgmVolume: number;
  sfxVolume: number;
  audioMuted: boolean;

  // Roster & 3x3 Squads
  units: Record<string, UnitInstance>;
  squads: Squad[];

  // Campaign Route Map
  campaignMap: CampaignActMap | null;
  activeNodeId: string | null;

  // Tactical Battle State
  tacticalMap: TacticalMapState | null;
  selectedSquadId: string | null;
  activeBattleResult: BattleResult | null;
  pendingEnemyTurn: PendingEnemyTurnStep | null;

  // Node-specific States
  shopOffers: ShopOffer[];
  shrineRelicChoices: string[];
  victoryReward: VictoryReward | null;

  // UI Modals
  showBarracks: boolean;
  showCodex: boolean;
  showSystemMenu: boolean;
  showStageEditor: boolean;
  exitedGame: boolean;
  inspectedUnitId: string | null;
  toastMessage: string | null;

  // Actions
  setDifficulty: (difficulty: DifficultyLevel) => void;
  startNewRun: (seed?: number, difficulty?: DifficultyLevel) => void;
  continueRun: () => void;
  returnToTitle: () => void;
  retreatToCampaignMap: () => void;
  clearSavedRun: () => void;
  exitGame: () => void;
  reenterFromExit: () => void;
  setShowBarracks: (open: boolean) => void;
  setShowCodex: (open: boolean) => void;
  setShowSystemMenu: (open: boolean) => void;
  setShowStageEditor: (open: boolean) => void;
  setInspectedUnitId: (unitId: string | null) => void;
  clearToast: () => void;

  // Permanent Workshop Mod Actions (apply immediately & persist across ALL future runs)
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

  // Campaign Node Actions
  enterCampaignNode: (nodeId: string) => void;
  campRestAll: () => void;
  campTrainLeadership: () => void;
  buyShopOffer: (offerId: string) => void;
  leaveNonCombatNode: () => void;
  chooseShrineRelic: (relicId: string) => void;
  chooseShrineBlessingHeal: () => void;

  // Squad & Roster Management
  createNewSquad: () => void;
  placeUnitInSquad: (squadId: string, unitId: string, row: GridRow, col: GridCol) => void;
  removeUnitFromSquad: (squadId: string, unitId: string) => void;
  setSquadLeader: (squadId: string, unitId: string) => void;
  promoteRosterUnit: (unitId: string, targetClassId: string) => void;
  updateUnitProfile: (
    unitId: string,
    profile: { name: string; gender: UnitGender; bio: string }
  ) => void;

  // Tactical Map Actions
  selectSquad: (squadId: string | null) => void;
  moveSelectedSquad: (x: number, y: number) => void;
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
  difficulty: DifficultyLevel,
  mods: PermanentModsData
): {
  units: Record<string, UnitInstance>;
  squads: Squad[];
} {
  const leadBonus = DIFFICULTY_CONFIGS[difficulty].leadershipBonus;
  const units: Record<string, UnitInstance> = {};
  const sq0Ids: string[] = [];
  const sq1Ids: string[] = [];

  DEFAULT_STARTER_HEROES.forEach((spec, idx) => {
    const ov = mods.starterHeroOverrides[spec.id];
    const resolvedClassId =
      ov && classRegistry.has(ov.classId) ? ov.classId : spec.classId;
    const inst = createUnitInstance(resolvedClassId, ov?.level ?? 1, {
      id: spec.id,
      name: ov?.name ?? spec.name,
      gender: ov?.gender ?? spec.gender,
      bio: ov?.bio ?? spec.bio,
      faction: 'player',
      row: spec.row,
      col: spec.col,
      seedIndex: (seed + idx) % 28,
      bonusStats: ov?.bonusStats,
    });
    units[inst.id] = inst;
    if (spec.squadIdx === 0) sq0Ids.push(inst.id);
    else if (spec.squadIdx === 1) sq1Ids.push(inst.id);
  });

  const squads: Squad[] = [
    {
      id: 'psquad_1',
      name: '铁誓第一盾团',
      faction: 'player',
      leaderUnitId: sq0Ids[0] ?? 'p_unit_1',
      unitIds: sq0Ids,
      maxLeadership: 60 + leadBonus,
      mapX: 1,
      mapY: 3,
      hasMoved: false,
      hasActed: false,
      morale: 100,
      bannerColor: '#1e3a5f',
    },
    {
      id: 'psquad_2',
      name: '灰烬骑兵先锋',
      faction: 'player',
      leaderUnitId: sq1Ids[0] ?? 'p_unit_5',
      unitIds: sq1Ids,
      maxLeadership: 55 + leadBonus,
      mapX: 2,
      mapY: 5,
      hasMoved: false,
      hasActed: false,
      morale: 100,
      bannerColor: '#2c4c3b',
    },
  ];

  return { units, squads };
}

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      screen: 'title',
      hasActiveRun: false,
      difficulty: 'standard',
      runSeed: 202607,
      act: 1,
      gold: 110,
      relicIds: [],
      permanentMods: initialPermanentMods,
      bgmVolume: 0.35,
      sfxVolume: 0.65,
      audioMuted: false,
      units: {},
      squads: [],
      campaignMap: null,
      activeNodeId: null,
      tacticalMap: null,
      selectedSquadId: null,
      activeBattleResult: null,
      pendingEnemyTurn: null,
      shopOffers: [],
      shrineRelicChoices: [],
      victoryReward: null,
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
        const { units, squads } = createInitialRoster(finalSeed, chosenDiff, mods);
        const campaignMap = generateCampaignAct(1, finalSeed);

        set({
          screen: 'campaign',
          hasActiveRun: true,
          difficulty: chosenDiff,
          permanentMods: mods,
          runSeed: finalSeed,
          act: 1,
          gold: 130,
          relicIds: ['ashen_chalice'],
          units,
          squads,
          campaignMap,
          activeNodeId: null,
          tacticalMap: null,
          selectedSquadId: null,
          activeBattleResult: null,
          pendingEnemyTurn: null,
          shopOffers: [],
          shrineRelicChoices: [],
          victoryReward: null,
          showBarracks: false,
          showCodex: false,
          showSystemMenu: false,
          showStageEditor: false,
          exitedGame: false,
          inspectedUnitId: null,
          toastMessage: `新远征已启程（${DIFFICULTY_CONFIGS[chosenDiff].name} · 种子 #${finalSeed}）`,
        });
      },

      continueRun: () => {
        const st = get();
        if (!st.hasActiveRun) return;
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
          inspectedUnitId: null,
          activeBattleResult: null,
          pendingEnemyTurn: null,
          toastMessage: '当前远征进度已自动保存。',
        }),
      retreatToCampaignMap: () =>
        set({
          screen: 'campaign',
          tacticalMap: null,
          activeNodeId: null,
          selectedSquadId: null,
          activeBattleResult: null,
          pendingEnemyTurn: null,
          showSystemMenu: false,
          showBarracks: false,
          toastMessage: '已撤回战役路线图。',
        }),
      clearSavedRun: () =>
        set({
          screen: 'title',
          hasActiveRun: false,
          campaignMap: null,
          tacticalMap: null,
          activeNodeId: null,
          selectedSquadId: null,
          activeBattleResult: null,
          pendingEnemyTurn: null,
          victoryReward: null,
          units: {},
          squads: [],
          relicIds: [],
          showSystemMenu: false,
          showBarracks: false,
          showCodex: false,
          toastMessage: '本地存档已清空。',
        }),
      exitGame: () => {
        set({
          showSystemMenu: false,
          showBarracks: false,
          showCodex: false,
          inspectedUnitId: null,
          activeBattleResult: null,
          pendingEnemyTurn: null,
          exitedGame: true,
        });
        try {
          window.close();
        } catch {
          // Browser tabs not opened via window.open ignore window.close(); fallback screen handles exit cleanly.
        }
      },
      reenterFromExit: () => set({ exitedGame: false, screen: 'title' }),
      setShowBarracks: (open) => set({ showBarracks: open }),
      setShowCodex: (open) => set({ showCodex: open }),
      setShowSystemMenu: (open) => set({ showSystemMenu: open }),
      setShowStageEditor: (open) => set({ showStageEditor: open }),
      setInspectedUnitId: (unitId) => set({ inspectedUnitId: unitId }),
      clearToast: () => set({ toastMessage: null }),

      saveUserCustomStage: (stage) => {
        const st = get();
        const curr = st.permanentMods;
        const idx = curr.customStages.findIndex((s) => s.id === stage.id);
        const nextStages =
          idx >= 0
            ? curr.customStages.map((s, i) => (i === idx ? stage : s))
            : [...curr.customStages, stage];
        const nextMods: PermanentModsData = { ...curr, customStages: nextStages };
        savePermanentMods(nextMods);
        applyPermanentModsToRegistries(nextMods);
        set({
          permanentMods: nextMods,
          toastMessage: `永久关卡【${stage.title}】已保存，今后每次游玩自动生效！`,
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

        // Refresh maxHp of any active units using this class
        const nextUnits = { ...st.units };
        for (const uid of Object.keys(nextUnits)) {
          if (nextUnits[uid].classId === cls.id) {
            const stats = computeUnitStats(nextUnits[uid], st.relicIds);
            nextUnits[uid] = {
              ...nextUnits[uid],
              maxHp: stats.maxHp,
              currentHp: Math.min(stats.maxHp, nextUnits[uid].currentHp),
              skillIds: [...cls.defaultSkills],
            };
          }
        }
        set({
          permanentMods: nextMods,
          units: nextUnits,
          toastMessage: `职业【${cls.name}】已永久保存并生效！`,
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
          toastMessage: `角色【${override.name}】属性与资料已永久保存，今后每次新开局均生效！`,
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

      enterCampaignNode: (nodeId) => {
        const st = get();
        if (!st.campaignMap) return;
        const node = st.campaignMap.nodes.find((n) => n.id === nodeId);
        if (!node) return;

        // Validate reachability
        if (st.campaignMap.currentNodeId === null) {
          if (node.layer !== 0) return;
        } else {
          const curr = st.campaignMap.nodes.find((n) => n.id === st.campaignMap!.currentNodeId);
          if (!curr || !curr.connections.includes(nodeId)) return;
        }

        if (node.type === 'camp') {
          set({ screen: 'camp', activeNodeId: nodeId });
          return;
        }

        const getPlayerMaxTier = (): 1 | 2 | 3 => {
          let maxT: 1 | 2 | 3 = 1;
          for (const u of Object.values(st.units)) {
            const t = classRegistry.get(u.classId)?.tier ?? 1;
            if (t > maxT) maxT = t;
          }
          return maxT;
        };

        if (node.type === 'merchant') {
          const offers = generateShopOffers(
            st.act,
            node.seed,
            st.relicIds,
            node.layer,
            getPlayerMaxTier()
          );
          set({ screen: 'merchant', activeNodeId: nodeId, shopOffers: offers });
          return;
        }

        if (node.type === 'shrine') {
          const pool = relicRegistry
            .getAll()
            .filter((r) => !st.relicIds.includes(r.id));
          // Deterministic shuffle by node seed so shrine offers varied common/rare/legendary relics
          const shuffled = [...pool].sort(
            (a, b) => ((a.id.charCodeAt(0) * 31 + node.seed) % 97) - ((b.id.charCodeAt(0) * 31 + node.seed) % 97)
          );
          const avail = shuffled.slice(0, 3).map((r) => r.id);
          set({ screen: 'shrine', activeNodeId: nodeId, shrineRelicChoices: avail });
          return;
        }

        // Combat node (skirmish / elite / boss)
        // Revive knocked-out player units at 25% HP before new map if they fell earlier, or ensure squads have alive units
        const preparedUnits: Record<string, UnitInstance> = { ...st.units };
        for (const id of Object.keys(preparedUnits)) {
          const u = preparedUnits[id];
          if (u.currentHp <= 0) {
            preparedUnits[id] = { ...u, currentHp: Math.max(1, Math.round(u.maxHp * 0.35)) };
          }
        }

        applyPermanentModsToRegistries(st.permanentMods);
        const deployableSquads = st.squads.filter((sq) => sq.unitIds.length > 0);
        const { map, deployedSquadPositions } = generateTacticalEncounter(
          node,
          deployableSquads,
          st.difficulty
        );

        const nextSquads = st.squads.map((sq) => {
          const pos = deployedSquadPositions[sq.id];
          return {
            ...sq,
            mapX: pos?.x ?? sq.mapX,
            mapY: pos?.y ?? sq.mapY,
            hasMoved: false,
            hasActed: false,
          };
        });

        set({
          screen: 'tactical',
          activeNodeId: nodeId,
          units: preparedUnits,
          squads: nextSquads,
          tacticalMap: map,
          selectedSquadId: nextSquads[0]?.id ?? null,
          activeBattleResult: null,
          pendingEnemyTurn: null,
        });
      },

      campRestAll: () => {
        const st = get();
        const nextUnits: Record<string, UnitInstance> = {};
        for (const [id, u] of Object.entries(st.units)) {
          const stats = computeUnitStats(u, st.relicIds);
          nextUnits[id] = { ...u, maxHp: stats.maxHp, currentHp: stats.maxHp };
        }
        set({
          units: nextUnits,
          toastMessage: '全军在篝火旁充分休整，生命值已完全恢复！',
        });
        get().leaveNonCombatNode();
      },

      campTrainLeadership: () => {
        const st = get();
        const nextSquads = st.squads.map((sq) => ({
          ...sq,
          maxLeadership: sq.maxLeadership + 6,
        }));
        set({
          squads: nextSquads,
          toastMessage: '完成战术演练：所有小队最大统御值 +6！',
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
            toastMessage: `已招募 ${offer.unit.name} 加入军营！打开「编队整备」可编入 3×3 战阵。`,
          });
        } else if (offer.kind === 'relic' && offer.relicId) {
          set({
            gold: st.gold - offer.price,
            shopOffers: nextOffers,
            relicIds: [...st.relicIds, offer.relicId],
            toastMessage: `获得遗物【${relicRegistry.get(offer.relicId)?.name ?? ''}】！`,
          });
        } else if (offer.kind === 'leadership' && offer.leadershipAmount) {
          set({
            gold: st.gold - offer.price,
            shopOffers: nextOffers,
            squads: st.squads.map((sq) => ({
              ...sq,
              maxLeadership: sq.maxLeadership + offer.leadershipAmount!,
            })),
            toastMessage: `购买兵权敕令：全小队最大统御值 +${offer.leadershipAmount}！`,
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
          const { unit } = awardUnitXp(u, 65);
          nextUnits[id] = { ...unit, currentHp: unit.maxHp };
        }
        set({
          units: nextUnits,
          toastMessage: '英灵赐福：全军回复满血并获得 +65 经验值！',
        });
        get().leaveNonCombatNode();
      },

      leaveNonCombatNode: () => {
        const st = get();
        if (!st.campaignMap || !st.activeNodeId) {
          set({ screen: 'campaign' });
          return;
        }
        const nodes = st.campaignMap.nodes.map((n) =>
          n.id === st.activeNodeId ? { ...n, cleared: true } : n
        );
        set({
          screen: 'campaign',
          campaignMap: { ...st.campaignMap, nodes, currentNodeId: st.activeNodeId },
          activeNodeId: null,
        });
      },

      // -------------------- Roster & 3x3 Squad Management --------------------
      createNewSquad: () => {
        const st = get();
        if (st.squads.length >= MAX_PLAYER_SQUADS) {
          set({ toastMessage: `最多同时编组 ${MAX_PLAYER_SQUADS} 支远征小队。` });
          return;
        }
        const cost = 65;
        if (st.gold < cost) {
          set({ toastMessage: `组建新小队需要 ${cost} 金币。` });
          return;
        }
        const idx = st.squads.length + 1;
        const bannerColors = ['#1e3a5f', '#2c4c3b', '#4c2c52', '#5c3d1e', '#3b242c', '#1f3f4a'];
        const newSquad: Squad = {
          id: `psquad_${Date.now().toString(36)}`,
          name: `铁誓第${idx}战团`,
          faction: 'player',
          leaderUnitId: '',
          unitIds: [],
          maxLeadership: 55,
          mapX: 1,
          mapY: 2,
          hasMoved: false,
          hasActed: false,
          morale: 100,
          bannerColor: bannerColors[(idx - 1) % bannerColors.length],
        };
        soundEngine.playSfx('click');
        set({
          gold: st.gold - cost,
          squads: [...st.squads, newSquad],
          toastMessage: `已组建【${newSquad.name}】！`,
        });
      },

      placeUnitInSquad: (squadId, unitId, row, col) => {
        const st = get();
        const squad = st.squads.find((s) => s.id === squadId);
        const unit = st.units[unitId];
        if (!squad || !unit) return;

        const check = canPlaceUnitInSquad(squad, unit, row, col, st.units, st.relicIds);
        if (!check.ok) {
          set({ toastMessage: check.reason ?? '无法编入该位置' });
          return;
        }

        const nextUnits = { ...st.units };
        const alreadyInSquad = squad.unitIds.includes(unitId);

        // If swapping with another unit inside the same squad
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

        // Remove from any other squad first
        const nextSquads = st.squads.map((sq) => {
          if (sq.id === squadId) {
            const ids = sq.unitIds.includes(unitId) ? sq.unitIds : [...sq.unitIds, unitId];
            return {
              ...sq,
              unitIds: ids,
              leaderUnitId: sq.leaderUnitId && ids.includes(sq.leaderUnitId) ? sq.leaderUnitId : ids[0] ?? '',
            };
          }
          if (sq.unitIds.includes(unitId)) {
            const filtered = sq.unitIds.filter((id) => id !== unitId);
            return {
              ...sq,
              unitIds: filtered,
              leaderUnitId: sq.leaderUnitId === unitId ? filtered[0] ?? '' : sq.leaderUnitId,
            };
          }
          return sq;
        });

        set({ units: nextUnits, squads: nextSquads });
      },

      removeUnitFromSquad: (squadId, unitId) => {
        const st = get();
        const unit = st.units[unitId];
        if (!unit) return;

        const nextUnits = {
          ...st.units,
          [unitId]: { ...unit, row: undefined, col: undefined },
        };
        const nextSquads = st.squads.map((sq) => {
          if (sq.id !== squadId) return sq;
          const filtered = sq.unitIds.filter((id) => id !== unitId);
          return {
            ...sq,
            unitIds: filtered,
            leaderUnitId: sq.leaderUnitId === unitId ? filtered[0] ?? '' : sq.leaderUnitId,
          };
        });
        set({ units: nextUnits, squads: nextSquads });
      },

      setSquadLeader: (squadId, unitId) => {
        set((st) => ({
          squads: st.squads.map((sq) =>
            sq.id === squadId && sq.unitIds.includes(unitId)
              ? { ...sq, leaderUnitId: unitId }
              : sq
          ),
        }));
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
          set({ toastMessage: `转职为【${targetCls.name}】需要 ${cost} 金币` });
          return;
        }
        const promoted = promoteUnit(unit, targetClassId);
        soundEngine.playSfx('promote');
        set({
          gold: st.gold - cost,
          units: { ...st.units, [unitId]: promoted },
          toastMessage: `${unit.name} 荣耀进阶为 ${targetCls.tier} 阶【${targetCls.name}】！（原有成长属性完整保留，等级重置为 Lv.1）`,
        });
      },

      updateUnitProfile: (unitId, profile) => {
        const st = get();
        const unit = st.units[unitId];
        if (!unit) return;
        const trimmedName = profile.name.trim() || unit.name;
        set({
          units: {
            ...st.units,
            [unitId]: {
              ...unit,
              name: trimmedName,
              gender: profile.gender,
              bio: profile.bio.trim(),
            },
          },
          toastMessage: `已更新 ${trimmedName} 的角色资料。`,
        });
      },

      // -------------------- Tactical SRPG Map Actions --------------------
      selectSquad: (squadId) => set({ selectedSquadId: squadId }),

      moveSelectedSquad: (x, y) => {
        const st = get();
        if (!st.tacticalMap || st.tacticalMap.phase !== 'player' || !st.selectedSquadId) return;
        const squad = st.squads.find((s) => s.id === st.selectedSquadId);
        if (!squad || squad.hasMoved || squad.hasActed) return;

        const allUnits = { ...st.units, ...st.tacticalMap.enemyUnits };
        const reachable = getReachableTiles(
          st.tacticalMap,
          squad,
          [...st.squads, ...st.tacticalMap.enemySquads],
          allUnits,
          st.relicIds
        );
        if (!reachable.has(`${x},${y}`)) return;

        soundEngine.playSfx('move');
        const nextSquads = st.squads.map((sq) =>
          sq.id === squad.id ? { ...sq, mapX: x, mapY: y, hasMoved: true } : sq
        );
        const movedSquad = nextSquads.find((s) => s.id === squad.id)!;
        const attackables = getAttackableEnemyIds(
          movedSquad,
          x,
          y,
          st.tacticalMap.enemySquads,
          allUnits,
          st.relicIds,
          st.tacticalMap
        );

        // If no enemies are in attack range after moving, mark acted automatically for smooth flow
        const autoFinish = attackables.length === 0;
        const finalSquads = autoFinish
          ? nextSquads.map((sq) => (sq.id === squad.id ? { ...sq, hasActed: true } : sq))
          : nextSquads;

        set({
          squads: finalSquads,
          tacticalMap: {
            ...st.tacticalMap,
            battleLog: [
              ...st.tacticalMap.battleLog.slice(-18),
              `${squad.name} 推进至 (${x}, ${y})${autoFinish ? ' 并待命。' : '，可向射程内敌军发起接战！'}`,
            ],
          },
        });
      },

      waitSelectedSquad: () => {
        const st = get();
        if (!st.selectedSquadId || !st.tacticalMap) return;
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
          st.tacticalMap.nodeType === 'boss'
            ? 'bg_cathedral_eclipse'
            : defTerrain.backgroundId;

        const result = simulateSquadBattle({
          seed: battleSeed,
          attackerSquad: attacker,
          defenderSquad: defender,
          unitsById: allUnits,
          playerRelicIds: st.relicIds,
          attackerTerrain: atkTerrain,
          defenderTerrain: defTerrain,
          backgroundId: bgId,
        });

        set({
          activeBattleResult: result,
        });
      },

      finishBattleCutscene: () => {
        const st = get();
        if (!st.activeBattleResult || !st.tacticalMap) return;
        const result = st.activeBattleResult;

        const nextPlayerUnits = { ...st.units };
        const nextEnemyUnits = { ...st.tacticalMap.enemyUnits };

        // Apply post-battle HP & XP (including XP relics)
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

        // Mark attacking player squad as acted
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
          // Post-battle recovery from Difficulty preset + Relics (e.g. Ashen Chalice)
          let healPct = DIFFICULTY_CONFIGS[st.difficulty].postBattleHealPct;
          let goldBonusPct = 0;
          for (const rId of st.relicIds) {
            const r = relicRegistry.get(rId);
            healPct += r?.modifiers.healAfterBattlePct ?? 0;
            goldBonusPct += r?.modifiers.goldBonusPct ?? 0;
          }
          if (healPct > 0) {
            for (const uid of Object.keys(nextPlayerUnits)) {
              const u = nextPlayerUnits[uid];
              if (u.currentHp > 0) {
                nextPlayerUnits[uid] = {
                  ...u,
                  currentHp: Math.min(u.maxHp, u.currentHp + Math.round((u.maxHp * healPct) / 100)),
                };
              }
            }
          }

          let playerMaxTier: 1 | 2 | 3 = 1;
          for (const u of Object.values(nextPlayerUnits)) {
            const t = classRegistry.get(u.classId)?.tier ?? 1;
            if (t > playerMaxTier) playerMaxTier = t;
          }

          const activeNode = st.campaignMap?.nodes.find((n) => n.id === st.activeNodeId);
          const reward = activeNode
            ? generateVictoryReward(
                activeNode,
                st.relicIds,
                st.difficulty,
                playerMaxTier,
                nextMap.customRewardGold
              )
            : {
                gold: 80,
                xpPerUnit: 55,
                recruitChoices: [],
                relicChoices: [],
                claimedRecruit: true,
                claimedRelic: true,
                isActBoss: false,
              };

          // Award tactical map completion XP to all player units so whole army levels smoothly
          if (reward.xpPerUnit > 0) {
            for (const uid of Object.keys(nextPlayerUnits)) {
              const u = nextPlayerUnits[uid];
              const { unit: leveled } = awardUnitXp(u, reward.xpPerUnit, st.relicIds);
              nextPlayerUnits[uid] = leveled;
            }
          }

          reward.gold = Math.round(reward.gold * (1 + goldBonusPct / 100));

          soundEngine.playSfx('victory');
          set({
            units: nextPlayerUnits,
            squads: nextSquads,
            tacticalMap: null,
            activeBattleResult: null,
            pendingEnemyTurn: null,
            gold: st.gold + reward.gold,
            victoryReward: reward,
            screen: 'victory_reward',
          });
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

        // Otherwise keep playing tactical map; if enemy turn had queued squads, continue enemy phase!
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
          tacticalMap: {
            ...st.tacticalMap,
            phase: 'enemy',
            battleLog: [...st.tacticalMap.battleLog.slice(-18), '── 敌军行动阶段 ──'],
          },
          pendingEnemyTurn: { remainingEnemyIds: aliveEnemies },
        });

        setTimeout(() => runEnemyStep(get, set), 180);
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
        const isActBoss = st.victoryReward?.isActBoss ?? false;

        if (isActBoss) {
          if (st.act >= TOTAL_CAMPAIGN_ACTS) {
            set({
              screen: 'campaign_victory',
              hasActiveRun: false,
              victoryReward: null,
            });
            return;
          }
          const nextAct = st.act + 1;
          const nextCampaignMap = generateCampaignAct(nextAct, st.runSeed);
          // Full heal between Acts
          const healedUnits: Record<string, UnitInstance> = {};
          for (const [id, u] of Object.entries(st.units)) {
            healedUnits[id] = { ...u, currentHp: u.maxHp };
          }
          set({
            act: nextAct,
            units: healedUnits,
            campaignMap: nextCampaignMap,
            activeNodeId: null,
            victoryReward: null,
            screen: 'campaign',
            toastMessage: `已攻克本幕关隘！进入 ${nextCampaignMap.actName}`,
          });
          return;
        }

        if (st.campaignMap && st.activeNodeId) {
          const nodes = st.campaignMap.nodes.map((n) =>
            n.id === st.activeNodeId ? { ...n, cleared: true } : n
          );
          set({
            campaignMap: { ...st.campaignMap, nodes, currentNodeId: st.activeNodeId },
            activeNodeId: null,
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
          version: 1,
          runSeed: st.runSeed,
          act: st.act,
          gold: st.gold,
          relicIds: st.relicIds,
          units: st.units,
          squads: st.squads,
          campaignMap: st.campaignMap,
          hasActiveRun: st.hasActiveRun,
        };
        return JSON.stringify(payload, null, 2);
      },

      importSaveJson: (raw) => {
        try {
          const data = JSON.parse(raw);
          if (!data || !data.units || !data.squads || !data.campaignMap) return false;
          set({
            hasActiveRun: true,
            runSeed: data.runSeed ?? 202607,
            act: data.act ?? 1,
            gold: data.gold ?? 100,
            relicIds: data.relicIds ?? [],
            units: data.units,
            squads: data.squads,
            campaignMap: data.campaignMap,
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
      name: 'iron-oath-tactics-save-v1',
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
        units: state.units,
        squads: state.squads,
        campaignMap: state.campaignMap,
        activeNodeId: state.activeNodeId,
        tacticalMap: state.tacticalMap,
      }),
      onRehydrateStorage: () => (state) => {
        const mods = loadPermanentMods();
        applyPermanentModsToRegistries(mods);
        if (state) {
          state.permanentMods = mods;
          // Migrate legacy 'casual' difficulty safely to 'standard'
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

    const updatedEnemies = st.tacticalMap.enemySquads.map((e) =>
      e.id === enemy.id
        ? { ...e, mapX: action.moveToX, mapY: action.moveToY, hasMoved: true, hasActed: true }
        : e
    );

    const logText = action.attackTargetSquadId
      ? `敌军【${enemy.name}】推进并向我方发起猛攻！`
      : `敌军【${enemy.name}】向 (${action.moveToX}, ${action.moveToY}) 逼近。`;

    set({
      tacticalMap: {
        ...st.tacticalMap,
        enemySquads: updatedEnemies,
        battleLog: [...st.tacticalMap.battleLog.slice(-18), logText],
      },
      pendingEnemyTurn: { remainingEnemyIds: queue },
    });

    if (action.attackTargetSquadId) {
      get().engageEnemySquad(enemy.id, action.attackTargetSquadId);
      return; // Pause AI loop until battle theater finishes
    }

    // Move-only enemy: step smoothly to next enemy
    setTimeout(() => runEnemyStep(get, set), 220);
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

  // Apply Fort terrain healing for player squads at start of player turn
  const nextUnits = { ...st.units };
  for (const sq of st.squads) {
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

  const nextTurn = st.tacticalMap.turn + 1;
  set({
    units: nextUnits,
    squads: st.squads.map((sq) => ({ ...sq, hasMoved: false, hasActed: false })),
    tacticalMap: {
      ...st.tacticalMap,
      turn: nextTurn,
      phase: 'player',
      battleLog: [...st.tacticalMap.battleLog.slice(-18), `══ 第 ${nextTurn} 回合 · 我军阶段 ══`],
    },
    pendingEnemyTurn: null,
  });
}
