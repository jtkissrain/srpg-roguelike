import React from 'react';
import {
  BookOpen,
  Coins,
  Crown,
  Flame,
  Home,
  Map as MapIcon,
  Settings,
  Shield,
  ShoppingBag,
  Skull,
  Sparkles,
  Swords,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { CampaignNode, CampaignNodeType } from '../engine/types';
import { DIFFICULTY_CONFIGS } from '../engine/campaignGenerator';
import { relicRegistry } from '../engine/registries';
import { useGameStore } from '../store/gameStore';
import { RELIC_RARITY_STYLES } from './relicStyles';

const NODE_STYLE: Record<
  CampaignNodeType,
  { label: string; color: string; bg: string; icon: React.ReactNode }
> = {
  skirmish: {
    label: '遭遇战',
    color: '#e5dcc8',
    bg: '#2b241d',
    icon: <Swords className="w-5 h-5 text-[#e5c174]" />,
  },
  elite: {
    label: '精锐强敌',
    color: '#fca5a5',
    bg: '#451717',
    icon: <Skull className="w-5 h-5 text-[#f87171]" />,
  },
  camp: {
    label: '篝火营地',
    color: '#86efac',
    bg: '#193524',
    icon: <Flame className="w-5 h-5 text-[#fb923c]" />,
  },
  merchant: {
    label: '黑市商会',
    color: '#fde68a',
    bg: '#3f2e15',
    icon: <ShoppingBag className="w-5 h-5 text-[#fbbf24]" />,
  },
  shrine: {
    label: '铁誓祭坛',
    color: '#c4b5fd',
    bg: '#2c1d45',
    icon: <Sparkles className="w-5 h-5 text-[#c084fc]" />,
  },
  boss: {
    label: '关隘统帅',
    color: '#fde047',
    bg: '#5c1216',
    icon: <Crown className="w-6 h-6 text-[#fbbf24]" />,
  },
};

export const CampaignMapView: React.FC = () => {
  const campaignMap = useGameStore((s) => s.campaignMap);
  const difficulty = useGameStore((s) => s.difficulty);
  const audioMuted = useGameStore((s) => s.audioMuted);
  const gold = useGameStore((s) => s.gold);
  const globalLeadershipBonus = useGameStore((s) => s.globalLeadershipBonus ?? 0);
  const relicIds = useGameStore((s) => s.relicIds);
  const squads = useGameStore((s) => s.squads);
  const units = useGameStore((s) => s.units);
  const runSeed = useGameStore((s) => s.runSeed);

  const enterCampaignNode = useGameStore((s) => s.enterCampaignNode);
  const setAudioConfig = useGameStore((s) => s.setAudioConfig);
  const setShowPrologueModal = useGameStore((s) => s.setShowPrologueModal);
  const setShowBarracks = useGameStore((s) => s.setShowBarracks);
  const setShowCodex = useGameStore((s) => s.setShowCodex);
  const setShowStageEditor = useGameStore((s) => s.setShowStageEditor);
  const setShowSystemMenu = useGameStore((s) => s.setShowSystemMenu);
  const returnToTitle = useGameStore((s) => s.returnToTitle);

  if (!campaignMap) return null;

  const currentNode = campaignMap.currentNodeId
    ? campaignMap.nodes.find((n) => n.id === campaignMap.currentNodeId) ?? null
    : null;

  const isReachable = (node: CampaignNode): boolean => {
    if (!currentNode) return node.layer === 0;
    return currentNode.connections.includes(node.id);
  };

  // Layout coordinates inside 1000 x 560 SVG/Canvas coordinate space
  const totalLayers = 7; // 0..6
  const getNodeXY = (node: CampaignNode) => {
    const x = 95 + (node.layer / (totalLayers - 1)) * 810;
    const y = 105 + (node.lane / 3) * 350;
    return { x, y };
  };

  const nodeMap = new Map(campaignMap.nodes.map((n) => [n.id, n]));

  return (
    <div className="h-full w-full flex flex-col bg-[#0c0a09]">
      {/* Top Medieval War Room Bar */}
      <header className="px-6 py-3.5 panel-stone border-x-0 border-t-0 flex items-center justify-between gap-4 z-10">
        <div className="flex items-center gap-4">
          <button
            onClick={returnToTitle}
            className="btn-iron px-3 py-2 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            title="保存并返回主菜单"
          >
            <Home className="w-4 h-4 text-[#d4af37]" />
            <span>主菜单</span>
          </button>
          <div>
            <div className="text-[11px] uppercase tracking-[0.22em] text-[#b39864] font-display">
              CAMPAIGN WAR MAP · {DIFFICULTY_CONFIGS[difficulty].name} · SEED #{runSeed}
            </div>
            <h1 className="text-xl font-bold text-[#f6ebd4]">{campaignMap.actName}</h1>
          </div>
        </div>

        {/* Owned Relics Bar (Common = Green, Rare = Blue, Legendary = Purple) */}
        <div className="hidden xl:flex items-center gap-2 max-w-[420px] overflow-x-auto py-1">
          {relicIds.map((rId) => {
            const relic = relicRegistry.get(rId);
            if (!relic) return null;
            const style = RELIC_RARITY_STYLES[relic.rarity];
            return (
              <div
                key={rId}
                title={`[${style.shortLabel}] ${relic.name}：${relic.description}`}
                className={`px-2.5 py-1 rounded border text-xs flex items-center gap-1.5 shrink-0 ${style.bgClass} ${style.borderClass} ${style.textClass}`}
              >
                <Shield className="w-3.5 h-3.5" style={{ color: style.iconColor }} />
                <span>{relic.name}</span>
              </div>
            );
          })}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <div
            className="hidden md:flex panel-stone px-3 py-2 rounded items-center gap-1.5 text-xs font-semibold text-[#38bdf8]"
            title="全局统御奖励：自动叠加在所有现有与未来新建的小队上限上"
          >
            <span>全局统御 +{globalLeadershipBonus}</span>
          </div>
          <div className="panel-stone px-3.5 py-2 rounded flex items-center gap-2 text-sm font-bold text-[#fbbf24]">
            <Coins className="w-4 h-4" />
            <span>{gold} G</span>
          </div>
          <button
            onClick={() => setShowBarracks(true)}
            className="btn-gold px-4 py-2 rounded text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Users className="w-4 h-4" />
            <span>编队整备 ({squads.length}队 / {Object.keys(units).length}人)</span>
          </button>
          <button
            onClick={() => setShowPrologueModal(true)}
            className="btn-iron px-2.5 py-2 rounded text-xs font-semibold cursor-pointer"
            title="重温序章剧情"
          >
            序章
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
          <button
            onClick={() => setShowStageEditor(true)}
            className="btn-iron px-3 py-2 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            title="铁誓永久数据工坊（关卡/角色/职业/技能）"
          >
            <MapIcon className="w-4 h-4 text-[#d4af37]" />
            <span>数据工坊</span>
          </button>
          <button
            onClick={() => setShowCodex(true)}
            className="btn-iron px-3.5 py-2 rounded text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-[#d4af37]" />
            <span>典籍</span>
          </button>
          <button
            onClick={() => setShowSystemMenu(true)}
            className="btn-iron px-3.5 py-2 rounded text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
            title="系统菜单 (Esc)"
          >
            <Settings className="w-4 h-4 text-[#d4af37]" />
            <span>系统</span>
          </button>
        </div>
      </header>

      {/* Main Slay-the-Spire Branching War Map */}
      <main className="flex-1 relative overflow-auto flex items-center justify-center p-6">
        <div
          className="relative w-[1000px] h-[560px] shrink-0 rounded-lg panel-parchment overflow-hidden"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, rgba(188,150,86,0.09), transparent 50%), radial-gradient(circle at 80% 80%, rgba(140,34,34,0.12), transparent 55%)',
          }}
        >
          {/* Decorative Compass Rose & Parchment Grid */}
          <div className="absolute top-4 left-5 text-xs text-[#a5957b] flex items-center gap-4">
            <span>选择高亮闪烁的战略节点推进远征 →</span>
          </div>

          {/* SVG Branching Paths */}
          <svg
            viewBox="0 0 1000 560"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            {campaignMap.nodes.map((node) => {
              const from = getNodeXY(node);
              return node.connections.map((targetId) => {
                const target = nodeMap.get(targetId);
                if (!target) return null;
                const to = getNodeXY(target);
                const isActiveEdge =
                  currentNode?.id === node.id ||
                  (node.cleared && target.cleared);
                return (
                  <path
                    key={`${node.id}->${targetId}`}
                    d={`M ${from.x} ${from.y} C ${(from.x + to.x) / 2} ${from.y}, ${(from.x + to.x) / 2} ${to.y}, ${to.x} ${to.y}`}
                    fill="none"
                    stroke={isActiveEdge ? '#d4af37' : '#6c5c43'}
                    strokeWidth={isActiveEdge ? 3 : 2}
                    strokeDasharray={isActiveEdge ? undefined : '6 5'}
                    opacity={isActiveEdge ? 0.9 : 0.45}
                  />
                );
              });
            })}
          </svg>

          {/* Interactive Campaign Nodes */}
          {campaignMap.nodes.map((node) => {
            const { x, y } = getNodeXY(node);
            const style = NODE_STYLE[node.type];
            const reachable = isReachable(node);
            const isCurrent = currentNode?.id === node.id;

            return (
              <button
                key={node.id}
                disabled={!reachable}
                onClick={() => enterCampaignNode(node.id)}
                style={{
                  left: `${x}px`,
                  top: `${y}px`,
                  backgroundColor: style.bg,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group transition-all duration-200 rounded-full ${
                  reachable
                    ? 'cursor-pointer scale-105'
                    : 'cursor-default'
                }`}
              >
                <div
                  className={`flex items-center justify-center rounded-full border-2 transition-all ${
                    node.type === 'boss' ? 'w-16 h-16' : 'w-12 h-12'
                  } ${
                    reachable
                      ? 'border-[#fbbf24] shadow-[0_0_22px_rgba(251,191,36,0.58)] group-hover:scale-110'
                      : node.cleared
                      ? 'border-[#4ade80]/70 opacity-75'
                      : isCurrent
                      ? 'border-[#38bdf8]'
                      : 'border-[#6f614a]/60 opacity-50'
                  }`}
                >
                  {style.icon}
                </div>

                {/* Label pill beneath node */}
                <div
                  className={`mt-1.5 px-2 py-0.5 rounded text-[11px] whitespace-nowrap border ${
                    reachable
                      ? 'bg-[#1c1610]/95 border-[#d4af37]/70 text-[#fff1d0] font-semibold'
                      : 'bg-black/65 border-transparent text-[#9d8f78]'
                  }`}
                >
                  {node.cleared ? '✓ ' : ''}
                  {style.label}
                </div>
                <div className="text-[10px] text-[#857864] whitespace-nowrap">
                  {node.title}
                </div>
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
};
