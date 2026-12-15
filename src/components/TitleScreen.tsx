import React, { useState } from 'react';
import { BookOpen, Map as MapIcon, Play, Power, RotateCcw, Shield, Swords } from 'lucide-react';
import type { DifficultyLevel } from '../engine/types';
import { DIFFICULTY_CONFIGS } from '../engine/campaignGenerator';
import { useGameStore } from '../store/gameStore';
import { hashStringToSeed } from '../engine/rng';
import { isLocalWorkshopAvailable } from '../workshopBridge';

const DIFFICULTIES: DifficultyLevel[] = ['standard', 'hardcore', 'nightmare'];

export const TitleScreen: React.FC = () => {
  const hasActiveRun = useGameStore((s) => s.hasActiveRun);
  const difficulty = useGameStore((s) => s.difficulty);
  const setDifficulty = useGameStore((s) => s.setDifficulty);
  const startNewRun = useGameStore((s) => s.startNewRun);
  const continueRun = useGameStore((s) => s.continueRun);
  const setShowCodex = useGameStore((s) => s.setShowCodex);
  const setShowStageEditor = useGameStore((s) => s.setShowStageEditor);
  const exitGame = useGameStore((s) => s.exitGame);

  const [seedInput, setSeedInput] = useState('');

  const handleStart = () => {
    const trimmed = seedInput.trim();
    if (!trimmed) {
      startNewRun(undefined, difficulty);
    } else {
      const parsed = Number(trimmed);
      startNewRun(
        Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : hashStringToSeed(trimmed),
        difficulty
      );
    }
  };

  return (
    <div className="h-full w-full relative flex items-center justify-center overflow-y-auto bg-[#0a0908] py-6 px-4">
      {/* Dark Medieval Atmospheric Backdrop */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 22%, rgba(164, 92, 42, 0.24), transparent 52%), radial-gradient(circle at 50% 85%, rgba(124, 24, 24, 0.18), transparent 55%), linear-gradient(180deg, #120f0d 0%, #090807 100%)',
        }}
      />

      {/* Subtle Iron Filigree Border Frame */}
      <div className="fixed inset-5 border border-[#a98950]/25 pointer-events-none rounded-sm" />

      <div className="relative z-10 w-[640px] max-w-[95vw] panel-parchment rounded-lg p-7 md:p-8 text-center">
        {/* Emblem Crest */}
        <div className="mx-auto w-14 h-14 rounded-full border-2 border-[#d4af37] bg-[#1a1410] flex items-center justify-center shadow-[0_0_28px_rgba(212,175,55,0.28)] mb-3.5">
          <Swords className="w-7 h-7 text-[#e7c26c]" />
        </div>

        <div className="text-xs uppercase tracking-[0.34em] text-[#b99b63] font-display">
          IRON OATH TACTICS
        </div>
        <h1 className="text-4xl font-bold text-[#f7ecd5] mt-1 tracking-wider">
          铁誓战纪
        </h1>
        <p className="text-xs text-[#bfb097] mt-2 leading-relaxed">
          写实中世纪暗黑奇幻 · 日系战棋 × 3×3 战阵自动演出 Roguelike
        </p>

        {/* Difficulty Selector */}
        <div className="mt-5 text-left">
          <div className="text-[11px] uppercase tracking-widest text-[#c6a460] font-display mb-2 text-center">
            选择战役难度 · DIFFICULTY
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {DIFFICULTIES.map((level) => {
              const cfg = DIFFICULTY_CONFIGS[level];
              const active = difficulty === level;
              return (
                <button
                  key={level}
                  onClick={() => setDifficulty(level)}
                  className={`p-2.5 rounded border text-left transition cursor-pointer ${
                    active
                      ? 'bg-[#3d2f1e] border-[#fbbf24] ring-1 ring-[#fbbf24]/60'
                      : 'panel-stone hover:border-[#b99b63]/65'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-bold ${
                        active ? 'text-[#fde68a]' : 'text-[#e5dcc8]'
                      }`}
                    >
                      {cfg.name}
                    </span>
                    <span className="text-[9px] font-display text-[#a8997e] uppercase">
                      {cfg.englishName}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#b8aa91] mt-1 leading-snug line-clamp-3">
                    {cfg.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 space-y-2.5">
          {hasActiveRun && (
            <button
              onClick={continueRun}
              className="btn-gold w-full py-3 rounded font-bold text-base tracking-wider flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>继续当前远征存档</span>
            </button>
          )}

          <button
            onClick={handleStart}
            className={`${
              hasActiveRun ? 'btn-crimson' : 'btn-gold'
            } w-full py-3 rounded font-bold text-base tracking-wider flex items-center justify-center gap-2 cursor-pointer`}
          >
            {hasActiveRun ? <RotateCcw className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
            <span>
              {hasActiveRun
                ? `开启全新远征（${DIFFICULTY_CONFIGS[difficulty].name}）`
                : `开启远征战役（${DIFFICULTY_CONFIGS[difficulty].name}）`}
            </span>
          </button>

          <div className={`grid grid-cols-1 ${isLocalWorkshopAvailable ? 'sm:grid-cols-2' : ''} gap-2`}>
            {isLocalWorkshopAvailable && (
              <button
                onClick={() => setShowStageEditor(true)}
                className="btn-iron py-2.5 rounded text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MapIcon className="w-4 h-4 text-[#d4af37]" />
                <span>本地数据工坊（关卡/角色/立绘/音乐）</span>
              </button>
            )}
            <button
              onClick={() => setShowCodex(true)}
              className="btn-iron py-2.5 rounded text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-[#d4af37]" />
              <span>典籍 · 素材与存档管理</span>
            </button>
          </div>

          <button
            onClick={exitGame}
            className="btn-iron w-full py-2 rounded text-xs font-semibold text-[#e6b4a8] hover:text-[#ffd7cc] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Power className="w-3.5 h-3.5 text-[#ef4444]" />
            <span>退出游戏</span>
          </button>
        </div>

        <div className="mt-4 pt-3.5 border-t border-[#b99b63]/20 flex items-center gap-2">
          <span className="text-xs text-[#9b8d75] shrink-0">战役种子（可选）</span>
          <input
            type="text"
            value={seedInput}
            onChange={(e) => setSeedInput(e.target.value)}
            placeholder="留空则随机生成"
            className="flex-1 bg-black/50 border border-[#8e7447]/35 rounded px-3 py-1.5 text-xs text-[#efe3cb] focus:outline-none focus:border-[#d4af37]"
          />
        </div>
      </div>
    </div>
  );
};
