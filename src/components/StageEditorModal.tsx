import React, { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Crown,
  Map as MapIcon,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  CampaignNodeType,
  CustomStageDef,
  CustomStageEnemySpec,
  GridCol,
  GridRow,
} from '../engine/types';
import { classRegistry, customStageRegistry } from '../engine/registries';
import { useGameStore } from '../store/gameStore';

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
  { key: 'ENEMY_POS', label: '定位当前敌队', color: '#b91c1c', short: '敌' },
];

const LAYER_LABELS = [
  { layer: 0, label: '第1层(起点)' },
  { layer: 1, label: '第2层' },
  { layer: 2, label: '第3层' },
  { layer: 3, label: '第4层' },
  { layer: 4, label: '第5层' },
  { layer: 5, label: '第6层' },
  { layer: 6, label: '第7层(Boss)' },
];

function createBlankStage(): CustomStageDef {
  const width = 10;
  const height = 8;
  const layout = Array.from({ length: height }, (_, y) =>
    y === 3 ? '.RRRRRRRR.' : '.'.repeat(width)
  );
  return {
    id: `custom_stage_${Date.now().toString(36)}`,
    title: '自定义边境关卡',
    subtitle: '由指挥官亲手设计的战棋关卡',
    act: 1,
    layers: [1],
    nodeTypes: ['skirmish'],
    width,
    height,
    objective: 'rout',
    layout,
    playerSpawns: [
      { x: 1, y: 2 },
      { x: 1, y: 4 },
      { x: 2, y: 3 },
    ],
    enemies: [
      {
        squadName: '边境前哨小队',
        mapX: 7,
        mapY: 3,
        units: [
          { classId: 'raider_bandit', name: '前哨劫掠兵', level: 1, row: 1, col: 2 },
          { classId: 'poacher_crossbow', name: '暗林弩手', level: 1, row: 1, col: 0 },
        ],
      },
    ],
    rewardGold: 95,
  };
}

function resizeLayout(layout: string[], newW: number, newH: number): string[] {
  const result: string[] = [];
  for (let y = 0; y < newH; y++) {
    const oldRow = layout[y] ?? '';
    let row = oldRow.slice(0, newW);
    if (row.length < newW) {
      row += '.'.repeat(newW - row.length);
    }
    result.push(row);
  }
  return result;
}

export const StageEditorModal: React.FC = () => {
  const userCustomStages = useGameStore((s) => s.userCustomStages);
  const saveUserCustomStage = useGameStore((s) => s.saveUserCustomStage);
  const deleteUserCustomStage = useGameStore((s) => s.deleteUserCustomStage);
  const setShowStageEditor = useGameStore((s) => s.setShowStageEditor);

  const allRegisteredStages = customStageRegistry.getAll();
  const userStageIds = useMemo(
    () => new Set(userCustomStages.map((s) => s.id)),
    [userCustomStages]
  );

  const [draft, setDraft] = useState<CustomStageDef>(() =>
    allRegisteredStages[0]
      ? JSON.parse(JSON.stringify(allRegisteredStages[0]))
      : createBlankStage()
  );
  const [brush, setBrush] = useState<BrushType>('F');
  const [selectedEnemyIdx, setSelectedEnemyIdx] = useState(0);
  const [newUnitClassId, setNewUnitClassId] = useState('raider_bandit');
  const [newUnitLevel, setNewUnitLevel] = useState(1);
  const [showJsonPanel, setShowJsonPanel] = useState(false);
  const [jsonText, setJsonText] = useState('');
  const [jsonStatus, setJsonStatus] = useState<string | null>(null);

  const allClasses = useMemo(() => {
    const list = classRegistry.getAll();
    // Put enemy-exclusive classes first for convenience
    return [...list].sort((a, b) => Number(Boolean(b.enemyOnly)) - Number(Boolean(a.enemyOnly)) || a.tier - b.tier);
  }, []);

  const activeEnemy: CustomStageEnemySpec | undefined = draft.enemies[selectedEnemyIdx];

  const handleTilePaint = (x: number, y: number) => {
    if (brush === 'SPAWN') {
      const existsIdx = draft.playerSpawns.findIndex((p) => p.x === x && p.y === y);
      const nextSpawns =
        existsIdx >= 0
          ? draft.playerSpawns.filter((_, idx) => idx !== existsIdx)
          : [...draft.playerSpawns.slice(0, 3), { x, y }];
      setDraft({ ...draft, playerSpawns: nextSpawns });
      return;
    }

    if (brush === 'ENEMY_POS') {
      if (!activeEnemy) return;
      const nextEnemies = draft.enemies.map((e, idx) =>
        idx === selectedEnemyIdx ? { ...e, mapX: x, mapY: y } : e
      );
      setDraft({ ...draft, enemies: nextEnemies });
      return;
    }

    const nextLayout = draft.layout.map((row, ry) => {
      if (ry !== y) return row;
      return row.slice(0, x) + brush + row.slice(x + 1);
    });
    setDraft({ ...draft, layout: nextLayout });
  };

  const toggleLayer = (layer: number) => {
    const curr = draft.layers ?? [];
    const next = curr.includes(layer)
      ? curr.filter((l) => l !== layer)
      : [...curr, layer].sort((a, b) => a - b);
    setDraft({ ...draft, layers: next.length > 0 ? next : undefined });
  };

  const toggleNodeType = (nt: CampaignNodeType) => {
    const curr = draft.nodeTypes ?? [];
    const next = curr.includes(nt) ? curr.filter((t) => t !== nt) : [...curr, nt];
    setDraft({ ...draft, nodeTypes: next.length > 0 ? next : undefined });
  };

  const handleAddEnemySquad = () => {
    const nextSquad: CustomStageEnemySpec = {
      squadName: `敌方战团 #${draft.enemies.length + 1}`,
      mapX: Math.max(2, draft.width - 2),
      mapY: Math.min(draft.height - 2, 1 + draft.enemies.length * 2),
      units: [{ classId: 'raider_bandit', level: 1, row: 1, col: 2 }],
    };
    setDraft({ ...draft, enemies: [...draft.enemies, nextSquad] });
    setSelectedEnemyIdx(draft.enemies.length);
  };

  const handleRemoveEnemySquad = (idx: number) => {
    if (draft.enemies.length <= 1) return;
    const next = draft.enemies.filter((_, i) => i !== idx);
    setDraft({ ...draft, enemies: next });
    setSelectedEnemyIdx(Math.max(0, idx - 1));
  };

  const handleToggleEnemyUnitCell = (row: GridRow, col: GridCol) => {
    if (!activeEnemy) return;
    const existingIdx = activeEnemy.units.findIndex((u) => u.row === row && u.col === col);
    const nextUnits =
      existingIdx >= 0
        ? activeEnemy.units.filter((_, i) => i !== existingIdx)
        : [
            ...activeEnemy.units,
            { classId: newUnitClassId, level: newUnitLevel, row, col },
          ];
    if (nextUnits.length === 0) return; // keep at least 1 unit
    const nextEnemies = draft.enemies.map((e, idx) =>
      idx === selectedEnemyIdx ? { ...e, units: nextUnits } : e
    );
    setDraft({ ...draft, enemies: nextEnemies });
  };

  const handleResize = (w: number, h: number) => {
    const clampedW = Math.max(8, Math.min(14, w));
    const clampedH = Math.max(6, Math.min(10, h));
    setDraft({
      ...draft,
      width: clampedW,
      height: clampedH,
      layout: resizeLayout(draft.layout, clampedW, clampedH),
      playerSpawns: draft.playerSpawns.map((p) => ({
        x: Math.min(clampedW - 1, p.x),
        y: Math.min(clampedH - 1, p.y),
      })),
      enemies: draft.enemies.map((e) => ({
        ...e,
        mapX: Math.min(clampedW - 1, e.mapX),
        mapY: Math.min(clampedH - 1, e.mapY),
      })),
    });
  };

  const handleSave = () => {
    if (!draft.id.trim() || !draft.title.trim() || draft.enemies.length === 0) return;
    saveUserCustomStage({
      ...draft,
      id: draft.id.trim(),
      title: draft.title.trim(),
    });
  };

  const handleOpenJson = () => {
    setJsonText(JSON.stringify(draft, null, 2));
    setJsonStatus(null);
    setShowJsonPanel(true);
  };

  const handleImportJson = () => {
    try {
      const parsed = JSON.parse(jsonText) as CustomStageDef;
      if (!parsed.id || !parsed.title || !Array.isArray(parsed.layout) || !Array.isArray(parsed.enemies)) {
        setJsonStatus('JSON 缺少必填字段（id / title / layout / enemies）');
        return;
      }
      setDraft(parsed);
      setSelectedEnemyIdx(0);
      saveUserCustomStage(parsed);
      setJsonStatus('导入成功并已保存生效！');
    } catch {
      setJsonStatus('JSON 格式解析失败，请检查语法。');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[52] flex items-center justify-center bg-black/82 backdrop-blur-[2px] p-3"
      onClick={() => setShowStageEditor(false)}
    >
      <div
        className="panel-parchment rounded-lg w-[1240px] max-w-[98vw] h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#b99b63]/30 bg-black/35 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <MapIcon className="w-5 h-5 text-[#d4af37]" />
            <div>
              <h2 className="text-lg font-bold text-[#f6ebd4]">
                可视化自定义关卡编辑器（支持按 幕 + 层 精准绑定）
              </h2>
              <p className="text-xs text-[#a8997e]">
                在此绘制地形、指定生效幕/层数并配置敌方 3×3 战阵；保存后立即写入关卡注册表并自动本地持久化
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleOpenJson}
              className="btn-iron px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5 text-[#d4af37]" />
              <span>JSON 导入/导出</span>
            </button>
            <button
              onClick={handleSave}
              className="btn-gold px-4 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>保存并生效</span>
            </button>
            <button
              onClick={() => setShowStageEditor(false)}
              className="btn-iron p-1.5 rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 3-Column Editor Workspace */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[220px_1fr_340px] overflow-hidden">
          {/* Left: Registered Stages List */}
          <div className="border-r border-[#b99b63]/25 p-3 overflow-y-auto bg-black/25 space-y-2">
            <button
              onClick={() => {
                setDraft(createBlankStage());
                setSelectedEnemyIdx(0);
              }}
              className="btn-gold w-full py-2 rounded text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新建自定义关卡</span>
            </button>

            <div className="text-[11px] text-[#b39864] font-display uppercase tracking-wider pt-2">
              已注册关卡 ({allRegisteredStages.length})
            </div>

            {allRegisteredStages.map((st) => {
              const isSelected = st.id === draft.id;
              const isUserOwned = userStageIds.has(st.id);
              return (
                <div
                  key={st.id}
                  onClick={() => {
                    setDraft(JSON.parse(JSON.stringify(st)));
                    setSelectedEnemyIdx(0);
                  }}
                  className={`p-2.5 rounded border text-xs cursor-pointer transition ${
                    isSelected
                      ? 'bg-[#3b2f21] border-[#d4af37]'
                      : 'panel-stone hover:border-[#b99b63]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-[#f5ead4] truncate">{st.title}</span>
                    {isUserOwned && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteUserCustomStage(st.id);
                        }}
                        className="text-[#f87171] hover:text-[#fca5a5] p-0.5 cursor-pointer"
                        title="删除自定义关卡"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="text-[10px] text-[#a8997e] mt-1">
                    {st.act ? `第${st.act}幕` : '任意幕'} ·{' '}
                    {st.layers?.length
                      ? `第${st.layers.map((l) => l + 1).join('/')}层`
                      : '任意层'}
                  </div>
                  <div className="text-[10px] text-[#d4af37]">
                    {isUserOwned ? '用户自定义' : '内置示例（可另存覆盖）'}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Center: Terrain Brush Palette + Interactive Grid Canvas */}
          <div className="p-4 overflow-y-auto flex flex-col gap-3">
            {/* Brush Bar */}
            <div className="panel-stone rounded p-2.5 flex flex-wrap gap-1.5 items-center">
              <span className="text-[11px] text-[#a8997e] mr-1">地形笔刷：</span>
              {BRUSHES.map((b) => (
                <button
                  key={b.key}
                  onClick={() => setBrush(b.key)}
                  className={`px-2.5 py-1 rounded text-xs font-semibold border transition cursor-pointer flex items-center gap-1.5 ${
                    brush === b.key
                      ? 'border-[#fbbf24] ring-1 ring-[#fbbf24] text-white'
                      : 'border-white/15 text-[#d6cbb5] hover:border-white/40'
                  }`}
                  style={{ backgroundColor: b.color }}
                >
                  <span>{b.label}</span>
                </button>
              ))}
            </div>

            {/* Interactive Map Grid */}
            <div className="flex-1 flex items-center justify-center panel-stone rounded p-4 overflow-auto">
              <div
                className="grid gap-1"
                style={{
                  gridTemplateColumns: `repeat(${draft.width}, minmax(34px, 44px))`,
                }}
              >
                {draft.layout.map((rowStr, y) =>
                  Array.from({ length: draft.width }, (_, x) => {
                    const ch = (rowStr[x] ?? '.') as BrushType;
                    const brushMeta = BRUSHES.find((b) => b.key === ch) ?? BRUSHES[0];
                    const spawnIdx = draft.playerSpawns.findIndex((p) => p.x === x && p.y === y);
                    const enemyIdx = draft.enemies.findIndex((e) => e.mapX === x && e.mapY === y);
                    const isBossHere = enemyIdx >= 0 && draft.enemies[enemyIdx].isBoss;

                    return (
                      <button
                        key={`${x}_${y}`}
                        onClick={() => handleTilePaint(x, y)}
                        style={{ backgroundColor: brushMeta.color }}
                        className="aspect-square rounded border border-white/15 hover:border-[#fbbf24] flex items-center justify-center relative text-[11px] font-bold text-[#e5dcc8]/85 cursor-pointer select-none"
                        title={`(${x}, ${y}) ${brushMeta.label}`}
                      >
                        <span>{brushMeta.short}</span>
                        {spawnIdx >= 0 && (
                          <span className="absolute inset-0.5 rounded bg-[#1d4ed8]/85 border border-[#93c5fd] flex items-center justify-center text-[10px] text-white">
                            我{spawnIdx + 1}
                          </span>
                        )}
                        {enemyIdx >= 0 && (
                          <span
                            className={`absolute inset-0.5 rounded border flex items-center justify-center text-[10px] text-white ${
                              enemyIdx === selectedEnemyIdx
                                ? 'bg-[#dc2626] border-[#fde047] ring-1 ring-[#fde047]'
                                : 'bg-[#7f1d1d]/90 border-[#f87171]'
                            }`}
                          >
                            {isBossHere ? '♛' : `敌${enemyIdx + 1}`}
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="text-[11px] text-[#9b8d75] text-center">
              点击格位绘制地形；选择「我方出生点」或「定位当前敌队」后点击格位即可摆放出生点与敌方战团位置。
            </div>
          </div>

          {/* Right: Stage Settings + Enemy Squad 3x3 Builder */}
          <div className="border-l border-[#b99b63]/25 p-4 overflow-y-auto bg-black/25 space-y-4 text-xs">
            {/* Metadata */}
            <div className="space-y-2">
              <div className="text-[11px] uppercase tracking-wider text-[#d4af37] font-display">
                基础设定与精准匹配规则
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-[#a8997e]">关卡 ID</label>
                  <input
                    value={draft.id}
                    onChange={(e) => setDraft({ ...draft, id: e.target.value })}
                    className="w-full mt-0.5 bg-black/50 border border-[#8e7447]/40 rounded px-2 py-1 text-[#f3e7cf]"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-[#a8997e]">通关金币</label>
                  <input
                    type="number"
                    value={draft.rewardGold}
                    onChange={(e) =>
                      setDraft({ ...draft, rewardGold: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full mt-0.5 bg-black/50 border border-[#8e7447]/40 rounded px-2 py-1 text-[#f3e7cf]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] text-[#a8997e]">关卡标题</label>
                <input
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  className="w-full mt-0.5 bg-black/50 border border-[#8e7447]/40 rounded px-2 py-1 text-[#f3e7cf]"
                />
              </div>

              <div>
                <label className="text-[10px] text-[#a8997e]">副标题 / 胜利提示</label>
                <input
                  value={draft.subtitle}
                  onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
                  className="w-full mt-0.5 bg-black/50 border border-[#8e7447]/40 rounded px-2 py-1 text-[#f3e7cf]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[10px] text-[#a8997e]">生效幕数</label>
                  <select
                    value={draft.act ?? ''}
                    onChange={(e) =>
                      setDraft({ ...draft, act: e.target.value ? Number(e.target.value) : undefined })
                    }
                    className="w-full mt-0.5 bg-[#171310] border border-[#8e7447]/40 rounded px-2 py-1 text-[#f3e7cf]"
                  >
                    <option value="">任意幕</option>
                    <option value="1">第 1 幕</option>
                    <option value="2">第 2 幕</option>
                    <option value="3">第 3 幕</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-[#a8997e]">地图宽×高</label>
                  <div className="flex gap-1 mt-0.5">
                    <input
                      type="number"
                      min={8}
                      max={14}
                      value={draft.width}
                      onChange={(e) => handleResize(Number(e.target.value), draft.height)}
                      className="w-1/2 bg-black/50 border border-[#8e7447]/40 rounded px-1.5 py-1 text-center"
                    />
                    <input
                      type="number"
                      min={6}
                      max={10}
                      value={draft.height}
                      onChange={(e) => handleResize(draft.width, Number(e.target.value))}
                      className="w-1/2 bg-black/50 border border-[#8e7447]/40 rounded px-1.5 py-1 text-center"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[10px] text-[#a8997e]">胜利目标</label>
                  <select
                    value={draft.objective}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        objective: e.target.value as CustomStageDef['objective'],
                      })
                    }
                    className="w-full mt-0.5 bg-[#171310] border border-[#8e7447]/40 rounded px-2 py-1 text-[#f3e7cf]"
                  >
                    <option value="rout">全歼敌军</option>
                    <option value="defeat_boss">击破首领</option>
                  </select>
                </div>
              </div>

              {/* Precise Layer Matching */}
              <div>
                <label className="text-[10px] text-[#a8997e]">
                  绑定层级（不选则匹配本幕所有对应类型节点）
                </label>
                <div className="flex flex-wrap gap-1 mt-1">
                  {LAYER_LABELS.map((item) => {
                    const active = draft.layers?.includes(item.layer) ?? false;
                    return (
                      <button
                        key={item.layer}
                        onClick={() => toggleLayer(item.layer)}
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
              <div>
                <label className="text-[10px] text-[#a8997e]">节点类型</label>
                <div className="flex gap-1.5 mt-1">
                  {(
                    [
                      ['skirmish', '普通遭遇战'],
                      ['elite', '精锐强敌'],
                      ['boss', '关隘Boss'],
                    ] as Array<[CampaignNodeType, string]>
                  ).map(([nt, label]) => {
                    const active = draft.nodeTypes?.includes(nt) ?? false;
                    return (
                      <button
                        key={nt}
                        onClick={() => toggleNodeType(nt)}
                        className={`px-2.5 py-1 rounded text-[10px] border cursor-pointer ${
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
              </div>
            </div>

            {/* Enemy Squads Editor */}
            <div className="pt-3 border-t border-[#b99b63]/25 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-wider text-[#f87171] font-display">
                  敌方小队编组 ({draft.enemies.length})
                </span>
                <button
                  onClick={handleAddEnemySquad}
                  className="btn-iron px-2 py-1 rounded text-[10px] flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3 text-[#d4af37]" />
                  新增敌队
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {draft.enemies.map((sq, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedEnemyIdx(idx)}
                    className={`px-2.5 py-1 rounded text-[11px] border flex items-center gap-1 cursor-pointer ${
                      idx === selectedEnemyIdx
                        ? 'bg-[#5c1919] border-[#fbbf24] text-white font-bold'
                        : 'bg-black/40 border-white/15 text-[#cbbda4]'
                    }`}
                  >
                    {sq.isBoss && <Crown className="w-3 h-3 text-[#fbbf24]" />}
                    <span>
                      敌{idx + 1}: {sq.squadName}
                    </span>
                  </button>
                ))}
              </div>

              {activeEnemy && (
                <div className="panel-stone rounded p-3 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <input
                      value={activeEnemy.squadName}
                      onChange={(e) => {
                        const next = draft.enemies.map((sq, i) =>
                          i === selectedEnemyIdx ? { ...sq, squadName: e.target.value } : sq
                        );
                        setDraft({ ...draft, enemies: next });
                      }}
                      className="flex-1 bg-black/50 border border-[#8e7447]/40 rounded px-2 py-1 text-xs"
                    />
                    <label className="flex items-center gap-1 text-[11px] text-[#fbbf24] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(activeEnemy.isBoss)}
                        onChange={(e) => {
                          const next = draft.enemies.map((sq, i) =>
                            i === selectedEnemyIdx ? { ...sq, isBoss: e.target.checked } : sq
                          );
                          setDraft({ ...draft, enemies: next });
                        }}
                      />
                      Boss
                    </label>
                    {draft.enemies.length > 1 && (
                      <button
                        onClick={() => handleRemoveEnemySquad(selectedEnemyIdx)}
                        className="text-[#f87171] p-1 cursor-pointer"
                        title="删除此敌队"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Brush selector for enemy 3x3 units */}
                  <div className="flex gap-1.5 items-center">
                    <select
                      value={newUnitClassId}
                      onChange={(e) => setNewUnitClassId(e.target.value)}
                      className="flex-1 bg-[#171310] border border-[#8e7447]/40 rounded px-2 py-1 text-[11px] text-[#f3e7cf]"
                    >
                      {allClasses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.enemyOnly ? '[敌专属] ' : '[通用] '}
                          {c.name} (T{c.tier})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={15}
                      value={newUnitLevel}
                      onChange={(e) => setNewUnitLevel(Math.max(1, Number(e.target.value) || 1))}
                      className="w-12 bg-black/50 border border-[#8e7447]/40 rounded px-1.5 py-1 text-center text-[11px]"
                      title="等级"
                    />
                  </div>

                  {/* Mini 3x3 Enemy Formation Grid (Front col=2 on left facing player!) */}
                  <div className="text-[10px] text-[#a8997e] flex justify-between">
                    <span>← 前排(col 2)</span>
                    <span>中排(col 1)</span>
                    <span>后排(col 0)</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([0, 1, 2] as GridRow[]).map((row) =>
                      ([2, 1, 0] as GridCol[]).map((col) => {
                        const unit = activeEnemy.units.find((u) => u.row === row && u.col === col);
                        const cls = unit ? classRegistry.get(unit.classId) : null;
                        return (
                          <button
                            key={`${row}_${col}`}
                            onClick={() => handleToggleEnemyUnitCell(row, col)}
                            className={`h-14 rounded border p-1 text-center flex flex-col items-center justify-center cursor-pointer transition ${
                              unit
                                ? 'bg-[#3d1717] border-[#f87171]/60 text-[#fee2e2] hover:bg-[#5c1919]'
                                : 'bg-black/40 border-white/10 text-[#6e6352] hover:border-[#d4af37]'
                            }`}
                            title={unit ? '点击移除该兵员' : '点击放置所选兵种'}
                          >
                            {unit && cls ? (
                              <>
                                <span className="text-[10px] font-bold truncate w-full">
                                  {cls.name}
                                </span>
                                <span className="text-[9px] text-[#fbbf24]">Lv.{unit.level}</span>
                              </>
                            ) : (
                              <span className="text-[10px]">+ 放置</span>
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

        {/* JSON Import/Export Sub-Modal */}
        {showJsonPanel && (
          <div
            className="absolute inset-0 z-20 bg-black/75 flex items-center justify-center p-6"
            onClick={() => setShowJsonPanel(false)}
          >
            <div
              className="panel-parchment rounded-lg w-[680px] max-w-[94vw] p-5 space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#f6ebd4]">自定义关卡 JSON 导入 / 导出</h3>
                <button
                  onClick={() => setShowJsonPanel(false)}
                  className="btn-iron p-1 rounded cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <textarea
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                className="w-full h-80 bg-black/65 border border-[#8e7447]/45 rounded p-3 font-mono text-xs text-[#e5dcc8] focus:outline-none focus:border-[#d4af37]"
              />
              {jsonStatus && <div className="text-xs text-[#fbbf24]">{jsonStatus}</div>}
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => {
                    void navigator.clipboard?.writeText(jsonText);
                    setJsonStatus('已复制到剪贴板！也可直接粘贴进 src/data/stages/customStages.ts');
                  }}
                  className="btn-iron px-4 py-2 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 text-[#4ade80]" />
                  复制 JSON
                </button>
                <button
                  onClick={handleImportJson}
                  className="btn-gold px-4 py-2 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  导入并保存生效
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
