import React, { useEffect, useRef, useState } from 'react';
import { Application } from 'pixi.js';
import { FastForward, Settings, SkipForward, Swords } from 'lucide-react';
import type { BattleResult } from '../engine/types';
import { BattleStageScene } from './BattleStageScene';
import { useGameStore } from '../store/gameStore';

interface BattleStageCanvasProps {
  result: BattleResult;
  onFinish: () => void;
}

export const BattleStageCanvas: React.FC<BattleStageCanvasProps> = ({
  result,
  onFinish,
}) => {
  const setShowSystemMenu = useGameStore((s) => s.setShowSystemMenu);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<BattleStageScene | null>(null);

  const [speed, setSpeed] = useState<1 | 2>(1);
  const [banner, setBanner] = useState<{
    title: string;
    subtitle: string;
    color: string;
  } | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [playbackDone, setPlaybackDone] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    // Reset HUD states cleanly for every battle result
    setBanner(null);
    setLogs([]);
    setPlaybackDone(false);

    let cancelled = false;
    let initialized = false;
    let localScene: BattleStageScene | null = null;
    const app = new Application();

    void (async () => {
      await app.init({
        resizeTo: host,
        antialias: true,
        backgroundColor: 0x0b0a09,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true,
      });
      initialized = true;

      if (cancelled) {
        // CRITICAL: releaseGlobalResources: false preserves the TacticalMap PixiJS renderer!
        app.destroy({ removeView: true, releaseGlobalResources: false }, { children: true });
        return;
      }

      host.appendChild(app.canvas);

      const scene = new BattleStageScene(app, result, {
        onBannerChange: (b) => {
          if (!cancelled) setBanner(b);
        },
        onLogLine: (line) => {
          if (!cancelled) setLogs((prev) => [...prev.slice(-7), line]);
        },
        onPlaybackComplete: () => {
          if (!cancelled) setPlaybackDone(true);
        },
      });
      scene.setSpeed(speed);
      localScene = scene;
      sceneRef.current = scene;
    })();

    return () => {
      cancelled = true;
      if (localScene) {
        localScene.destroy();
        if (sceneRef.current === localScene) {
          sceneRef.current = null;
        }
        localScene = null;
      }
      if (initialized) {
        app.destroy({ removeView: true, releaseGlobalResources: false }, { children: true });
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  useEffect(() => {
    sceneRef.current?.setSpeed(speed);
  }, [speed]);

  const toggleSpeed = () => {
    setSpeed((prev) => (prev === 1 ? 2 : 1));
  };

  const handleSkip = () => {
    sceneRef.current?.skipToEnd();
    setPlaybackDone(true);
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#080706]">
      {/* Top Cinematic Skill Banner & Controls */}
      <div className="absolute top-0 left-0 right-0 z-20 flex items-start justify-between px-6 py-4 pointer-events-none">
        <div className="panel-stone px-4 py-2 rounded pointer-events-auto flex items-center gap-2.5">
          <Swords className="w-4 h-4 text-[#d4af37]" />
          <div>
            <div className="text-xs text-[#a8997e] uppercase tracking-wider font-display">
              SQUAD CLASH THEATER
            </div>
            <div className="text-sm font-semibold text-[#f3e7cf]">
              圣兽式 3×3 自动战阵演出
            </div>
          </div>
        </div>

        {/* Center Active Skill / Turn Callout */}
        {banner && (
          <div
            className="panel-parchment px-8 py-2.5 rounded text-center border-2 transition-all duration-150"
            style={{ borderColor: banner.color }}
          >
            <div
              className="text-lg font-bold tracking-wide"
              style={{ color: banner.color }}
            >
              {banner.title}
            </div>
            <div className="text-xs text-[#c7b99e] mt-0.5">{banner.subtitle}</div>
          </div>
        )}

        {/* Speed, Skip & System Menu Controls */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={toggleSpeed}
            className="btn-iron px-3.5 py-2 rounded text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <FastForward className="w-4 h-4 text-[#d4af37]" />
            <span>{speed}x 倍速</span>
          </button>
          <button
            onClick={handleSkip}
            className="btn-crimson px-3.5 py-2 rounded text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
            <span>跳过演出</span>
          </button>
          <button
            onClick={() => setShowSystemMenu(true)}
            className="btn-iron p-2 rounded cursor-pointer"
            title="系统菜单 (Esc)"
          >
            <Settings className="w-4 h-4 text-[#d4af37]" />
          </button>
        </div>
      </div>

      {/* Main PixiJS Stage Canvas */}
      <div ref={hostRef} className="flex-1 w-full h-full relative" />

      {/* Bottom Live Combat Chronicle Strip */}
      <div className="absolute bottom-4 left-6 z-20 w-[420px] max-w-[46vw] panel-stone rounded px-3.5 py-2.5 pointer-events-none">
        <div className="text-[11px] uppercase tracking-widest text-[#b39864] font-display mb-1">
          Battle Chronicle · 战况实录
        </div>
        <div className="space-y-0.5 text-xs text-[#dfd4be] max-h-24 overflow-hidden">
          {logs.length === 0 ? (
            <div className="text-[#8d806b]">双方小队正在列阵接战...</div>
          ) : (
            logs.slice(-4).map((line, i) => (
              <div key={i} className="truncate">
                {line}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Battle End Result Overlay */}
      {playbackDone && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/65 backdrop-blur-[2px]">
          <div className="panel-parchment rounded-lg p-7 w-[480px] max-w-[92vw] text-center border-[#d4af37]/70">
            <div className="text-xs uppercase tracking-[0.25em] text-[#b99b63] font-display">
              ENGAGEMENT RESOLVED
            </div>
            <h2
              className={`text-3xl font-bold mt-2 mb-1 ${
                result.winner === 'player'
                  ? 'text-[#f6d57a]'
                  : result.winner === 'enemy'
                  ? 'text-[#ef4444]'
                  : 'text-[#d6cbb5]'
              }`}
            >
              {result.winner === 'player'
                ? '战阵告捷'
                : result.winner === 'enemy'
                ? '交锋失利'
                : '势均力敌'}
            </h2>
            <p className="text-xs text-[#a99b82] mb-5">
              本场小队交锋结果已同步至战棋大地图
            </p>

            <div className="grid grid-cols-2 gap-3 mb-5 text-sm">
              <div className="panel-stone rounded p-3">
                <div className="text-xs text-[#9e9079]">进攻方累计伤害</div>
                <div className="text-2xl font-display font-bold text-[#fbbf24] mt-1">
                  {result.attackerTotalDamage}
                </div>
                <div className="text-xs text-[#c7b99e] mt-1">
                  阵亡人数：{result.attackerCasualties}
                </div>
              </div>
              <div className="panel-stone rounded p-3">
                <div className="text-xs text-[#9e9079]">防守方累计伤害</div>
                <div className="text-2xl font-display font-bold text-[#f87171] mt-1">
                  {result.defenderTotalDamage}
                </div>
                <div className="text-xs text-[#c7b99e] mt-1">
                  阵亡人数：{result.defenderCasualties}
                </div>
              </div>
            </div>

            <div className="text-xs text-[#7dd3fc] mb-5">
              参战成员获得 +{result.xpEarned} 实战经验值
            </div>

            <button
              onClick={onFinish}
              className="btn-gold w-full py-3 rounded font-bold tracking-wider text-base cursor-pointer"
            >
              返回战棋大地图
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
