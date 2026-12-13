import React, { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Crown,
  Download,
  Hammer,
  Map as MapIcon,
  Plus,
  RotateCcw,
  Save,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Upload,
  UserCog,
  X,
} from 'lucide-react';
import type {
  BaseStats,
  CampaignNodeType,
  ClassDef,
  CustomStageDef,
  CustomStageEnemySpec,
  EffectPrimitive,
  GridCol,
  GridRow,
  SkillDef,
  SkillTrigger,
  StatusId,
  TargetPattern,
  UnitGender,
  UnitRole,
  VfxStyle,
} from '../engine/types';
import { classRegistry, customStageRegistry, skillRegistry } from '../engine/registries';
import { makePortraitSpec } from '../data/assets';
import { DEFAULT_STARTER_HEROES, useGameStore } from '../store/gameStore';
import type { StarterHeroOverride } from '../store/permanentMods';

type WorkshopTab = 'stages' | 'heroes' | 'classes' | 'skills' | 'modpack';

type BrushType =
  | '.'
  | 'R'
  | 'F'
  | 'H'
  | 'U'
  | 'C'
  | 'B'
  | 'W'
  | 'M'
  | 'SPAWN'
  | 'ENEMY_POS';

const BRUSHES: Array<{ key: BrushType; label: string; color: string; short: string }> = [
  { key: '.', label: '平原', color: '#2c3024', short: '.' },
  { key: 'R', label: '驿道', color: '#5c503e', short: '道' },
  { key: 'F', label: '森林', color: '#1b3120', short: '林' },
  { key: 'H', label: '高地', color: '#55493b', short: '高' },
  { key: 'U', label: '废墟', color: '#454143', short: '墟' },
  { key: 'C', label: '堡垒', color: '#7a6337', short: '堡' },
  { key: 'B', label: '拱桥', color: '#745c40', short: '桥' },
  { key: 'W', label: '河流', color: '#1a3345', short: '水' },
  { key: 'M', label: '绝壁', color: '#2a2628', short: '山' },
  { key: 'SPAWN', label: '我方出生点', color: '#1d4ed8', short: '我' },
  { key: 'ENEMY_POS', label: '定位敌队', color: '#b91c1c', short: '敌' },
];

const LAYER_LABELS = [
  { layer: 0, label: '第1层' },
  { layer: 1, label: '第2层' },
  { layer: 2, label: '第3层' },
  { layer: 3, label: '第4层' },
  { layer: 4, label: '第5层' },
  { layer: 5, label: '第6层' },
  { layer: 6, label: '第7层(Boss)' },
];

const STAT_KEYS: Array<{ key: keyof BaseStats; label: string }> = [
  { key: 'maxHp', label: '生命 HP' },
  { key: 'atk', label: '物攻 ATK' },
  { key: 'mag', label: '魔强 MAG' },
  { key: 'def', label: '物防 DEF' },
  { key: 'res', label: '魔抗 RES' },
  { key: 'spd', label: '速度 SPD' },
  { key: 'leadership', label: '统御 LEAD' },
  { key: 'crit', label: '暴击%' },
  { key: 'acc', label: '命中%' },
  { key: 'eva', label: '闪避%' },
  { key: 'ap', label: '主动 AP' },
  { key: 'pp', label: '被动 PP' },
];

function createBlankStage(): CustomStageDef {
  return {
    id: `custom_stage_${Date.now().toString(36)}`,
    title: '自定义永久关卡',
    subtitle: '永久保存并可在后续所有远征中生效',
    act: 1,
    layers: [1],
    nodeTypes: ['skirmish'],
    width: 10,
    height: 8,
    objective: 'rout',
    layout: Array.from({ length: 8 }, (_, y) => (y === 3 ? '.RRRRRRRR.' : '..........')),
    playerSpawns: [
      { x: 1, y: 2 },
      { x: 1, y: 4 },
      { x: 2, y: 3 },
    ],
    enemies: [
      {
        squadName: '灰烬前哨队',
        mapX: 7,
        mapY: 3,
        units: [
          { classId: 'raider_bandit', name: '西格蒙德', level: 1, row: 1, col: 2 },
          { classId: 'poacher_crossbow', name: '阿德里安', level: 1, row: 1, col: 0 },
        ],
      },
    ],
    rewardGold: 100,
  };
}

function createBlankClass(): ClassDef {
  const id = `custom_class_${Date.now().toString(36)}`;
  const p = makePortraitSpec(id, true);
  return {
    id,
    name: '自定义新职业',
    englishName: 'Custom Class',
    title: '铁誓新兵',
    description: '在永久数据工坊中创建的自定义职业。',
    tier: 1,
    role: 'striker',
    tags: ['infantry'],
    leadershipCost: 8,
    recruitCost: 42,
    promoteCost: 75,
    moveRange: 5,
    attackRange: { min: 1, max: 1 },
    baseStats: {
      maxHp: 105,
      atk: 32,
      mag: 14,
      def: 24,
      res: 18,
      spd: 24,
      leadership: 14,
      crit: 14,
      acc: 90,
      eva: 12,
      ap: 1,
      pp: 2,
    },
    growth: { maxHp: 3.4, atk: 1.1, mag: 0.4, def: 0.8, res: 0.6, spd: 0.6, leadership: 0.85 },
    maxSkillSlots: 3,
    defaultSkills: ['oath_slash', 'riposte_counter'],
    promotionTargets: [],
    portraitIdle: p.idle,
    portraitAttack: p.attack,
    portraitEnemyIdle: p.enemyIdle,
    portraitEnemyAttack: p.enemyAttack,
    heraldry: {
      primaryColor: '#3a2b20',
      secondaryColor: '#19130e',
      accentColor: '#d4af37',
      emblem: 'sword',
      romanTier: 'I',
    },
    enemyOnly: false,
  };
}

function createBlankSkill(): SkillDef {
  return {
    id: `custom_skill_${Date.now().toString(36)}`,
    name: '自定义战技',
    englishName: 'Custom Skill',
    description: '在永久数据工坊中创建的原子化技能。',
    kind: 'active',
    trigger: 'on_turn',
    costType: 'AP',
    cost: 1,
    priority: 65,
    targetRule: { faction: 'enemy', pattern: 'front_first_single' },
    vfx: {
      style: 'melee_slash',
      color: '#f59e0b',
      secondaryColor: '#fef3c7',
      lunge: true,
      hitStopMs: 80,
      shakeIntensity: 9,
    },
    effects: [{ type: 'damage', scalingStat: 'atk', power: 1.2, damageType: 'physical' }],
  };
}

function resizeLayout(layout: string[], newW: number, newH: number): string[] {
  const out: string[] = [];
  for (let y = 0; y < newH; y++) {
    const oldRow = layout[y] ?? '';
    let row = oldRow.slice(0, newW);
    if (row.length < newW) row += '.'.repeat(newW - row.length);
    out.push(row);
  }
  return out;
}

export const DataWorkshopModal: React.FC = () => {
  const permanentMods = useGameStore((s) => s.permanentMods);
  const saveUserCustomStage = useGameStore((s) => s.saveUserCustomStage);
  const deleteUserCustomStage = useGameStore((s) => s.deleteUserCustomStage);
  const savePermanentClass = useGameStore((s) => s.savePermanentClass);
  const deletePermanentClass = useGameStore((s) => s.deletePermanentClass);
  const savePermanentSkill = useGameStore((s) => s.savePermanentSkill);
  const deletePermanentSkill = useGameStore((s) => s.deletePermanentSkill);
  const savePermanentStarterHero = useGameStore((s) => s.savePermanentStarterHero);
  const deletePermanentStarterHero = useGameStore((s) => s.deletePermanentStarterHero);
  const exportPermanentModsJson = useGameStore((s) => s.exportPermanentModsJson);
  const importPermanentModsJson = useGameStore((s) => s.importPermanentModsJson);
  const resetAllPermanentMods = useGameStore((s) => s.resetAllPermanentMods);
  const setShowStageEditor = useGameStore((s) => s.setShowStageEditor);

  const [tab, setTab] = useState<WorkshopTab>('stages');

  // ==================== TAB 1: STAGES STATE ====================
  const allStages = customStageRegistry.getAll();
  const userStageIds = useMemo(
    () => new Set(permanentMods.customStages.map((s) => s.id)),
    [permanentMods.customStages]
  );
  const [stageDraft, setStageDraft] = useState<CustomStageDef>(() =>
    allStages[0] ? JSON.parse(JSON.stringify(allStages[0])) : createBlankStage()
  );
  const [brush, setBrush] = useState<BrushType>('F');
  const [selectedEnemyIdx, setSelectedEnemyIdx] = useState(0);
  const [newUnitClassId, setNewUnitClassId] = useState('raider_bandit');
  const [newUnitLevel, setNewUnitLevel] = useState(1);

  // ==================== TAB 2: HEROES STATE ====================
  const [selectedHeroId, setSelectedHeroId] = useState<string>(DEFAULT_STARTER_HEROES[0].id);
  const buildHeroDraft = (unitId: string): StarterHeroOverride => {
    const ov = permanentMods.starterHeroOverrides[unitId];
    if (ov) return JSON.parse(JSON.stringify(ov));
    const def = DEFAULT_STARTER_HEROES.find((h) => h.id === unitId) ?? DEFAULT_STARTER_HEROES[0];
    return {
      unitId: def.id,
      name: def.name,
      gender: def.gender,
      bio: def.bio,
      classId: def.classId,
      level: 1,
      bonusStats: {},
    };
  };
  const [heroDraft, setHeroDraft] = useState<StarterHeroOverride>(() =>
    buildHeroDraft(DEFAULT_STARTER_HEROES[0].id)
  );
  const [applyHeroToCurrent, setApplyHeroToCurrent] = useState(true);

  // ==================== TAB 3: CLASSES STATE ====================
  const allClasses = classRegistry.getAll();
  const customClassIds = useMemo(
    () => new Set(permanentMods.customClasses.map((c) => c.id)),
    [permanentMods.customClasses]
  );
  const [classDraft, setClassDraft] = useState<ClassDef>(() =>
    JSON.parse(JSON.stringify(allClasses[0]))
  );

  // ==================== TAB 4: SKILLS STATE ====================
  const allSkills = skillRegistry.getAll();
  const customSkillIds = useMemo(
    () => new Set(permanentMods.customSkills.map((sk) => sk.id)),
    [permanentMods.customSkills]
  );
  const [skillDraft, setSkillDraft] = useState<SkillDef>(() =>
    JSON.parse(JSON.stringify(allSkills[0]))
  );

  // ==================== TAB 5: MOD PACK STATE ====================
  const [modJson, setModJson] = useState('');
  const [modFeedback, setModFeedback] = useState<string | null>(null);

  const sortedEnemySelectClasses = useMemo(
    () =>
      [...allClasses].sort(
        (a, b) => Number(Boolean(b.enemyOnly)) - Number(Boolean(a.enemyOnly)) || a.tier - b.tier
      ),
    [allClasses]
  );

  // Stage paint helpers
  const activeEnemy: CustomStageEnemySpec | undefined = stageDraft.enemies[selectedEnemyIdx];
  const handleTilePaint = (x: number, y: number) => {
    if (brush === 'SPAWN') {
      const idx = stageDraft.playerSpawns.findIndex((p) => p.x === x && p.y === y);
      const nextSpawns =
        idx >= 0
          ? stageDraft.playerSpawns.filter((_, i) => i !== idx)
          : [...stageDraft.playerSpawns.slice(0, 11), { x, y }];
      setStageDraft({ ...stageDraft, playerSpawns: nextSpawns });
      return;
    }
    if (brush === 'ENEMY_POS') {
      if (!activeEnemy) return;
      setStageDraft({
        ...stageDraft,
        enemies: stageDraft.enemies.map((e, i) =>
          i === selectedEnemyIdx ? { ...e, mapX: x, mapY: y } : e
        ),
      });
      return;
    }
    setStageDraft({
      ...stageDraft,
      layout: stageDraft.layout.map((r, ry) =>
        ry === y ? r.slice(0, x) + brush + r.slice(x + 1) : r
      ),
    });
  };

  return (
    <div
      className="fixed inset-0 z-[52] flex items-center justify-center bg-black/82 backdrop-blur-[2px] p-3"
      onClick={() => setShowStageEditor(false)}
    >
      <div
        className="panel-parchment rounded-lg w-[1260px] max-w-[98vw] h-[93vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="px-5 py-3.5 border-b border-[#b99b63]/30 bg-black/35 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Hammer className="w-5 h-5 text-[#d4af37]" />
            <div>
              <h2 className="text-lg font-bold text-[#f6ebd4]">
                铁誓永久数据工坊 · Permanent Visual Workshop
              </h2>
              <p className="text-xs text-[#a8997e]">
                在此修改或新增的关卡、角色属性、职业与技能均保存在独立永久存储中，新开档及后续每次游玩自动生效
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowStageEditor(false)}
            className="btn-iron p-2 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 py-2.5 border-b border-[#b99b63]/20 bg-black/25 flex flex-wrap gap-2">
          {[
            { id: 'stages', label: `关卡设计 (${allStages.length})`, icon: <MapIcon className="w-3.5 h-3.5" /> },
            { id: 'heroes', label: `初始角色与属性 (${DEFAULT_STARTER_HEROES.length})`, icon: <UserCog className="w-3.5 h-3.5" /> },
            { id: 'classes', label: `职业工坊 (${allClasses.length})`, icon: <Shield className="w-3.5 h-3.5" /> },
            { id: 'skills', label: `技能工坊 (${allSkills.length})`, icon: <Swords className="w-3.5 h-3.5" /> },
            { id: 'modpack', label: '永久 Mod 包导入/导出', icon: <Code2 className="w-3.5 h-3.5" /> },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setTab(t.id as WorkshopTab);
                if (t.id === 'modpack') {
                  setModJson(exportPermanentModsJson());
                  setModFeedback(null);
                }
              }}
              className={`px-3.5 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                tab === t.id ? 'btn-gold' : 'btn-iron'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* ==================== TAB 1: STAGES ==================== */}
        {tab === 'stages' && (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-[220px_1fr_340px] overflow-hidden">
            {/* Stage List */}
            <div className="border-r border-[#b99b63]/25 p-3 overflow-y-auto bg-black/20 space-y-2">
              <button
                onClick={() => {
                  setStageDraft(createBlankStage());
                  setSelectedEnemyIdx(0);
                }}
                className="btn-gold w-full py-2 rounded text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                新建永久关卡
              </button>
              {allStages.map((st) => (
                <div
                  key={st.id}
                  onClick={() => {
                    setStageDraft(JSON.parse(JSON.stringify(st)));
                    setSelectedEnemyIdx(0);
                  }}
                  className={`p-2.5 rounded border text-xs cursor-pointer ${
                    st.id === stageDraft.id
                      ? 'bg-[#3b2f21] border-[#d4af37]'
                      : 'panel-stone hover:border-[#b99b63]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-[#f5ead4] truncate">{st.title}</span>
                    {userStageIds.has(st.id) && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteUserCustomStage(st.id);
                        }}
                        className="text-[#f87171] p-0.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="text-[10px] text-[#a8997e] mt-0.5">
                    {st.act ? `第${st.act}幕` : '任意幕'} ·{' '}
                    {st.layers?.length ? `第${st.layers.map((l) => l + 1).join('/')}层` : '任意层'}
                  </div>
                </div>
              ))}
            </div>

            {/* Terrain Painter */}
            <div className="p-4 overflow-y-auto flex flex-col gap-3">
              <div className="panel-stone rounded p-2 flex flex-wrap gap-1.5 items-center justify-between">
                <div className="flex flex-wrap gap-1.5">
                  {BRUSHES.map((b) => (
                    <button
                      key={b.key}
                      onClick={() => setBrush(b.key)}
                      style={{ backgroundColor: b.color }}
                      className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                        brush === b.key
                          ? 'border-[#fbbf24] ring-1 ring-[#fbbf24] text-white'
                          : 'border-white/15 text-[#d6cbb5]'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => saveUserCustomStage(stageDraft)}
                  className="btn-gold px-3.5 py-1.5 rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  永久保存关卡
                </button>
              </div>

              <div className="flex-1 flex items-center justify-center panel-stone rounded p-4 overflow-auto">
                <div
                  className="grid gap-1"
                  style={{
                    gridTemplateColumns: `repeat(${stageDraft.width}, minmax(32px, 42px))`,
                  }}
                >
                  {stageDraft.layout.map((rowStr, y) =>
                    Array.from({ length: stageDraft.width }, (_, x) => {
                      const ch = (rowStr[x] ?? '.') as BrushType;
                      const bMeta = BRUSHES.find((b) => b.key === ch) ?? BRUSHES[0];
                      const spIdx = stageDraft.playerSpawns.findIndex((p) => p.x === x && p.y === y);
                      const enIdx = stageDraft.enemies.findIndex((e) => e.mapX === x && e.mapY === y);
                      return (
                        <button
                          key={`${x}_${y}`}
                          onClick={() => handleTilePaint(x, y)}
                          style={{ backgroundColor: bMeta.color }}
                          className="aspect-square rounded border border-white/15 hover:border-[#fbbf24] relative flex items-center justify-center text-[11px] font-bold text-[#e5dcc8]/85 cursor-pointer"
                        >
                          <span>{bMeta.short}</span>
                          {spIdx >= 0 && (
                            <span className="absolute inset-0.5 rounded bg-[#1d4ed8]/85 border border-[#93c5fd] flex items-center justify-center text-[10px] text-white">
                              我{spIdx + 1}
                            </span>
                          )}
                          {enIdx >= 0 && (
                            <span
                              className={`absolute inset-0.5 rounded border flex items-center justify-center text-[10px] text-white ${
                                enIdx === selectedEnemyIdx
                                  ? 'bg-[#dc2626] border-[#fde047]'
                                  : 'bg-[#7f1d1d]/90 border-[#f87171]'
                              }`}
                            >
                              {stageDraft.enemies[enIdx].isBoss ? '♛' : `敌${enIdx + 1}`}
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Stage Metadata + Enemy 3x3 */}
            <div className="border-l border-[#b99b63]/25 p-4 overflow-y-auto bg-black/20 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-[#a8997e]">关卡 ID</label>
                  <input
                    value={stageDraft.id}
                    onChange={(e) => setStageDraft({ ...stageDraft, id: e.target.value })}
                    className="w-full mt-0.5 bg-black/50 border border-[#8e7447]/40 rounded px-2 py-1"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-[#a8997e]">通关金币</label>
                  <input
                    type="number"
                    value={stageDraft.rewardGold}
                    onChange={(e) =>
                      setStageDraft({ ...stageDraft, rewardGold: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full mt-0.5 bg-black/50 border border-[#8e7447]/40 rounded px-2 py-1"
                  />
                </div>
              </div>
              <div>
                <label className="text-[10px] text-[#a8997e]">关卡标题</label>
                <input
                  value={stageDraft.title}
                  onChange={(e) => setStageDraft({ ...stageDraft, title: e.target.value })}
                  className="w-full mt-0.5 bg-black/50 border border-[#8e7447]/40 rounded px-2 py-1"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[10px] text-[#a8997e]">生效幕数</label>
                  <select
                    value={stageDraft.act ?? ''}
                    onChange={(e) =>
                      setStageDraft({
                        ...stageDraft,
                        act: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    className="w-full mt-0.5 bg-[#171310] border border-[#8e7447]/40 rounded px-2 py-1"
                  >
                    <option value="">任意幕</option>
                    <option value="1">第 1 幕</option>
                    <option value="2">第 2 幕</option>
                    <option value="3">第 3 幕</option>
                    <option value="4">第 4 幕</option>
                    <option value="5">第 5 幕</option>
                    <option value="6">第 6 幕</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-[#a8997e]">尺寸 宽×高</label>
                  <div className="flex gap-1 mt-0.5">
                    <input
                      type="number"
                      min={8}
                      max={14}
                      value={stageDraft.width}
                      onChange={(e) => {
                        const w = Math.max(8, Math.min(14, Number(e.target.value) || 10));
                        setStageDraft({
                          ...stageDraft,
                          width: w,
                          layout: resizeLayout(stageDraft.layout, w, stageDraft.height),
                        });
                      }}
                      className="w-1/2 bg-black/50 border border-[#8e7447]/40 rounded px-1 py-1 text-center"
                    />
                    <input
                      type="number"
                      min={6}
                      max={10}
                      value={stageDraft.height}
                      onChange={(e) => {
                        const h = Math.max(6, Math.min(10, Number(e.target.value) || 8));
                        setStageDraft({
                          ...stageDraft,
                          height: h,
                          layout: resizeLayout(stageDraft.layout, stageDraft.width, h),
                        });
                      }}
                      className="w-1/2 bg-black/50 border border-[#8e7447]/40 rounded px-1 py-1 text-center"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[10px] text-[#a8997e]">目标</label>
                  <select
                    value={stageDraft.objective}
                    onChange={(e) =>
                      setStageDraft({
                        ...stageDraft,
                        objective: e.target.value as CustomStageDef['objective'],
                      })
                    }
                    className="w-full mt-0.5 bg-[#171310] border border-[#8e7447]/40 rounded px-2 py-1"
                  >
                    <option value="rout">全歼敌军</option>
                    <option value="defeat_boss">击破首领</option>
                  </select>
                </div>
              </div>

              {/* Layers */}
              <div>
                <label className="text-[10px] text-[#a8997e]">精准绑定层级</label>
                <div className="flex flex-wrap gap-1 mt-1">
                  {LAYER_LABELS.map((item) => {
                    const active = stageDraft.layers?.includes(item.layer) ?? false;
                    return (
                      <button
                        key={item.layer}
                        onClick={() => {
                          const curr = stageDraft.layers ?? [];
                          const next = active
                            ? curr.filter((l) => l !== item.layer)
                            : [...curr, item.layer].sort((a, b) => a - b);
                          setStageDraft({ ...stageDraft, layers: next.length ? next : undefined });
                        }}
                        className={`px-2 py-0.5 rounded text-[10px] border cursor-pointer ${
                          active
                            ? 'bg-[#6b4e1e] border-[#fbbf24] text-[#fff3d1]'
                            : 'bg-black/40 border-white/15 text-[#a8997e]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Node Types */}
              <div className="flex gap-1.5">
                {(
                  [
                    ['skirmish', '普通遭遇战'],
                    ['elite', '精锐强敌'],
                    ['boss', '关隘Boss'],
                  ] as Array<[CampaignNodeType, string]>
                ).map(([nt, label]) => {
                  const active = stageDraft.nodeTypes?.includes(nt) ?? false;
                  return (
                    <button
                      key={nt}
                      onClick={() => {
                        const curr = stageDraft.nodeTypes ?? [];
                        const next = active ? curr.filter((t) => t !== nt) : [...curr, nt];
                        setStageDraft({ ...stageDraft, nodeTypes: next.length ? next : undefined });
                      }}
                      className={`px-2 py-1 rounded text-[10px] border cursor-pointer ${
                        active
                          ? 'bg-[#5c1919] border-[#f87171] text-[#fee2e2]'
                          : 'bg-black/40 border-white/15 text-[#a8997e]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* Enemy Squads */}
              <div className="pt-2 border-t border-[#b99b63]/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-[#f87171] font-bold">
                    敌方战团 ({stageDraft.enemies.length})
                  </span>
                  <button
                    onClick={() => {
                      const nextSq: CustomStageEnemySpec = {
                        squadName: `敌军第${stageDraft.enemies.length + 1}团`,
                        mapX: stageDraft.width - 2,
                        mapY: Math.min(stageDraft.height - 2, 1 + stageDraft.enemies.length * 2),
                        units: [{ classId: 'raider_bandit', level: 1, row: 1, col: 2 }],
                      };
                      setStageDraft({ ...stageDraft, enemies: [...stageDraft.enemies, nextSq] });
                      setSelectedEnemyIdx(stageDraft.enemies.length);
                    }}
                    className="btn-iron px-2 py-0.5 rounded text-[10px] cursor-pointer"
                  >
                    + 新增敌队
                  </button>
                </div>

                <div className="flex flex-wrap gap-1">
                  {stageDraft.enemies.map((sq, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedEnemyIdx(idx)}
                      className={`px-2 py-1 rounded text-[10px] border flex items-center gap-1 cursor-pointer ${
                        idx === selectedEnemyIdx
                          ? 'bg-[#5c1919] border-[#fbbf24] text-white font-bold'
                          : 'bg-black/40 border-white/15 text-[#cbbda4]'
                      }`}
                    >
                      {sq.isBoss && <Crown className="w-3 h-3 text-[#fbbf24]" />}
                      <span>敌{idx + 1}</span>
                    </button>
                  ))}
                </div>

                {activeEnemy && (
                  <div className="panel-stone rounded p-2.5 space-y-2">
                    <div className="flex items-center gap-1.5">
                      <input
                        value={activeEnemy.squadName}
                        onChange={(e) =>
                          setStageDraft({
                            ...stageDraft,
                            enemies: stageDraft.enemies.map((sq, i) =>
                              i === selectedEnemyIdx ? { ...sq, squadName: e.target.value } : sq
                            ),
                          })
                        }
                        className="flex-1 bg-black/50 border border-[#8e7447]/40 rounded px-2 py-1 text-[11px]"
                      />
                      <label className="flex items-center gap-1 text-[10px] text-[#fbbf24]">
                        <input
                          type="checkbox"
                          checked={Boolean(activeEnemy.isBoss)}
                          onChange={(e) =>
                            setStageDraft({
                              ...stageDraft,
                              enemies: stageDraft.enemies.map((sq, i) =>
                                i === selectedEnemyIdx ? { ...sq, isBoss: e.target.checked } : sq
                              ),
                            })
                          }
                        />
                        Boss
                      </label>
                    </div>

                    <div className="flex gap-1.5">
                      <select
                        value={newUnitClassId}
                        onChange={(e) => setNewUnitClassId(e.target.value)}
                        className="flex-1 bg-[#171310] border border-[#8e7447]/40 rounded px-1.5 py-1 text-[10px]"
                      >
                        {sortedEnemySelectClasses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.enemyOnly ? '[敌专属]' : '[通用]'} {c.name} (T{c.tier})
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={newUnitLevel}
                        onChange={(e) => setNewUnitLevel(Math.max(1, Number(e.target.value) || 1))}
                        className="w-11 bg-black/50 border border-[#8e7447]/40 rounded px-1 py-1 text-center text-[10px]"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-1">
                      {([0, 1, 2] as GridRow[]).map((row) =>
                        ([2, 1, 0] as GridCol[]).map((col) => {
                          const unit = activeEnemy.units.find((u) => u.row === row && u.col === col);
                          const cls = unit ? classRegistry.get(unit.classId) : null;
                          return (
                            <button
                              key={`${row}_${col}`}
                              onClick={() => {
                                const exIdx = activeEnemy.units.findIndex(
                                  (u) => u.row === row && u.col === col
                                );
                                const nextUnits =
                                  exIdx >= 0
                                    ? activeEnemy.units.filter((_, i) => i !== exIdx)
                                    : [
                                        ...activeEnemy.units,
                                        { classId: newUnitClassId, level: newUnitLevel, row, col },
                                      ];
                                if (nextUnits.length === 0) return;
                                setStageDraft({
                                  ...stageDraft,
                                  enemies: stageDraft.enemies.map((sq, i) =>
                                    i === selectedEnemyIdx ? { ...sq, units: nextUnits } : sq
                                  ),
                                });
                              }}
                              className={`h-12 rounded border p-1 flex flex-col items-center justify-center text-center cursor-pointer ${
                                unit
                                  ? 'bg-[#3d1717] border-[#f87171]/60 text-[#fee2e2]'
                                  : 'bg-black/40 border-white/10 text-[#6e6352]'
                              }`}
                            >
                              {unit && cls ? (
                                <>
                                  <span className="text-[9px] font-bold truncate w-full">
                                    {cls.name}
                                  </span>
                                  <span className="text-[9px] text-[#fbbf24]">Lv.{unit.level}</span>
                                </>
                              ) : (
                                <span className="text-[9px]">+</span>
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: PERMANENT HERO ATTRIBUTES ==================== */}
        {tab === 'heroes' && (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-[260px_1fr] overflow-hidden">
            <div className="border-r border-[#b99b63]/25 p-4 overflow-y-auto bg-black/20 space-y-2">
              <div className="text-[11px] uppercase tracking-wider text-[#d4af37] font-display mb-1">
                初始远征主角团（永久覆盖）
              </div>
              {DEFAULT_STARTER_HEROES.map((def) => {
                const ov = permanentMods.starterHeroOverrides[def.id];
                const displayName = ov?.name ?? def.name;
                const displayCls = classRegistry.get(ov?.classId ?? def.classId);
                return (
                  <button
                    key={def.id}
                    onClick={() => {
                      setSelectedHeroId(def.id);
                      setHeroDraft(buildHeroDraft(def.id));
                    }}
                    className={`w-full text-left p-3 rounded border text-xs cursor-pointer transition ${
                      selectedHeroId === def.id
                        ? 'bg-[#3b2f21] border-[#d4af37]'
                        : 'panel-stone hover:border-[#b99b63]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-[#f5ead4]">{displayName}</span>
                      {ov && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#144528] text-[#86efac]">
                          已自定义
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#d4af37] mt-0.5">
                      {displayCls?.name ?? def.classId} · Lv.{ov?.level ?? 1}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              <div className="flex items-center justify-between flex-wrap gap-3 border-b border-[#b99b63]/25 pb-3">
                <div>
                  <h3 className="text-lg font-bold text-[#f6ebd4]">
                    永久修改初始角色：{heroDraft.name}
                  </h3>
                  <p className="text-[#a8997e]">
                    修改后的姓名、性别、传记、初始职业、等级与永久附加属性将在今后每次新开局自动生效
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {permanentMods.starterHeroOverrides[heroDraft.unitId] && (
                    <button
                      onClick={() => {
                        deletePermanentStarterHero(heroDraft.unitId);
                        const def = DEFAULT_STARTER_HEROES.find((h) => h.id === heroDraft.unitId)!;
                        setHeroDraft({
                          unitId: def.id,
                          name: def.name,
                          gender: def.gender,
                          bio: def.bio,
                          classId: def.classId,
                          level: 1,
                          bonusStats: {},
                        });
                      }}
                      className="btn-iron px-3 py-1.5 rounded text-xs cursor-pointer"
                    >
                      恢复默认
                    </button>
                  )}
                  <button
                    onClick={() => savePermanentStarterHero(heroDraft, applyHeroToCurrent)}
                    className="btn-gold px-4 py-2 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    永久保存角色设定
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <label className="text-[11px] text-[#a8997e]">角色姓名</label>
                  <input
                    value={heroDraft.name}
                    onChange={(e) => setHeroDraft({ ...heroDraft, name: e.target.value })}
                    className="w-full mt-1 bg-black/50 border border-[#8e7447]/45 rounded px-2.5 py-1.5 text-sm text-[#f6ebd4]"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#a8997e]">性别</label>
                  <select
                    value={heroDraft.gender}
                    onChange={(e) =>
                      setHeroDraft({ ...heroDraft, gender: e.target.value as UnitGender })
                    }
                    className="w-full mt-1 bg-[#171310] border border-[#8e7447]/45 rounded px-2.5 py-1.5 text-sm"
                  >
                    <option value="female">女</option>
                    <option value="male">男</option>
                    <option value="unknown">未知</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-[#a8997e]">初始职业（可任选 1–3 阶）</label>
                  <select
                    value={heroDraft.classId}
                    onChange={(e) => setHeroDraft({ ...heroDraft, classId: e.target.value })}
                    className="w-full mt-1 bg-[#171310] border border-[#8e7447]/45 rounded px-2.5 py-1.5 text-sm"
                  >
                    {allClasses
                      .filter((c) => !c.enemyOnly)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          [{c.tier}阶] {c.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-[#a8997e]">初始等级</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={heroDraft.level}
                    onChange={(e) =>
                      setHeroDraft({ ...heroDraft, level: Math.max(1, Number(e.target.value) || 1) })
                    }
                    className="w-full mt-1 bg-black/50 border border-[#8e7447]/45 rounded px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] text-[#a8997e]">人物传记 / 背景资料</label>
                <textarea
                  rows={2}
                  value={heroDraft.bio}
                  onChange={(e) => setHeroDraft({ ...heroDraft, bio: e.target.value })}
                  className="w-full mt-1 bg-black/50 border border-[#8e7447]/45 rounded px-3 py-2 text-xs text-[#f6ebd4]"
                />
              </div>

              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#d4af37] font-display mb-2">
                  永久额外属性加成（叠加在职业基础属性之上，可填正负数）
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                  {STAT_KEYS.map(({ key, label }) => (
                    <div key={key} className="panel-stone rounded p-2.5">
                      <label className="text-[10px] text-[#a8997e] block">{label}</label>
                      <input
                        type="number"
                        value={heroDraft.bonusStats?.[key] ?? 0}
                        onChange={(e) =>
                          setHeroDraft({
                            ...heroDraft,
                            bonusStats: {
                              ...(heroDraft.bonusStats ?? {}),
                              [key]: Number(e.target.value) || 0,
                            },
                          })
                        }
                        className="w-full mt-1 bg-black/60 border border-[#8e7447]/40 rounded px-2 py-1 text-center font-display font-bold text-[#fde68a]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#dfd4be] cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyHeroToCurrent}
                  onChange={(e) => setApplyHeroToCurrent(e.target.checked)}
                />
                <span>保存时同时同步更新当前进行中战局里的该角色</span>
              </label>
            </div>
          </div>
        )}

        {/* ==================== TAB 3: PERMANENT CLASS WORKSHOP ==================== */}
        {tab === 'classes' && (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-[260px_1fr] overflow-hidden">
            <div className="border-r border-[#b99b63]/25 p-3 overflow-y-auto bg-black/20 space-y-1.5">
              <button
                onClick={() => setClassDraft(createBlankClass())}
                className="btn-gold w-full py-2 rounded text-xs font-bold flex items-center justify-center gap-1 cursor-pointer mb-2"
              >
                <Plus className="w-3.5 h-3.5" />
                新建永久职业
              </button>
              {allClasses.map((c) => (
                <div
                  key={c.id}
                  onClick={() => setClassDraft(JSON.parse(JSON.stringify(c)))}
                  className={`p-2 rounded border text-xs cursor-pointer flex items-center justify-between ${
                    classDraft.id === c.id
                      ? 'bg-[#3b2f21] border-[#d4af37]'
                      : 'panel-stone hover:border-[#b99b63]/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-bold text-[#f5ead4] truncate">
                      [T{c.tier}] {c.name}
                    </div>
                    <div className="text-[10px] text-[#a8997e] truncate">
                      {c.enemyOnly ? '敌专属' : '通用'} · {c.id}
                    </div>
                  </div>
                  {customClassIds.has(c.id) && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#144528] text-[#86efac] shrink-0">
                      已改
                    </span>
                  )}
                </div>
              ))}
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="flex items-center justify-between border-b border-[#b99b63]/25 pb-3">
                <div>
                  <h3 className="text-lg font-bold text-[#f6ebd4]">
                    编辑职业：{classDraft.name}{' '}
                    <span className="text-xs font-mono text-[#a8997e]">({classDraft.id})</span>
                  </h3>
                  <p className="text-[#a8997e]">
                    保存后立即写入永久注册表，对当前与今后所有远征、敌我双方均永久生效
                  </p>
                </div>
                <div className="flex gap-2">
                  {customClassIds.has(classDraft.id) && (
                    <button
                      onClick={() => deletePermanentClass(classDraft.id)}
                      className="btn-iron px-3 py-1.5 rounded text-xs cursor-pointer"
                    >
                      恢复默认/删除
                    </button>
                  )}
                  <button
                    onClick={() => savePermanentClass(classDraft)}
                    className="btn-gold px-4 py-1.5 rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    永久保存职业
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="text-[10px] text-[#a8997e]">职业 ID（唯一）</label>
                  <input
                    value={classDraft.id}
                    onChange={(e) => setClassDraft({ ...classDraft, id: e.target.value })}
                    className="w-full mt-0.5 bg-black/50 border border-[#8e7447]/40 rounded px-2 py-1 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-[#a8997e]">职业中文名</label>
                  <input
                    value={classDraft.name}
                    onChange={(e) => setClassDraft({ ...classDraft, name: e.target.value })}
                    className="w-full mt-0.5 bg-black/50 border border-[#8e7447]/40 rounded px-2 py-1"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-[#a8997e]">阶位（1 / 2 / 3 阶）</label>
                  <select
                    value={classDraft.tier}
                    onChange={(e) =>
                      setClassDraft({
                        ...classDraft,
                        tier: Number(e.target.value) as 1 | 2 | 3,
                        heraldry: {
                          ...classDraft.heraldry,
                          romanTier:
                            Number(e.target.value) === 3
                              ? 'III'
                              : Number(e.target.value) === 2
                              ? 'II'
                              : 'I',
                        },
                      })
                    }
                    className="w-full mt-0.5 bg-[#171310] border border-[#8e7447]/40 rounded px-2 py-1"
                  >
                    <option value={1}>1 阶（最高 Lv.20）</option>
                    <option value={2}>2 阶（最高 Lv.20）</option>
                    <option value={3}>3 阶（最高 Lv.20）</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-[#a8997e]">定位 Role</label>
                  <select
                    value={classDraft.role}
                    onChange={(e) =>
                      setClassDraft({ ...classDraft, role: e.target.value as UnitRole })
                    }
                    className="w-full mt-0.5 bg-[#171310] border border-[#8e7447]/40 rounded px-2 py-1"
                  >
                    <option value="vanguard">重装前排 Vanguard</option>
                    <option value="striker">近战输出 Striker</option>
                    <option value="ranged">远程弓弩 Ranged</option>
                    <option value="arcane">秘术法师 Arcane</option>
                    <option value="support">圣职辅助 Support</option>
                    <option value="cavalry">冲锋骑兵 Cavalry</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <div>
                  <label className="text-[10px] text-[#a8997e]">统御消耗</label>
                  <input
                    type="number"
                    value={classDraft.leadershipCost}
                    onChange={(e) =>
                      setClassDraft({ ...classDraft, leadershipCost: Number(e.target.value) || 10 })
                    }
                    className="w-full mt-0.5 bg-black/50 border border-[#8e7447]/40 rounded px-2 py-1"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-[#a8997e]">基础移动力</label>
                  <input
                    type="number"
                    value={classDraft.moveRange}
                    onChange={(e) =>
                      setClassDraft({ ...classDraft, moveRange: Number(e.target.value) || 4 })
                    }
                    className="w-full mt-0.5 bg-black/50 border border-[#8e7447]/40 rounded px-2 py-1"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-[#a8997e]">最大射程</label>
                  <input
                    type="number"
                    min={1}
                    max={4}
                    value={classDraft.attackRange.max}
                    onChange={(e) =>
                      setClassDraft({
                        ...classDraft,
                        attackRange: { min: 1, max: Math.max(1, Number(e.target.value) || 1) },
                      })
                    }
                    className="w-full mt-0.5 bg-black/50 border border-[#8e7447]/40 rounded px-2 py-1"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-[#a8997e]">转职金币</label>
                  <input
                    type="number"
                    value={classDraft.promoteCost ?? 75}
                    onChange={(e) =>
                      setClassDraft({ ...classDraft, promoteCost: Number(e.target.value) || 0 })
                    }
                    className="w-full mt-0.5 bg-black/50 border border-[#8e7447]/40 rounded px-2 py-1"
                  />
                </div>
                <label className="flex items-center gap-1.5 pt-4 text-[#fca5a5] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(classDraft.enemyOnly)}
                    onChange={(e) =>
                      setClassDraft({
                        ...classDraft,
                        enemyOnly: e.target.checked,
                        promotionTargets: e.target.checked ? [] : classDraft.promotionTargets,
                      })
                    }
                  />
                  <span>敌方专属不可转职</span>
                </label>
              </div>

              <div>
                <label className="text-[10px] text-[#a8997e]">职业简介</label>
                <input
                  value={classDraft.description}
                  onChange={(e) => setClassDraft({ ...classDraft, description: e.target.value })}
                  className="w-full mt-0.5 bg-black/50 border border-[#8e7447]/40 rounded px-2.5 py-1.5"
                />
              </div>

              {/* Base Stats */}
              <div>
                <div className="text-[11px] text-[#d4af37] font-bold mb-1.5">基础战斗属性</div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {STAT_KEYS.map(({ key, label }) => (
                    <div key={key} className="panel-stone rounded p-2">
                      <label className="text-[9px] text-[#a8997e] block">{label}</label>
                      <input
                        type="number"
                        value={classDraft.baseStats[key]}
                        onChange={(e) =>
                          setClassDraft({
                            ...classDraft,
                            baseStats: {
                              ...classDraft.baseStats,
                              [key]: Number(e.target.value) || 0,
                            },
                          })
                        }
                        className="w-full mt-0.5 bg-black/60 border border-[#8e7447]/40 rounded px-1.5 py-0.5 text-center font-bold text-[#fde68a]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Default Skills Checklist */}
              <div>
                <div className="text-[11px] text-[#d4af37] font-bold mb-1.5">
                  职业装配技能（勾选生效，已选 {classDraft.defaultSkills.length} 个）
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 max-h-36 overflow-y-auto panel-stone rounded p-2.5">
                  {allSkills.map((sk) => {
                    const checked = classDraft.defaultSkills.includes(sk.id);
                    return (
                      <label
                        key={sk.id}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded text-[11px] cursor-pointer ${
                          checked ? 'bg-[#3b2f21] text-[#fde68a]' : 'text-[#b8aa91] hover:bg-white/5'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const next = checked
                              ? classDraft.defaultSkills.filter((id) => id !== sk.id)
                              : [...classDraft.defaultSkills, sk.id];
                            setClassDraft({ ...classDraft, defaultSkills: next });
                          }}
                        />
                        <span className="truncate">{sk.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Promotion Targets */}
              {!classDraft.enemyOnly && (
                <div>
                  <div className="text-[11px] text-[#d4af37] font-bold mb-1.5">
                    可转职目标职业（Promotion Targets）
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 max-h-28 overflow-y-auto panel-stone rounded p-2.5">
                    {allClasses
                      .filter((c) => !c.enemyOnly && c.id !== classDraft.id && c.tier > classDraft.tier)
                      .map((c) => {
                        const checked = classDraft.promotionTargets.includes(c.id);
                        return (
                          <label
                            key={c.id}
                            className={`flex items-center gap-1.5 px-2 py-1 rounded text-[11px] cursor-pointer ${
                              checked ? 'bg-[#3b2f21] text-[#fde68a]' : 'text-[#b8aa91]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const next = checked
                                  ? classDraft.promotionTargets.filter((id) => id !== c.id)
                                  : [...classDraft.promotionTargets, c.id];
                                setClassDraft({ ...classDraft, promotionTargets: next });
                              }}
                            />
                            <span className="truncate">
                              [T{c.tier}] {c.name}
                            </span>
                          </label>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 4: PERMANENT SKILL WORKSHOP ==================== */}
        {tab === 'skills' && (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-[260px_1fr] overflow-hidden">
            <div className="border-r border-[#b99b63]/25 p-3 overflow-y-auto bg-black/20 space-y-1.5">
              <button
                onClick={() => setSkillDraft(createBlankSkill())}
                className="btn-gold w-full py-2 rounded text-xs font-bold flex items-center justify-center gap-1 cursor-pointer mb-2"
              >
                <Plus className="w-3.5 h-3.5" />
                新建永久技能
              </button>
              {allSkills.map((sk) => (
                <div
                  key={sk.id}
                  onClick={() => setSkillDraft(JSON.parse(JSON.stringify(sk)))}
                  className={`p-2 rounded border text-xs cursor-pointer flex items-center justify-between ${
                    skillDraft.id === sk.id
                      ? 'bg-[#3b2f21] border-[#d4af37]'
                      : 'panel-stone hover:border-[#b99b63]/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-bold text-[#f5ead4] truncate">{sk.name}</div>
                    <div className="text-[10px] text-[#a8997e] truncate">
                      {sk.kind === 'active' ? '主动AP' : '被动PP'} · {sk.id}
                    </div>
                  </div>
                  {customSkillIds.has(sk.id) && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#144528] text-[#86efac]">
                      已改
                    </span>
                  )}
                </div>
              ))}
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="flex items-center justify-between border-b border-[#b99b63]/25 pb-3">
                <div>
                  <h3 className="text-lg font-bold text-[#f6ebd4]">
                    编辑技能：{skillDraft.name}
                  </h3>
                  <p className="text-[#a8997e]">
                    完全基于原子效果（Effect Primitives）配置，保存后永久生效
                  </p>
                </div>
                <div className="flex gap-2">
                  {customSkillIds.has(skillDraft.id) && (
                    <button
                      onClick={() => deletePermanentSkill(skillDraft.id)}
                      className="btn-iron px-3 py-1.5 rounded text-xs cursor-pointer"
                    >
                      恢复默认/删除
                    </button>
                  )}
                  <button
                    onClick={() => savePermanentSkill(skillDraft)}
                    className="btn-gold px-4 py-1.5 rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    永久保存技能
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="text-[10px] text-[#a8997e]">技能 ID</label>
                  <input
                    value={skillDraft.id}
                    onChange={(e) => setSkillDraft({ ...skillDraft, id: e.target.value })}
                    className="w-full mt-0.5 bg-black/50 border border-[#8e7447]/40 rounded px-2 py-1 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-[#a8997e]">技能名称</label>
                  <input
                    value={skillDraft.name}
                    onChange={(e) => setSkillDraft({ ...skillDraft, name: e.target.value })}
                    className="w-full mt-0.5 bg-black/50 border border-[#8e7447]/40 rounded px-2 py-1"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-[#a8997e]">类型与消耗</label>
                  <div className="flex gap-1 mt-0.5">
                    <select
                      value={skillDraft.kind}
                      onChange={(e) => {
                        const k = e.target.value as 'active' | 'passive';
                        setSkillDraft({
                          ...skillDraft,
                          kind: k,
                          costType: k === 'active' ? 'AP' : 'PP',
                          trigger: k === 'active' ? 'on_turn' : 'on_after_ally_attack',
                        });
                      }}
                      className="flex-1 bg-[#171310] border border-[#8e7447]/40 rounded px-1.5 py-1"
                    >
                      <option value="active">主动 AP</option>
                      <option value="passive">被动 PP</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={3}
                      value={skillDraft.cost}
                      onChange={(e) =>
                        setSkillDraft({ ...skillDraft, cost: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="w-12 bg-black/50 border border-[#8e7447]/40 rounded px-1 text-center"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[10px] text-[#a8997e]">触发时机 Trigger</label>
                  <select
                    value={skillDraft.trigger}
                    onChange={(e) =>
                      setSkillDraft({ ...skillDraft, trigger: e.target.value as SkillTrigger })
                    }
                    className="w-full mt-0.5 bg-[#171310] border border-[#8e7447]/40 rounded px-2 py-1"
                  >
                    <option value="on_turn">主动回合出手</option>
                    <option value="on_battle_start">开战自动触发</option>
                    <option value="on_ally_attacked">友军受击时援护</option>
                    <option value="on_after_ally_attack">友军攻击后追击</option>
                    <option value="on_self_hit">自身受击后反击</option>
                    <option value="on_ally_damaged">友军受伤后急救</option>
                    <option value="on_round_end">回合结束触发</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] text-[#a8997e]">目标阵营</label>
                  <select
                    value={skillDraft.targetRule.faction}
                    onChange={(e) =>
                      setSkillDraft({
                        ...skillDraft,
                        targetRule: {
                          ...skillDraft.targetRule,
                          faction: e.target.value as 'enemy' | 'ally' | 'self',
                        },
                      })
                    }
                    className="w-full mt-0.5 bg-[#171310] border border-[#8e7447]/40 rounded px-2 py-1"
                  >
                    <option value="enemy">敌方</option>
                    <option value="ally">友方</option>
                    <option value="self">自身</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-[#a8997e]">选敌/选友范围 Pattern</label>
                  <select
                    value={skillDraft.targetRule.pattern}
                    onChange={(e) =>
                      setSkillDraft({
                        ...skillDraft,
                        targetRule: {
                          ...skillDraft.targetRule,
                          pattern: e.target.value as TargetPattern,
                        },
                      })
                    }
                    className="w-full mt-0.5 bg-[#171310] border border-[#8e7447]/40 rounded px-2 py-1"
                  >
                    <option value="front_first_single">前排单体</option>
                    <option value="back_row_first">优先后排单体</option>
                    <option value="any_single_lowest_hp">最低血量单体</option>
                    <option value="any_single_highest_atk">最高输出单体</option>
                    <option value="front_row">整列前排</option>
                    <option value="back_row">整列后排</option>
                    <option value="pierce_row">贯穿整行（前→后）</option>
                    <option value="cross">十字范围</option>
                    <option value="all">全体单位</option>
                    <option value="trigger_subject">触发对象</option>
                    <option value="self">自身</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-[#a8997e]">战斗演出特效 VFX</label>
                  <select
                    value={skillDraft.vfx.style}
                    onChange={(e) =>
                      setSkillDraft({
                        ...skillDraft,
                        vfx: { ...skillDraft.vfx, style: e.target.value as VfxStyle },
                      })
                    }
                    className="w-full mt-0.5 bg-[#171310] border border-[#8e7447]/40 rounded px-2 py-1"
                  >
                    <option value="melee_slash">刀光斩击</option>
                    <option value="heavy_cleave">重击劈砍</option>
                    <option value="pierce_thrust">骑枪突刺</option>
                    <option value="arrow_shot">单发箭矢</option>
                    <option value="arrow_volley">箭雨齐射</option>
                    <option value="fire_orb">烈焰法球</option>
                    <option value="dark_hex">暗影咒印</option>
                    <option value="holy_light">圣光裁决/治疗</option>
                    <option value="shield_guard">护盾援护</option>
                    <option value="warcry_aura">战吼光环</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] text-[#a8997e]">技能文字说明</label>
                <input
                  value={skillDraft.description}
                  onChange={(e) => setSkillDraft({ ...skillDraft, description: e.target.value })}
                  className="w-full mt-0.5 bg-black/50 border border-[#8e7447]/40 rounded px-2.5 py-1.5"
                />
              </div>

              {/* Effect Primitives Builder */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#d4af37]">
                    原子效果组合（Effect Primitives · {skillDraft.effects.length}）
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() =>
                        setSkillDraft({
                          ...skillDraft,
                          effects: [
                            ...skillDraft.effects,
                            { type: 'damage', scalingStat: 'atk', power: 1.0, damageType: 'physical' },
                          ],
                        })
                      }
                      className="btn-iron px-2 py-1 rounded text-[10px] cursor-pointer"
                    >
                      + 伤害
                    </button>
                    <button
                      onClick={() =>
                        setSkillDraft({
                          ...skillDraft,
                          effects: [
                            ...skillDraft.effects,
                            { type: 'heal', scalingStat: 'mag', power: 0.9 },
                          ],
                        })
                      }
                      className="btn-iron px-2 py-1 rounded text-[10px] cursor-pointer"
                    >
                      + 治疗
                    </button>
                    <button
                      onClick={() =>
                        setSkillDraft({
                          ...skillDraft,
                          effects: [
                            ...skillDraft.effects,
                            { type: 'apply_status', statusId: 'bleed', duration: 2, chance: 100 },
                          ],
                        })
                      }
                      className="btn-iron px-2 py-1 rounded text-[10px] cursor-pointer"
                    >
                      + 状态
                    </button>
                    <button
                      onClick={() =>
                        setSkillDraft({
                          ...skillDraft,
                          effects: [
                            ...skillDraft.effects,
                            { type: 'shield', scalingStat: 'def', power: 0.8 },
                          ],
                        })
                      }
                      className="btn-iron px-2 py-1 rounded text-[10px] cursor-pointer"
                    >
                      + 护盾
                    </button>
                  </div>
                </div>

                {skillDraft.effects.map((ef, idx) => (
                  <div
                    key={idx}
                    className="panel-stone rounded p-2.5 flex flex-wrap items-center gap-2"
                  >
                    <span className="px-2 py-0.5 rounded bg-[#3a2d1d] text-[#fde68a] font-bold text-[10px] uppercase">
                      {ef.type}
                    </span>

                    {ef.type === 'damage' && (
                      <>
                        <select
                          value={ef.scalingStat}
                          onChange={(e) => {
                            const next = [...skillDraft.effects];
                            next[idx] = {
                              ...ef,
                              scalingStat: e.target.value as 'atk' | 'mag' | 'def',
                            };
                            setSkillDraft({ ...skillDraft, effects: next });
                          }}
                          className="bg-[#171310] border border-[#8e7447]/40 rounded px-1.5 py-0.5"
                        >
                          <option value="atk">ATK</option>
                          <option value="mag">MAG</option>
                          <option value="def">DEF</option>
                        </select>
                        <select
                          value={ef.damageType}
                          onChange={(e) => {
                            const next = [...skillDraft.effects];
                            next[idx] = {
                              ...ef,
                              damageType: e.target.value as 'physical' | 'magical' | 'true',
                            };
                            setSkillDraft({ ...skillDraft, effects: next });
                          }}
                          className="bg-[#171310] border border-[#8e7447]/40 rounded px-1.5 py-0.5"
                        >
                          <option value="physical">物理</option>
                          <option value="magical">魔法</option>
                          <option value="true">真实</option>
                        </select>
                        <label className="flex items-center gap-1">
                          倍率
                          <input
                            type="number"
                            step={0.1}
                            value={ef.power}
                            onChange={(e) => {
                              const next = [...skillDraft.effects];
                              next[idx] = { ...ef, power: Number(e.target.value) || 0.5 };
                              setSkillDraft({ ...skillDraft, effects: next });
                            }}
                            className="w-16 bg-black/50 border border-[#8e7447]/40 rounded px-1 text-center"
                          />
                        </label>
                        <label className="flex items-center gap-1">
                          段数
                          <input
                            type="number"
                            min={1}
                            max={5}
                            value={ef.hits ?? 1}
                            onChange={(e) => {
                              const next = [...skillDraft.effects];
                              next[idx] = { ...ef, hits: Math.max(1, Number(e.target.value) || 1) };
                              setSkillDraft({ ...skillDraft, effects: next });
                            }}
                            className="w-12 bg-black/50 border border-[#8e7447]/40 rounded px-1 text-center"
                          />
                        </label>
                        <label className="flex items-center gap-1">
                          穿甲(0-1)
                          <input
                            type="number"
                            step={0.05}
                            min={0}
                            max={1}
                            value={ef.ignoreDefPct ?? 0}
                            onChange={(e) => {
                              const next = [...skillDraft.effects];
                              next[idx] = { ...ef, ignoreDefPct: Number(e.target.value) || 0 };
                              setSkillDraft({ ...skillDraft, effects: next });
                            }}
                            className="w-14 bg-black/50 border border-[#8e7447]/40 rounded px-1 text-center"
                          />
                        </label>
                      </>
                    )}

                    {(ef.type === 'heal' || ef.type === 'shield') && (
                      <label className="flex items-center gap-1">
                        倍率
                        <input
                          type="number"
                          step={0.1}
                          value={ef.power}
                          onChange={(e) => {
                            const next = [...skillDraft.effects];
                            next[idx] = { ...ef, power: Number(e.target.value) || 0.5 } as EffectPrimitive;
                            setSkillDraft({ ...skillDraft, effects: next });
                          }}
                          className="w-16 bg-black/50 border border-[#8e7447]/40 rounded px-1 text-center"
                        />
                      </label>
                    )}

                    {ef.type === 'apply_status' && (
                      <>
                        <select
                          value={ef.statusId}
                          onChange={(e) => {
                            const next = [...skillDraft.effects];
                            next[idx] = { ...ef, statusId: e.target.value as StatusId };
                            setSkillDraft({ ...skillDraft, effects: next });
                          }}
                          className="bg-[#171310] border border-[#8e7447]/40 rounded px-1.5 py-0.5"
                        >
                          {(['burn', 'bleed', 'poison', 'stun', 'guard_up', 'might', 'haste', 'weakened', 'sundered', 'cursed', 'regen'] as StatusId[]).map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        <label className="flex items-center gap-1">
                          回合
                          <input
                            type="number"
                            min={1}
                            max={5}
                            value={ef.duration}
                            onChange={(e) => {
                              const next = [...skillDraft.effects];
                              next[idx] = { ...ef, duration: Math.max(1, Number(e.target.value) || 1) };
                              setSkillDraft({ ...skillDraft, effects: next });
                            }}
                            className="w-12 bg-black/50 border border-[#8e7447]/40 rounded px-1 text-center"
                          />
                        </label>
                        <label className="flex items-center gap-1">
                          概率%
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={ef.chance ?? 100}
                            onChange={(e) => {
                              const next = [...skillDraft.effects];
                              next[idx] = { ...ef, chance: Math.max(1, Number(e.target.value) || 100) };
                              setSkillDraft({ ...skillDraft, effects: next });
                            }}
                            className="w-14 bg-black/50 border border-[#8e7447]/40 rounded px-1 text-center"
                          />
                        </label>
                      </>
                    )}

                    {ef.type === 'guard_intercept' && (
                      <label className="flex items-center gap-1">
                        减伤比例(0-1)
                        <input
                          type="number"
                          step={0.05}
                          value={ef.damageReductionPct}
                          onChange={(e) => {
                            const next = [...skillDraft.effects];
                            next[idx] = { ...ef, damageReductionPct: Number(e.target.value) || 0.4 };
                            setSkillDraft({ ...skillDraft, effects: next });
                          }}
                          className="w-16 bg-black/50 border border-[#8e7447]/40 rounded px-1 text-center"
                        />
                      </label>
                    )}

                    <button
                      onClick={() =>
                        setSkillDraft({
                          ...skillDraft,
                          effects: skillDraft.effects.filter((_, i) => i !== idx),
                        })
                      }
                      className="ml-auto text-[#f87171] hover:text-[#fca5a5] p-1 cursor-pointer"
                      title="移除该原子效果"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 5: PERMANENT MOD PACK JSON ==================== */}
        {tab === 'modpack' && (
          <div className="flex-1 p-6 overflow-y-auto space-y-4 text-xs">
            <div className="panel-stone rounded p-4 flex items-center justify-between flex-wrap gap-3">
              <div>
                <div className="font-bold text-sm text-[#fde68a] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  <span>永久自定义数据总览（独立于单局存档，新开局永不丢失）</span>
                </div>
                <p className="text-[#a8997e] mt-1">
                  当前已永久保存：{permanentMods.customStages.length} 个自定义关卡 ·{' '}
                  {Object.keys(permanentMods.starterHeroOverrides).length} 个自定义主角属性 ·{' '}
                  {permanentMods.customClasses.length} 个自定义职业 ·{' '}
                  {permanentMods.customSkills.length} 个自定义技能
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    const out = exportPermanentModsJson();
                    setModJson(out);
                    void navigator.clipboard?.writeText(out);
                    setModFeedback('已导出全部永久自定义 Mod JSON 并复制到剪贴板！');
                  }}
                  className="btn-iron px-3.5 py-2 rounded font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#d4af37]" />
                  导出并复制
                </button>
                <button
                  onClick={() => {
                    const ok = importPermanentModsJson(modJson);
                    setModFeedback(ok ? 'Mod 包导入成功，已永久生效！' : 'JSON 格式错误，导入失败。');
                  }}
                  className="btn-gold px-3.5 py-2 rounded font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  导入并永久生效
                </button>
                <button
                  onClick={() => {
                    resetAllPermanentMods();
                    setModJson(exportPermanentModsJson());
                    setModFeedback('已重置为游戏默认数据。');
                  }}
                  className="btn-crimson px-3.5 py-2 rounded font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  全部恢复默认
                </button>
              </div>
            </div>

            <textarea
              value={modJson}
              onChange={(e) => setModJson(e.target.value)}
              className="w-full h-[380px] bg-black/65 border border-[#8e7447]/45 rounded p-3 font-mono text-xs text-[#e5dcc8] focus:outline-none focus:border-[#d4af37]"
            />

            {modFeedback && (
              <div className="text-sm text-[#fbbf24] flex items-center gap-1.5">
                <Check className="w-4 h-4" />
                <span>{modFeedback}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
