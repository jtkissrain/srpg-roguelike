import React, { useState } from 'react';
import {
  BookOpen,
  Flag,
  Home,
  Map as MapIcon,
  Play,
  Power,
  RotateCcw,
  Settings,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { DifficultyLevel } from '../engine/types';
import { DIFFICULTY_CONFIGS } from '../engine/campaignGenerator';
import { useGameStore } from '../store/gameStore';
import { isLocalWorkshopAvailable } from '../workshopBridge';

export const SystemMenuModal: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const difficulty = useGameStore((s) => s.difficulty);
  const bgmVolume = useGameStore((s) => s.bgmVolume);
  const sfxVolume = useGameStore((s) => s.sfxVolume);
  const audioMuted = useGameStore((s) => s.audioMuted);
  const tacticalMap = useGameStore((s) => s.tacticalMap);
  const runSeed = useGameStore((s) => s.runSeed);
  const act = useGameStore((s) => s.act);
  const gold = useGameStore((s) => s.gold);

  const setDifficulty = useGameStore((s) => s.setDifficulty);
  const setAudioConfig = useGameStore((s) => s.setAudioConfig);
  const setShowSystemMenu = useGameStore((s) => s.setShowSystemMenu);
  const setShowCodex = useGameStore((s) => s.setShowCodex);
  const setShowStageEditor = useGameStore((s) => s.setShowStageEditor);
  const returnToTitle = useGameStore((s) => s.returnToTitle);
  const retreatToCampaignMap = useGameStore((s) => s.retreatToCampaignMap);
  const startNewRun = useGameStore((s) => s.startNewRun);
  const clearSavedRun = useGameStore((s) => s.clearSavedRun);
  const exitGame = useGameStore((s) => s.exitGame);

  const [confirmAction, setConfirmAction] = useState<'retreat' | 'restart' | 'clear' | null>(null);

  return (
    <div
      className="fixed inset-0 z-[55] flex items-center justify-center bg-black/78 backdrop-blur-[3px] p-4"
      onClick={() => setShowSystemMenu(false)}
    >
      <div
        className="panel-parchment rounded-lg w-[440px] max-w-[94vw] p-6 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={() => setShowSystemMenu(false)}
          className="absolute top-4 right-4 btn-iron p-1.5 rounded cursor-pointer"
          aria-label="Close System Menu"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5 border-b border-[#b99b63]/30 pb-3.5 mb-5">
          <Settings className="w-5 h-5 text-[#d4af37]" />
          <div>
            <div className="text-[10px] uppercase tracking-[0.24em] text-[#b39864] font-display">
              SYSTEM MENU · ESC
            </div>
            <h2 className="text-xl font-bold text-[#f6ebd4]">系统菜单</h2>
          </div>
        </div>

        {/* Current Run Status Summary + Live Difficulty Switcher */}
        {screen !== 'title' && (
          <div className="panel-stone rounded px-3.5 py-2.5 mb-4 space-y-2 text-xs text-[#cbbda4]">
            <div className="flex items-center justify-between">
              <span>
                第 {act} 幕 · 种子 #{runSeed}
              </span>
              <span className="text-[#fbbf24] font-semibold">军费 {gold} G</span>
            </div>
            <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-white/10">
              <span className="text-[11px] text-[#a8997e]">当前难度：</span>
              <div className="flex gap-1">
                {(['standard', 'hardcore', 'nightmare'] as DifficultyLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setDifficulty(lvl)}
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                      difficulty === lvl
                        ? 'bg-[#6b4e1e] border-[#fbbf24] text-[#fff3d1]'
                        : 'bg-black/40 border-white/15 text-[#a8997e] hover:border-white/35'
                    }`}
                  >
                    {DIFFICULTY_CONFIGS[lvl].name}
                  </button>
                ))}
              </div>
            </div>
            {/* Audio Controls */}
            <div className="pt-2 border-t border-white/10 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-[#a8997e] flex items-center gap-1">
                  {audioMuted ? (
                    <VolumeX className="w-3.5 h-3.5 text-[#f87171]" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-[#d4af37]" />
                  )}
                  音频设置
                </span>
                <button
                  onClick={() => setAudioConfig({ audioMuted: !audioMuted })}
                  className="text-[10px] px-2 py-0.5 rounded bg-black/50 border border-white/15 text-[#e5dcc8] cursor-pointer"
                >
                  {audioMuted ? '取消静音' : '全部静音'}
                </button>
              </div>
              <div className="flex items-center gap-2 text-[10px]">
                <span className="w-12 text-[#a8997e]">背景音乐</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(bgmVolume * 100)}
                  onChange={(e) => setAudioConfig({ bgmVolume: Number(e.target.value) / 100 })}
                  className="flex-1 accent-[#d4af37]"
                />
                <span className="w-7 text-right">{Math.round(bgmVolume * 100)}%</span>
              </div>
              <div className="flex items-center gap-2 text-[10px]">
                <span className="w-12 text-[#a8997e]">战斗音效</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(sfxVolume * 100)}
                  onChange={(e) => setAudioConfig({ sfxVolume: Number(e.target.value) / 100 })}
                  className="flex-1 accent-[#d4af37]"
                />
                <span className="w-7 text-right">{Math.round(sfxVolume * 100)}%</span>
              </div>
            </div>
          </div>
        )}

        {/* Confirmation Sub-Panel */}
        {confirmAction ? (
          <div className="panel-stone rounded p-4 space-y-4 text-center">
            <div className="text-sm font-bold text-[#f8d78c]">
              {confirmAction === 'retreat' && '确定撤出当前战场并返回战役路线图？'}
              {confirmAction === 'restart' && '确定放弃当前远征并开启全新战役？'}
              {confirmAction === 'clear' && '确定永久清空本地远征存档？'}
            </div>
            <p className="text-xs text-[#a8997e]">
              {confirmAction === 'retreat' && '当前战棋关卡的未完成战果将不会结算，可重新选择路线。'}
              {confirmAction === 'restart' && '当前队伍、遗物与章节进度将被新远征覆盖。'}
              {confirmAction === 'clear' && '此操作无法撤销，建议先在「典籍」中导出 JSON 备份。'}
            </p>
            <div className="flex gap-2.5 justify-center">
              <button
                onClick={() => setConfirmAction(null)}
                className="btn-iron px-4 py-2 rounded text-xs font-semibold cursor-pointer"
              >
                取消
              </button>
              <button
                onClick={() => {
                  if (confirmAction === 'retreat') retreatToCampaignMap();
                  if (confirmAction === 'restart') startNewRun();
                  if (confirmAction === 'clear') clearSavedRun();
                  setConfirmAction(null);
                }}
                className="btn-crimson px-5 py-2 rounded text-xs font-bold cursor-pointer"
              >
                确认执行
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <button
              onClick={() => setShowSystemMenu(false)}
              className="btn-gold w-full py-2.5 rounded text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>继续游戏</span>
            </button>

            {tacticalMap && (
              <button
                onClick={() => setConfirmAction('retreat')}
                className="btn-iron w-full py-2.5 rounded text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Flag className="w-4 h-4 text-[#f59e0b]" />
                <span>撤出战场 · 返回战役路线图</span>
              </button>
            )}

            {isLocalWorkshopAvailable && (
              <button
                onClick={() => {
                  setShowSystemMenu(false);
                  setShowStageEditor(true);
                }}
                className="btn-iron w-full py-2.5 rounded text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <MapIcon className="w-4 h-4 text-[#d4af37]" />
                <span>本地数据工坊（关卡/角色/立绘/音乐）</span>
              </button>
            )}

            <button
              onClick={() => {
                setShowSystemMenu(false);
                setShowCodex(true);
              }}
              className="btn-iron w-full py-2.5 rounded text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-[#d4af37]" />
              <span>职业典籍 · 存档导入/导出</span>
            </button>

            {screen !== 'title' && (
              <button
                onClick={returnToTitle}
                className="btn-iron w-full py-2.5 rounded text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Home className="w-4 h-4 text-[#d4af37]" />
                <span>保存并返回主菜单</span>
              </button>
            )}

            {screen !== 'title' && (
              <button
                onClick={() => setConfirmAction('restart')}
                className="btn-iron w-full py-2.5 rounded text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 text-[#fb923c]" />
                <span>重新开始新远征</span>
              </button>
            )}

            <button
              onClick={() => setConfirmAction('clear')}
              className="btn-iron w-full py-2 rounded text-xs font-semibold text-[#fca5a5] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 text-[#f87171]" />
              <span>清空本地存档</span>
            </button>

            <div className="pt-2 border-t border-[#b99b63]/20">
              <button
                onClick={exitGame}
                className="btn-crimson w-full py-2.5 rounded text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Power className="w-4 h-4" />
                <span>退出游戏</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
