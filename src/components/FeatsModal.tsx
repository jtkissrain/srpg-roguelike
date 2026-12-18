import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Coins, Gift, Sparkles, Trophy, X } from 'lucide-react';
import type { FeatDef } from '../engine/types';
import { ALL_FEATS, evaluateFeatProgress } from '../data/achievements';
import { useGameStore } from '../store/gameStore';

type CatFilter = 'all' | FeatDef['category'];

const CAT_LABELS: Record<CatFilter, string> = {
  all: '全部战功',
  combat: '征战杀敌',
  army: '建军封官',
  exploration: '探索锻造',
  endless: '无尽深渊',
};

export const FeatsModal: React.FC = () => {
  const act = useGameStore((s) => s.act);
  const isEndlessMode = useGameStore((s) => s.isEndlessMode);
  const units = useGameStore((s) => s.units);
  const squads = useGameStore((s) => s.squads);
  const relicIds = useGameStore((s) => s.relicIds);
  const equipmentInventory = useGameStore((s) => s.equipmentInventory);
  const runStats = useGameStore((s) => s.runStats);
  const claimedFeatIds = useGameStore((s) => s.claimedFeatIds);
  const claimFeatReward = useGameStore((s) => s.claimFeatReward);
  const setShowFeats = useGameStore((s) => s.setShowFeats);

  const [cat, setCat] = useState<CatFilter>('all');

  const evaluated = useMemo(() => {
    const ctx = {
      act,
      isEndlessMode,
      units,
      squads,
      relicIds,
      equipmentInventory,
      runStats,
    };
    return ALL_FEATS.map((feat) => ({
      feat,
      progress: evaluateFeatProgress(feat, ctx),
      claimed: claimedFeatIds.includes(feat.id),
    }));
  }, [act, isEndlessMode, units, squads, relicIds, equipmentInventory, runStats, claimedFeatIds]);

  const claimableCount = evaluated.filter((e) => e.progress.completed && !e.claimed).length;
  const completedCount = evaluated.filter((e) => e.progress.completed).length;

  const visible = evaluated
    .filter((e) => cat === 'all' || e.feat.category === cat)
    .sort((a, b) => {
      const rank = (x: typeof a) => (x.progress.completed && !x.claimed ? 0 : x.claimed ? 2 : 1);
      return rank(a) - rank(b);
    });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 backdrop-blur-[2px] p-4"
      onClick={() => setShowFeats(false)}
    >
      <div
        className="panel-parchment rounded-lg w-[980px] max-w-[96vw] h-[86vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-6 py-4 border-b border-[#b99b63]/30 bg-black/35 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Trophy className="w-6 h-6 text-[#fbbf24]" />
            <div>
              <h2 className="text-lg font-bold text-[#f6ebd4] flex items-center gap-2">
                <span>铁誓军团战功与里程碑</span>
                <span className="text-xs px-2 py-0.5 rounded bg-[#2c2216] border border-[#b99b63]/45 text-[#fde68a]">
                  已完成 {completedCount} / {ALL_FEATS.length}
                </span>
                {claimableCount > 0 && (
                  <span className="text-xs px-2 py-0.5 rounded bg-[#4c3410] border border-[#fbbf24] text-[#fef08a] font-bold">
                    ✨ {claimableCount} 项可领奖
                  </span>
                )}
              </h2>
              <p className="text-xs text-[#a8997e]">
                完成各类征战、封官、探索与锻造挑战，随时领取金币、实战经验与稀有/传说神兵奖赏！
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowFeats(false)}
            className="btn-iron p-2 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="shrink-0 px-6 py-2.5 border-b border-[#b99b63]/20 bg-black/20 flex flex-wrap gap-2">
          {(['all', 'combat', 'army', 'exploration', 'endless'] as CatFilter[]).map((k) => (
            <button
              key={k}
              onClick={() => setCat(k)}
              className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                cat === k ? 'btn-gold' : 'btn-iron'
              }`}
            >
              {CAT_LABELS[k]}
            </button>
          ))}
        </div>

        {/* Feats List */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
          {visible.map(({ feat, progress, claimed }) => {
            const pct = Math.min(100, Math.round((progress.current / Math.max(1, progress.target)) * 100));
            const canClaim = progress.completed && !claimed;
            return (
              <div
                key={feat.id}
                className={`panel-stone rounded-lg p-4 flex flex-col justify-between gap-3 border ${
                  canClaim
                    ? 'border-[#fbbf24] shadow-[0_0_18px_rgba(251,191,36,0.22)]'
                    : claimed
                    ? 'border-[#4ade80]/40 opacity-80'
                    : 'border-[#8e7447]/35'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-sm text-[#f6ebd4] flex items-center gap-1.5">
                      {claimed ? (
                        <CheckCircle2 className="w-4 h-4 text-[#4ade80] shrink-0" />
                      ) : canClaim ? (
                        <Sparkles className="w-4 h-4 text-[#fbbf24] shrink-0" />
                      ) : (
                        <Award className="w-4 h-4 text-[#9b8d75] shrink-0" />
                      )}
                      <span>{feat.title}</span>
                    </div>
                    <span className="text-[11px] font-mono text-[#93c5fd] shrink-0">
                      {progress.current} / {progress.target}
                    </span>
                  </div>
                  <p className="text-xs text-[#cbbda4] mt-1">{feat.description}</p>
                  <div className="w-full h-1.5 bg-black/60 rounded overflow-hidden mt-2">
                    <div
                      className={`h-full ${
                        progress.completed ? 'bg-[#fbbf24]' : 'bg-[#38bdf8]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
                  <div className="flex items-center gap-2 flex-wrap text-[11px]">
                    <span className="text-[#fbbf24] font-semibold flex items-center gap-0.5">
                      <Coins className="w-3 h-3" />+{feat.rewardGold} G
                    </span>
                    {feat.rewardXp && (
                      <span className="text-[#7dd3fc]">全军 +{feat.rewardXp} XP</span>
                    )}
                    {feat.rewardEquipmentRarity && (
                      <span
                        className={
                          feat.rewardEquipmentRarity === 'legendary'
                            ? 'text-[#c084fc] font-bold'
                            : 'text-[#60a5fa] font-semibold'
                        }
                      >
                        +{feat.rewardEquipmentRarity === 'legendary' ? '传说军械' : '稀有军械'}
                      </span>
                    )}
                  </div>

                  {claimed ? (
                    <span className="text-[11px] text-[#4ade80] font-semibold shrink-0">
                      已领取
                    </span>
                  ) : canClaim ? (
                    <button
                      onClick={() => claimFeatReward(feat.id)}
                      className="btn-gold px-3 py-1 rounded text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      领取奖赏
                    </button>
                  ) : (
                    <span className="text-[11px] text-[#8a7c66] shrink-0">进行中</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
