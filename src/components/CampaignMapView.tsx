import React from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Home,
  Map as MapIcon,
  ScrollText,
  Settings,
  Shield,
  ShoppingBag,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ChapterStepType } from '../engine/types';
import {
  CHAPTER_METADATA,
  DIFFICULTY_CONFIGS,
  ELITE_AFFIX_METADATA,
  TOTAL_CAMPAIGN_ACTS,
} from '../engine/campaignGenerator';
import { relicRegistry } from '../engine/registries';
import { canPromoteUnit } from '../engine/rosterManager';
import { getRankQuotaForChapter, OFFICER_RANKS } from '../data/ranks';
import { ALL_FEATS, evaluateFeatProgress } from '../data/achievements';
import { CHAPTER_STORY_SCRIPTS } from '../data/story/campaignStory';
import { getPortraitDataUrlSync } from '../pixi/textureLoader';
import { useGameStore } from '../store/gameStore';
import { isLocalWorkshopAvailable } from '../workshopBridge';
import { RELIC_RARITY_STYLES } from './relicStyles';

const STEP_META: Record<
  ChapterStepType,
  { badge: string; color: string; bg: string; icon: React.ReactNode }
> = {
  skirmish: {
    badge: '随机小战',
    color: '#e5dcc8',
    bg: '#2b241d',
    icon: <Swords className="w-5 h-5 text-[#e5c174]" />,
  },
  interlude_choice: {
    badge: '整备二选一',
    color: '#86efac',
    bg: '#193524',
    icon: <Flame className="w-5 h-5 text-[#fb923c]" />,
  },
  elite: {
    badge: '随机精英战',
    color: '#fca5a5',
    bg: '#451717',
    icon: <Skull className="w-5 h-5 text-[#f87171]" />,
  },
  shrine: {
    badge: '铁誓祭坛',
    color: '#c4b5fd',
    bg: '#2c1d45',
    icon: <Sparkles className="w-5 h-5 text-[#c084fc]" />,
  },
  event: {
    badge: '战地奇遇',
    color: '#7dd3fc',
    bg: '#133148',
    icon: <ScrollText className="w-5 h-5 text-[#38bdf8]" />,
  },
  interlude_full: {
    badge: '决战总整备',
    color: '#fde68a',
    bg: '#3f2e15',
    icon: <ShoppingBag className="w-5 h-5 text-[#fbbf24]" />,
  },
  story_battle: {
    badge: '大型剧情战',
    color: '#fde047',
    bg: '#5c1216',
    icon: <Crown className="w-6 h-6 text-[#fbbf24]" />,
  },
};

export const CampaignMapView: React.FC = () => {
  const chapterCampaign = useGameStore((s) => s.chapterCampaign);
  const difficulty = useGameStore((s) => s.difficulty);
  const audioMuted = useGameStore((s) => s.audioMuted);
  const gold = useGameStore((s) => s.gold);
  const relicIds = useGameStore((s) => s.relicIds);
  const squads = useGameStore((s) => s.squads);
  const units = useGameStore((s) => s.units);
  const equipmentInventory = useGameStore((s) => s.equipmentInventory);
  const runStats = useGameStore((s) => s.runStats);
  const claimedFeatIds = useGameStore((s) => s.claimedFeatIds);
  const isEndlessMode = useGameStore((s) => s.isEndlessMode);
  const runSeed = useGameStore((s) => s.runSeed);

  const enterCurrentChapterStep = useGameStore((s) => s.enterCurrentChapterStep);
  const openStoryDialog = useGameStore((s) => s.openStoryDialog);
  const setAudioConfig = useGameStore((s) => s.setAudioConfig);
  const setShowBarracks = useGameStore((s) => s.setShowBarracks);
  const setShowCodex = useGameStore((s) => s.setShowCodex);
  const setShowFeats = useGameStore((s) => s.setShowFeats);
  const setShowStageEditor = useGameStore((s) => s.setShowStageEditor);
  const setShowSystemMenu = useGameStore((s) => s.setShowSystemMenu);
  const returnToTitle = useGameStore((s) => s.returnToTitle);

  if (!chapterCampaign) return null;

  const activeStep = chapterCampaign.steps[chapterCampaign.currentStepIndex];
  const protagonists = Object.values(units).filter((u) => u.isProtagonist);
  const activeSquadCount = squads.filter((s) => s.unitIds.length > 0).length;
  const promotableCount = Object.values(units).filter((u) => canPromoteUnit(u).ok).length;
  const isEndless = chapterCampaign.chapter > TOTAL_CAMPAIGN_ACTS;
  const highestUnlockedRank =
    [...OFFICER_RANKS]
      .reverse()
      .find((r) => getRankQuotaForChapter(r.id, chapterCampaign.chapter) > 0) ?? OFFICER_RANKS[0];
  const claimableFeats = ALL_FEATS.filter(
    (f) =>
      !claimedFeatIds.includes(f.id) &&
      evaluateFeatProgress(f, {
        act: chapterCampaign.chapter,
        isEndlessMode,
        units,
        squads,
        relicIds,
        equipmentInventory,
        runStats,
      }).completed
  ).length;

  return (
    <div className="h-full w-full flex flex-col bg-[#0c0a09]">
      {/* Top Japanese SRPG War-Room Header */}
      <header className="px-5 py-3 panel-stone border-x-0 border-t-0 flex items-center justify-between gap-3 z-10">
        <div className="flex items-center gap-3.5">
          <button
            onClick={returnToTitle}
            className="btn-iron px-3 py-2 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            title="保存并返回主菜单"
          >
            <Home className="w-4 h-4 text-[#d4af37]" />
            <span>主菜单</span>
          </button>
          <div>
            <div className="text-[10px] uppercase tracking-[0.22em] text-[#b39864] font-display">
              {isEndless ? 'ENDLESS ABYSS EXPEDITION' : 'STORY CAMPAIGN'} · {DIFFICULTY_CONFIGS[difficulty].name} · 最高可封【{highestUnlockedRank.name}·{highestUnlockedRank.maxMembers}人】 · SEED #{runSeed}
            </div>
            <h1 className="text-lg font-bold text-[#f6ebd4]">
              {chapterCampaign.chapterName}{' '}
              <span className="text-xs font-normal text-[#b3a288] ml-1.5">
                {chapterCampaign.chapterSubtitle}
              </span>
            </h1>
          </div>
        </div>

        {/* Owned Relics Strip */}
        <div className="hidden xl:flex items-center gap-1.5 max-w-[360px] overflow-x-auto py-1">
          {relicIds.map((rId) => {
            const relic = relicRegistry.get(rId);
            if (!relic) return null;
            const style = RELIC_RARITY_STYLES[relic.rarity];
            return (
              <div
                key={rId}
                title={`[${style.shortLabel}] ${relic.name}：${relic.description}`}
                className={`px-2 py-1 rounded border text-[11px] flex items-center gap-1 shrink-0 ${style.bgClass} ${style.borderClass} ${style.textClass}`}
              >
                <Shield className="w-3 h-3" style={{ color: style.iconColor }} />
                <span>{relic.name}</span>
              </div>
            );
          })}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <div className="panel-stone px-3 py-2 rounded flex items-center gap-1.5 text-sm font-bold text-[#fbbf24]">
            <Coins className="w-4 h-4" />
            <span>{gold} G</span>
          </div>
          <button
            onClick={() => setShowBarracks(true)}
            className="btn-gold px-3.5 py-2 rounded text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Users className="w-4 h-4" />
            <span>
              军营 ({squads.length}队/{Object.keys(units).length}人)
              {promotableCount > 0 ? ` · ✨${promotableCount}可晋` : ''}
            </span>
          </button>
          <button
            onClick={() => {
              const script = CHAPTER_STORY_SCRIPTS[chapterCampaign.chapter]?.opening;
              if (script) openStoryDialog(script, 'none');
            }}
            className="btn-iron px-2.5 py-2 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer"
            title="回顾本章剧情"
          >
            <ScrollText className="w-3.5 h-3.5 text-[#d4af37]" />
            <span>剧情</span>
          </button>
          <button
            onClick={() => setAudioConfig({ audioMuted: !audioMuted })}
            className="btn-iron p-2 rounded cursor-pointer"
            title={audioMuted ? '开启音频' : '静音'}
          >
            {audioMuted ? (
              <VolumeX className="w-4 h-4 text-[#f87171]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#d4af37]" />
            )}
          </button>
          {isLocalWorkshopAvailable && (
            <button
              onClick={() => setShowStageEditor(true)}
              className="btn-iron px-2.5 py-2 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <MapIcon className="w-3.5 h-3.5 text-[#d4af37]" />
              <span>工坊</span>
            </button>
          )}
          <button
            onClick={() => setShowFeats(true)}
            className={`btn-iron px-2.5 py-2 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer ${
              claimableFeats > 0 ? 'border-[#fbbf24] text-[#fef08a]' : ''
            }`}
            title="查看军团战功并领取里程碑奖赏"
          >
            <Trophy className="w-3.5 h-3.5 text-[#fbbf24]" />
            <span>战功{claimableFeats > 0 ? `(${claimableFeats})` : ''}</span>
          </button>
          <button
            onClick={() => setShowCodex(true)}
            className="btn-iron px-2.5 py-2 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#d4af37]" />
            <span>典籍</span>
          </button>
          <button
            onClick={() => setShowSystemMenu(true)}
            className="btn-iron px-2.5 py-2 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-[#d4af37]" />
            <span>系统</span>
          </button>
        </div>
      </header>

      {/* Main SRPG Chapter War-Room Content */}
      <main className="flex-1 overflow-y-auto p-5 flex flex-col items-center justify-center gap-5 bg-gradient-to-b from-[#120f0c] via-[#0e0b09] to-[#090807]">
        {/* 6-Chapter Grand Progress Bar OR Endless Abyss Depth Banner */}
        {isEndless ? (
          <div className="w-[1060px] max-w-full rounded-lg border border-[#c084fc]/60 bg-gradient-to-r from-[#241236] via-[#341645] to-[#1f102b] px-5 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg">
            <div>
              <div className="text-[10px] font-display tracking-[0.25em] text-[#d8b4fe]">
                ENDLESS ABYSS DEPTH · 层数 {chapterCampaign.chapter - TOTAL_CAMPAIGN_ACTS}（第 {chapterCampaign.chapter} 幕）
              </div>
              <div className="text-sm font-bold text-[#fae8ff] mt-0.5">
                无尽深渊远征进行中 · 敌军将持续成长至三阶 Lv.60 与 9 人满编，检验终极铁誓军团！
              </div>
            </div>
            <div className="text-xs px-3 py-1 rounded bg-black/40 border border-[#c084fc]/45 text-[#e9d5ff]">
              当前可封最高官职：{highestUnlockedRank.name}（限 {highestUnlockedRank.maxMembers} 人）
            </div>
          </div>
        ) : (
          <div className="w-[1060px] max-w-full grid grid-cols-3 sm:grid-cols-6 gap-1.5">
            {Array.from({ length: TOTAL_CAMPAIGN_ACTS }, (_, idx) => {
              const ch = idx + 1;
              const meta = CHAPTER_METADATA[ch];
              const isPast = ch < chapterCampaign.chapter;
              const isCurr = ch === chapterCampaign.chapter;
              return (
                <div
                  key={ch}
                  className={`px-2.5 py-1.5 rounded border text-center transition ${
                    isCurr
                      ? 'bg-[#362615] border-[#fbbf24] text-[#fde68a] shadow-lg'
                      : isPast
                      ? 'bg-[#172b1e] border-[#4ade80]/50 text-[#86efac]'
                      : 'bg-black/40 border-[#8e7447]/25 text-[#7a6d59]'
                  }`}
                >
                  <div className="text-[9px] font-display tracking-wider">CHAPTER {ch}</div>
                  <div className="text-[11px] font-bold truncate mt-0.5">
                    {meta?.name.split('·')[1]?.trim() ?? `第${ch}章`}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 9-Step Chapter March Timeline */}
        <div className="panel-parchment rounded-lg p-6 w-[1060px] max-w-full shadow-2xl">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[11px] uppercase tracking-[0.25em] text-[#d4af37] font-display">
                CHAPTER MARCH TIMELINE · 固定剧情战线
              </div>
              <h2 className="text-lg font-bold text-[#f7ecd5]">
                本章作战流程（小战×2 → 整备 → 精英战 → 祭坛 → 奇遇 → 小战×2 → 总整备 → 大型剧情战）
              </h2>
            </div>
            <div className="text-xs text-[#cbbda4]">
              进度：第 <strong className="text-[#fbbf24]">{chapterCampaign.currentStepIndex + 1}</strong> /{' '}
              {chapterCampaign.steps.length} 阶段
            </div>
          </div>

          {/* Connected Step Nodes */}
          <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2 relative">
            {chapterCampaign.steps.map((step, idx) => {
              const meta = STEP_META[step.type];
              const isCurr = idx === chapterCampaign.currentStepIndex && !step.cleared;
              const isDone = step.cleared;
              return (
                <div
                  key={step.id}
                  className={`rounded-lg border p-2.5 flex flex-col items-center text-center transition relative ${
                    isCurr
                      ? 'bg-[#3d2914] border-[#fbbf24] ring-2 ring-[#fbbf24]/50 scale-[1.03] z-10'
                      : isDone
                      ? 'bg-[#16271d]/80 border-[#4ade80]/45 opacity-80'
                      : 'bg-black/40 border-[#8e7447]/25 opacity-60'
                  }`}
                >
                  <div className="text-[9px] font-display text-[#a8997e] mb-1">
                    STEP {idx + 1}
                  </div>
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center border mb-1.5"
                    style={{
                      backgroundColor: isDone ? '#144528' : meta.bg,
                      borderColor: isCurr ? '#fbbf24' : isDone ? '#4ade80' : '#8e7447',
                    }}
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-5 h-5 text-[#4ade80]" />
                    ) : (
                      meta.icon
                    )}
                  </div>
                  <div
                    className="text-[11px] font-bold leading-tight"
                    style={{ color: isCurr ? '#fde68a' : meta.color }}
                  >
                    {meta.badge}
                  </div>
                  <div className="text-[10px] text-[#a8997e] mt-0.5 line-clamp-2 leading-tight">
                    {step.title.includes('·') ? step.title.split('·')[1].trim() : step.title}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Active Step Mission Briefing Card */}
          {activeStep && (
            <div className="mt-6 pt-5 border-t border-[#b99b63]/30 flex flex-col lg:flex-row items-stretch justify-between gap-5">
              <div className="flex-1 space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded bg-[#4a2b12] border border-[#fbbf24]/60 text-xs font-bold text-[#fde047]">
                    当前阶段 · STEP {activeStep.index + 1}
                  </span>
                  <span className="text-xs text-[#a8997e]">
                    {STEP_META[activeStep.type].badge}
                  </span>
                  {(activeStep.type === 'skirmish' ||
                    activeStep.type === 'elite' ||
                    activeStep.type === 'story_battle') && (
                    <span className="px-2 py-0.5 rounded bg-[#162d47] border border-[#60a5fa]/50 text-xs text-[#93c5fd] font-semibold">
                      全军出战：{activeSquadCount} 支战团
                    </span>
                  )}
                </div>

                <h3 className="text-2xl font-bold text-[#f7ecd5]">{activeStep.title}</h3>
                <p className="text-sm text-[#cbbda4] leading-relaxed">{activeStep.subtitle}</p>

                {activeStep.affixes && activeStep.affixes.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {activeStep.affixes.map((aff) => {
                      const info = ELITE_AFFIX_METADATA[aff];
                      return (
                        <span
                          key={aff}
                          className="px-2.5 py-1 rounded bg-[#3b1515] border border-[#ef4444]/60 text-xs text-[#fecaca]"
                        >
                          <strong style={{ color: info.color }}>【{info.name}】</strong>{' '}
                          {info.description}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Action Buttons for Active Step */}
              <div className="flex flex-col justify-center gap-2.5 min-w-[260px]">
                {activeStep.type === 'interlude_choice' ? (
                  <>
                    <button
                      onClick={() => enterCurrentChapterStep('camp')}
                      className="btn-gold px-5 py-3 rounded text-sm font-bold flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Flame className="w-4 h-4" />
                        前往篝火营地（全军回血 / 特训 +160 XP）
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => enterCurrentChapterStep('merchant')}
                      className="btn-iron border-[#fbbf24]/60 px-5 py-3 rounded text-sm font-bold text-[#fde68a] flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <ShoppingBag className="w-4 h-4 text-[#fbbf24]" />
                        前往黑市商会（募兵 / 3 件稀有遗物）
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => enterCurrentChapterStep()}
                    className="btn-gold px-7 py-4 rounded text-base font-bold flex items-center justify-center gap-2 shadow-xl cursor-pointer"
                  >
                    {activeStep.type === 'story_battle' ? (
                      <>
                        <Crown className="w-5 h-5" />
                        <span>开启本章剧情决战</span>
                      </>
                    ) : activeStep.type === 'elite' ? (
                      <>
                        <Skull className="w-5 h-5" />
                        <span>挑战精锐战场</span>
                      </>
                    ) : activeStep.type === 'skirmish' ? (
                      <>
                        <Swords className="w-5 h-5" />
                        <span>出征部署战场</span>
                      </>
                    ) : activeStep.type === 'shrine' ? (
                      <>
                        <Sparkles className="w-5 h-5" />
                        <span>参拜铁誓祭坛</span>
                      </>
                    ) : (
                      <>
                        <Flame className="w-5 h-5" />
                        <span>进入决战前总整备</span>
                      </>
                    )}
                    <ArrowRight className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Protagonist Captains Quick Roster Strip */}
        <div className="panel-stone rounded-lg px-5 py-3.5 w-[1060px] max-w-full flex items-center justify-between gap-4">
          <div className="text-xs text-[#b39864] shrink-0">
            <div className="font-bold text-[#fde68a]">铁誓主角团 ({protagonists.length}/8)</div>
            <div className="text-[10px] text-[#9b8d75]">仅主角可任队长建队</div>
          </div>
          <div className="flex items-center gap-2.5 overflow-x-auto py-0.5 flex-1">
            {protagonists.map((u) => (
              <div
                key={u.id}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded bg-black/45 border border-[#8e7447]/35 shrink-0"
              >
                <img
                  src={getPortraitDataUrlSync(u.classId)}
                  alt={u.name}
                  className="w-7 h-10 object-contain rounded bg-black/50"
                />
                <div className="text-[11px] leading-tight">
                  <div className="font-bold text-[#f6ebd4]">{u.name}</div>
                  <div className="text-[10px] text-[#d4af37]">Lv.{u.level}</div>
                </div>
              </div>
            ))}
          </div>
          <button
            onClick={() => setShowBarracks(true)}
            className="btn-iron px-3.5 py-2 rounded text-xs font-semibold shrink-0 cursor-pointer"
          >
            调整编队 / 转职 →
          </button>
        </div>
      </main>
    </div>
  );
};
