import React, { useState } from 'react';
import { BookOpen, Download, FileCode2, Layers, Map as MapIcon, Upload, X } from 'lucide-react';
import {
  classRegistry,
  customStageRegistry,
  skillRegistry,
} from '../engine/registries';
import { getAssetLoadStatus, getPortraitDataUrlSync } from '../pixi/textureLoader';
import { describeEffectPrimitive } from './UnitDetailModal';
import { useGameStore } from '../store/gameStore';
import { isLocalWorkshopAvailable } from '../workshopBridge';

export const CodexModal: React.FC = () => {
  const setShowCodex = useGameStore((s) => s.setShowCodex);
  const setShowStageEditor = useGameStore((s) => s.setShowStageEditor);
  const exportSaveJson = useGameStore((s) => s.exportSaveJson);
  const importSaveJson = useGameStore((s) => s.importSaveJson);

  const [tab, setTab] = useState<'classes' | 'skills' | 'stages'>('classes');
  const [saveText, setSaveText] = useState('');
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  const classes = classRegistry.getAll();
  const skills = skillRegistry.getAll();
  const customStages = customStageRegistry.getAll();

  const handleExport = () => {
    setSaveText(exportSaveJson());
    setImportFeedback('已导出当前存档 JSON，可复制备份。');
  };

  const handleImport = () => {
    const ok = importSaveJson(saveText);
    setImportFeedback(ok ? '存档导入成功！' : 'JSON 格式无效，请检查存档内容。');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-[2px] p-4"
      onClick={() => setShowCodex(false)}
    >
      <div
        className="panel-parchment rounded-lg w-[1080px] max-w-[96vw] h-[86vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#b99b63]/30 bg-black/30">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-[#d4af37]" />
            <div>
              <h2 className="text-lg font-bold text-[#f6ebd4]">
                铁誓典籍 · 数据驱动注册表与素材清单
              </h2>
              <p className="text-xs text-[#a8997e]">
                实时读取 ClassRegistry / SkillRegistry / CustomStageRegistry，方便扩展新职业、技能与 ComfyUI 立绘
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowCodex(false)}
            className="btn-iron p-2 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 px-6 py-3 border-b border-[#b99b63]/20 bg-black/20">
          <button
            onClick={() => setTab('classes')}
            className={`px-4 py-1.5 rounded text-xs font-semibold cursor-pointer ${
              tab === 'classes' ? 'btn-gold' : 'btn-iron'
            }`}
          >
            职业库与立绘状态 ({classes.length})
          </button>
          <button
            onClick={() => setTab('skills')}
            className={`px-4 py-1.5 rounded text-xs font-semibold cursor-pointer ${
              tab === 'skills' ? 'btn-gold' : 'btn-iron'
            }`}
          >
            原子化技能库 ({skills.length})
          </button>
          <button
            onClick={() => setTab('stages')}
            className={`px-4 py-1.5 rounded text-xs font-semibold cursor-pointer ${
              tab === 'stages' ? 'btn-gold' : 'btn-iron'
            }`}
          >
            关卡注册表与存档管理
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'classes' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {classes.map((cls) => {
                const playerStatus = getAssetLoadStatus(cls.id, 'idle', 'player');
                const enemyStatus = getAssetLoadStatus(cls.id, 'idle', 'enemy');
                return (
                  <div key={cls.id} className="panel-stone rounded p-3.5 flex gap-3.5">
                    <img
                      src={getPortraitDataUrlSync(cls.id, cls.enemyOnly ? 'enemy' : 'player')}
                      alt={cls.name}
                      className="w-20 h-[120px] object-contain rounded border border-[#b99b63]/40 bg-black/50 shrink-0"
                    />
                    <div className="flex-1 min-w-0 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-[#f5ead4]">
                          {cls.name}
                          {cls.enemyOnly ? (
                            <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-[#5c1919] text-[#fca5a5]">
                              敌方专属 · 不可转职
                            </span>
                          ) : (
                            <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-[#1d3550] text-[#93c5fd]">
                              通用职业
                            </span>
                          )}
                        </span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded ${
                            (cls.enemyOnly ? enemyStatus : playerStatus) === 'loaded'
                              ? 'bg-[#144528] text-[#86efac]'
                              : 'bg-[#362c1e] text-[#e5c98a]'
                          }`}
                        >
                          {(cls.enemyOnly ? enemyStatus : playerStatus) === 'loaded'
                            ? 'PNG 已加载'
                            : '2:3 金属立牌占位'}
                        </span>
                      </div>
                      <div className="text-[#a8997e] font-display text-[11px]">
                        id: {cls.id} · T{cls.tier} · 移动 {cls.moveRange}格 · AP {cls.baseStats.ap} / PP{' '}
                        {cls.baseStats.pp}
                      </div>
                      <p className="text-[#c8baa0] line-clamp-2">{cls.description}</p>
                      {!cls.enemyOnly && (
                        <div className="text-[10px] text-[#93c5fd] font-mono truncate">
                          我方 PNG: public{cls.portraitIdle}
                        </div>
                      )}
                      <div className="text-[10px] text-[#fca5a5] font-mono truncate">
                        敌方 PNG: public{cls.portraitEnemyIdle}
                      </div>
                      {cls.promotionTargets.length > 0 && (
                        <div className="text-[11px] text-[#fbbf24]">
                          转职分支：
                          {cls.promotionTargets
                            .map((id) => classRegistry.get(id)?.name ?? id)
                            .join(' / ')}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'skills' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {skills.map((sk) => (
                <div key={sk.id} className="panel-stone rounded p-3.5 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-[#f6ebd4]">
                      {sk.name}{' '}
                      <span className="text-[10px] font-mono text-[#8e806a]">({sk.id})</span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        sk.kind === 'active'
                          ? 'bg-[#5c3610] text-[#fde68a]'
                          : 'bg-[#103854] text-[#7dd3fc]'
                      }`}
                    >
                      {sk.kind.toUpperCase()} · {sk.cost} {sk.costType}
                    </span>
                  </div>
                  <p className="text-[#c8baa0]">{sk.description}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <span className="px-1.5 py-0.5 rounded bg-black/50 text-[#a8997e] text-[10px]">
                      trigger: {sk.trigger}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-black/50 text-[#a8997e] text-[10px]">
                      target: {sk.targetRule.faction}/{sk.targetRule.pattern}
                    </span>
                    {sk.effects.map((e, i) => (
                      <span
                        key={i}
                        className="px-1.5 py-0.5 rounded bg-[#2a2219] border border-[#b99b63]/30 text-[#efe0be] text-[10px]"
                      >
                        {describeEffectPrimitive(e)}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'stages' && (
            <div className="space-y-5">
              <div className="panel-stone rounded p-4">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#f3d286]">
                    <Layers className="w-4 h-4" />
                    <span>关卡生成模式：程序化生成 + 可选自定义关卡注册表</span>
                  </div>
                  {isLocalWorkshopAvailable && (
                    <button
                      onClick={() => {
                        setShowCodex(false);
                        setShowStageEditor(true);
                      }}
                      className="btn-gold px-3 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <MapIcon className="w-3.5 h-3.5" />
                      <span>打开本地数据工坊</span>
                    </button>
                  )}
                </div>
                <p className="text-xs text-[#c7b99e] leading-relaxed">
                  所有肉鸽战役节点默认由 <code className="text-[#fbbf24]">generateTacticalEncounter</code>{' '}
                  程序化生成地形与敌方 3×3 战团。如需添加手工设计的剧情关或 Boss 关，只需在{' '}
                  <code className="text-[#fbbf24]">src/data/stages/customStages.ts</code>{' '}
                  中注册条目；若列表为空，游戏依然完全靠程序化生成正常运行。
                </p>
                <div className="mt-3 space-y-2">
                  {customStages.map((st) => (
                    <div
                      key={st.id}
                      className="p-3 rounded bg-black/40 border border-[#b99b63]/30 text-xs flex items-center justify-between"
                    >
                      <div>
                        <div className="font-bold text-[#f6ebd4]">{st.title}</div>
                        <div className="text-[#a8997e] mt-0.5">
                          id: {st.id} · 尺寸 {st.width}×{st.height} · 敌军编队 {st.enemies.length} 支 · Act {st.act ?? '任意'}
                        </div>
                      </div>
                      <span className="px-2 py-1 rounded bg-[#4a2b13] text-[#fde68a]">
                        已注册自定义关卡
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="panel-stone rounded p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#f3d286]">
                    <FileCode2 className="w-4 h-4" />
                    <span>Zustand 存档序列化（导出 / 导入 JSON）</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={handleExport}
                      className="btn-iron px-3 py-1.5 rounded text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#d4af37]" />
                      导出存档
                    </button>
                    <button
                      onClick={handleImport}
                      className="btn-gold px-3 py-1.5 rounded text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      导入存档
                    </button>
                  </div>
                </div>
                <textarea
                  value={saveText}
                  onChange={(e) => setSaveText(e.target.value)}
                  placeholder="点击「导出存档」生成 JSON，或粘贴已有 JSON 后点击「导入存档」..."
                  className="w-full h-40 rounded bg-black/60 border border-[#8e7447]/40 p-3 text-xs font-mono text-[#ded3be] focus:outline-none focus:border-[#d4af37]"
                />
                {importFeedback && (
                  <div className="text-xs text-[#fbbf24]">{importFeedback}</div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
