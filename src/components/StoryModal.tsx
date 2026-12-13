import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, ScrollText, X } from 'lucide-react';
import { PROLOGUE_STORY } from '../data/story/campaignStory';
import { getPortraitDataUrlSync } from '../pixi/textureLoader';
import { useGameStore } from '../store/gameStore';

export const PrologueModal: React.FC = () => {
  const setShowPrologueModal = useGameStore((s) => s.setShowPrologueModal);
  const [beatIdx, setBeatIdx] = useState(0);

  const beats = PROLOGUE_STORY.beats;
  const current = beats[beatIdx] ?? beats[0];
  const isLast = beatIdx >= beats.length - 1;

  const handleClose = () => {
    setShowPrologueModal(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-[3px] p-4"
      onClick={handleClose}
    >
      <div
        className="panel-parchment rounded-lg w-[820px] max-w-[96vw] overflow-hidden shadow-2xl border border-[#d4af37]/50"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Banner */}
        <div className="px-6 py-4 bg-black/45 border-b border-[#b99b63]/35 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ScrollText className="w-5 h-5 text-[#fbbf24]" />
            <div>
              <div className="text-[11px] uppercase tracking-[0.24em] text-[#d4af37] font-display">
                PROLOGUE · IRON OATH CHRONICLE
              </div>
              <h2 className="text-xl font-bold text-[#f7ecd5]">{PROLOGUE_STORY.title}</h2>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="btn-iron px-3 py-1.5 rounded text-xs flex items-center gap-1 cursor-pointer"
          >
            <span>跳过序章</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Story Stage */}
        <div className="p-6 md:p-8 min-h-[290px] flex flex-col md:flex-row items-center gap-6 bg-gradient-to-b from-[#17120e] to-[#0f0c0a]">
          {current.classId ? (
            <div className="w-[156px] h-[234px] shrink-0 rounded-md overflow-hidden border border-[#d4af37]/45 bg-black/55 shadow-xl flex items-center justify-center">
              <img
                src={getPortraitDataUrlSync(current.classId, 'player')}
                alt={current.speakerName}
                className="w-full h-full object-contain"
              />
            </div>
          ) : (
            <div className="w-[156px] h-[234px] shrink-0 rounded-md border border-[#8e7447]/45 bg-[#1e1512] flex flex-col items-center justify-center text-center p-4">
              <BookOpen className="w-10 h-10 text-[#d4af37] mb-3 opacity-80" />
              <div className="text-xs font-display tracking-widest text-[#d4af37]">BLOOD MOON</div>
              <div className="text-[11px] text-[#a8997e] mt-1">{PROLOGUE_STORY.subtitle}</div>
            </div>
          )}

          <div className="flex-1 flex flex-col justify-between self-stretch">
            <div>
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <span className="text-xl font-bold text-[#fde68a]">{current.speakerName}</span>
                {current.speakerTitle && (
                  <span className="text-xs px-2 py-0.5 rounded bg-[#3a2a16] border border-[#c8a45c]/40 text-[#e6c989]">
                    {current.speakerTitle}
                  </span>
                )}
              </div>
              <p className="mt-4 text-base leading-8 text-[#efe4ce] tracking-wide">
                {current.text}
              </p>
            </div>

            <div className="mt-6 pt-3 border-t border-[#b99b63]/20 text-xs text-[#a8997e]">
              提示：开局由 <span className="text-[#fde68a] font-semibold">石明月、叶知秋、慕容雪、林清秋</span> 4 人分编 2 队突围；前 4 次战斗胜利将依次迎回失散的其余 4 位主角团同袍！
            </div>
          </div>
        </div>

        {/* Footer Controls */}
        <div className="px-6 py-4 bg-black/40 border-t border-[#b99b63]/30 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {beats.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setBeatIdx(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === beatIdx ? 'w-7 bg-[#fbbf24]' : 'w-2 bg-[#6d5d47] hover:bg-[#a68f6d]'
                }`}
                aria-label={`Beat ${idx + 1}`}
              />
            ))}
            <span className="ml-2 text-xs text-[#a8997e]">
              {beatIdx + 1} / {beats.length}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {beatIdx > 0 && (
              <button
                onClick={() => setBeatIdx((i) => Math.max(0, i - 1))}
                className="btn-iron px-4 py-2 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>上一页</span>
              </button>
            )}
            {isLast ? (
              <button
                onClick={handleClose}
                className="btn-gold px-6 py-2 rounded text-sm font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <span>拔剑出征</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={() => setBeatIdx((i) => Math.min(beats.length - 1, i + 1))}
                className="btn-gold px-5 py-2 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <span>继续阅读</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
