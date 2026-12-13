import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Clock,
  Info,
  Settings,
  Shield,
  Swords,
  Users,
} from 'lucide-react';
import type { GridCol, GridRow } from '../engine/types';
import {
  getAttackableEnemyIds,
  getReachableTiles,
} from '../engine/tacticalEngine';
import { forecastSquadBattle } from '../engine/combatSimulator';
import {
  getSquadHpSummary,
  getSquadLeadershipStatus,
  getSquadMobilityDetails,
} from '../engine/rosterManager';
import { classRegistry, terrainRegistry } from '../engine/registries';
import { TacticalMapCanvas } from '../pixi/TacticalMapCanvas';
import { BattleStageCanvas } from '../pixi/BattleStageCanvas';
import { getPortraitDataUrlSync } from '../pixi/textureLoader';
import { useGameStore } from '../store/gameStore';

export const TacticalView: React.FC = () => {
  const tacticalMap = useGameStore((s) => s.tacticalMap);
  const squads = useGameStore((s) => s.squads);
  const units = useGameStore((s) => s.units);
  const relicIds = useGameStore((s) => s.relicIds);
  const globalLeadershipBonus = useGameStore((s) => s.globalLeadershipBonus ?? 0);
  const runSeed = useGameStore((s) => s.runSeed);
  const selectedSquadId = useGameStore((s) => s.selectedSquadId);
  const activeBattleResult = useGameStore((s) => s.activeBattleResult);

  const selectSquad = useGameStore((s) => s.selectSquad);
  const moveSelectedSquad = useGameStore((s) => s.moveSelectedSquad);
  const engageEnemySquad = useGameStore((s) => s.engageEnemySquad);
  const waitSelectedSquad = useGameStore((s) => s.waitSelectedSquad);
  const endPlayerTurn = useGameStore((s) => s.endPlayerTurn);
  const finishBattleCutscene = useGameStore((s) => s.finishBattleCutscene);
  const setShowBarracks = useGameStore((s) => s.setShowBarracks);
  const setShowCodex = useGameStore((s) => s.setShowCodex);
  const setShowSystemMenu = useGameStore((s) => s.setShowSystemMenu);
  const setInspectedUnitId = useGameStore((s) => s.setInspectedUnitId);

  const [hoveredTile, setHoveredTile] = useState<{ x: number; y: number } | null>(null);

  const allUnitsById = useMemo(
    () => ({ ...units, ...(tacticalMap?.enemyUnits ?? {}) }),
    [units, tacticalMap]
  );

  const allSquads = useMemo(
    () => [...squads, ...(tacticalMap?.enemySquads ?? [])],
    [squads, tacticalMap]
  );

  const selectedSquad = useMemo(
    () => allSquads.find((s) => s.id === selectedSquadId) ?? null,
    [allSquads, selectedSquadId]
  );

  const reachableKeys = useMemo(() => {
    if (
      !tacticalMap ||
      tacticalMap.phase !== 'player' ||
      !selectedSquad ||
      selectedSquad.faction !== 'player' ||
      selectedSquad.hasMoved ||
      selectedSquad.hasActed
    ) {
      return new Set<string>();
    }
    const map = getReachableTiles(tacticalMap, selectedSquad, allSquads, allUnitsById, relicIds);
    return new Set(map.keys());
  }, [tacticalMap, selectedSquad, allSquads, allUnitsById, relicIds]);

  const attackableSquadIds = useMemo(() => {
    if (
      !tacticalMap ||
      tacticalMap.phase !== 'player' ||
      !selectedSquad ||
      selectedSquad.faction !== 'player' ||
      selectedSquad.hasActed
    ) {
      return new Set<string>();
    }
    return new Set(
      getAttackableEnemyIds(
        selectedSquad,
        selectedSquad.mapX,
        selectedSquad.mapY,
        tacticalMap.enemySquads,
        allUnitsById,
        relicIds,
        tacticalMap
      )
    );
  }, [tacticalMap, selectedSquad, allUnitsById, relicIds]);

  const hoveredEnemySquad = useMemo(() => {
    if (!hoveredTile || !tacticalMap) return null;
    return (
      tacticalMap.enemySquads.find(
        (e) =>
          e.mapX === hoveredTile.x &&
          e.mapY === hoveredTile.y &&
          getSquadHpSummary(e, allUnitsById).aliveCount > 0
      ) ?? null
    );
  }, [hoveredTile, tacticalMap, allUnitsById]);

  const forecast = useMemo(() => {
    if (
      !tacticalMap ||
      !selectedSquad ||
      selectedSquad.faction !== 'player' ||
      !hoveredEnemySquad ||
      !attackableSquadIds.has(hoveredEnemySquad.id)
    ) {
      return null;
    }
    return forecastSquadBattle({
      seed: runSeed + tacticalMap.turn * 977 + selectedSquad.mapX * 31 + hoveredEnemySquad.mapY * 131 + tacticalMap.battleLog.length * 17,
      attackerSquad: selectedSquad,
      defenderSquad: hoveredEnemySquad,
      unitsById: allUnitsById,
      playerRelicIds: relicIds,
      globalLeadershipBonus,
      attackerTerrain: terrainRegistry.get(
        tacticalMap.tiles[selectedSquad.mapY][selectedSquad.mapX].terrain
      ),
      defenderTerrain: terrainRegistry.get(
        tacticalMap.tiles[hoveredEnemySquad.mapY][hoveredEnemySquad.mapX].terrain
      ),
    });
  }, [
    tacticalMap,
    selectedSquad,
    hoveredEnemySquad,
    attackableSquadIds,
    runSeed,
    allUnitsById,
    relicIds,
    globalLeadershipBonus,
  ]);

  if (!tacticalMap) return null;

  const handleTileClick = (x: number, y: number) => {
    if (tacticalMap.phase !== 'player') return;

    // 1. Clicking an attackable enemy squad initiates Unicorn Overlord 2D squad battle!
    const clickedEnemy = tacticalMap.enemySquads.find(
      (e) => e.mapX === x && e.mapY === y && getSquadHpSummary(e, allUnitsById).aliveCount > 0
    );
    if (clickedEnemy && selectedSquad && selectedSquad.faction === 'player' && attackableSquadIds.has(clickedEnemy.id)) {
      engageEnemySquad(selectedSquad.id, clickedEnemy.id);
      return;
    }

    // 2. Clicking a player squad selects it
    const clickedPlayer = squads.find(
      (p) => p.mapX === x && p.mapY === y && getSquadHpSummary(p, allUnitsById, relicIds).aliveCount > 0
    );
    if (clickedPlayer) {
      selectSquad(clickedPlayer.id);
      return;
    }

    // 3. Clicking a reachable movement tile moves the selected player squad
    if (selectedSquad && selectedSquad.faction === 'player' && reachableKeys.has(`${x},${y}`)) {
      moveSelectedSquad(x, y);
      return;
    }

    // 4. Clicking an out-of-range enemy inspects its formation
    if (clickedEnemy) {
      selectSquad(clickedEnemy.id);
      return;
    }

    selectSquad(null);
  };

  const hoveredTerrain = hoveredTile
    ? terrainRegistry.get(tacticalMap.tiles[hoveredTile.y][hoveredTile.x].terrain)
    : null;

  const inspectedSquad = hoveredEnemySquad ?? selectedSquad;
  const remainingActivePlayers = squads.filter(
    (s) => !s.hasActed && getSquadHpSummary(s, allUnitsById, relicIds).aliveCount > 0
  ).length;

  return (
    <div className="h-full w-full flex flex-col bg-[#0a0908] overflow-hidden">
      {/* Top Tactical Command Bar */}
      <header className="px-5 py-3 panel-stone border-x-0 border-t-0 flex items-center justify-between gap-4 z-10">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 text-[10px] rounded bg-[#4a2b13] border border-[#d4af37]/50 text-[#fde68a] font-semibold">
              第 {tacticalMap.turn} 回合
            </span>
            <span
              className={`px-2 py-0.5 text-[10px] rounded font-semibold ${
                tacticalMap.phase === 'player'
                  ? 'bg-[#173654] text-[#93c5fd]'
                  : 'bg-[#5c1919] text-[#fca5a5]'
              }`}
            >
              {tacticalMap.phase === 'player' ? '我军行动阶段' : '敌军行动中...'}
            </span>
            <span className="text-xs text-[#a8997e]">{tacticalMap.subtitle}</span>
          </div>
          <h1 className="text-lg font-bold text-[#f6ebd4] mt-0.5">{tacticalMap.title}</h1>
        </div>

        <div className="flex items-center gap-2.5">
          {selectedSquad?.faction === 'player' && !selectedSquad.hasActed && (
            <button
              onClick={waitSelectedSquad}
              className="btn-iron px-3.5 py-2 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5 text-[#d4af37]" />
              <span>当前小队待命</span>
            </button>
          )}
          <button
            onClick={() => setShowBarracks(true)}
            className="btn-iron px-3.5 py-2 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Users className="w-3.5 h-3.5 text-[#d4af37]" />
            <span>编队总览</span>
          </button>
          <button
            onClick={() => setShowCodex(true)}
            className="btn-iron px-3 py-2 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer"
            title="典籍与存档"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#d4af37]" />
            <span>典籍</span>
          </button>
          <button
            onClick={() => setShowSystemMenu(true)}
            className="btn-iron px-3 py-2 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer"
            title="系统菜单 (Esc)"
          >
            <Settings className="w-3.5 h-3.5 text-[#d4af37]" />
            <span>系统</span>
          </button>
          <button
            disabled={tacticalMap.phase !== 'player'}
            onClick={endPlayerTurn}
            className="btn-crimson px-5 py-2 rounded text-sm font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Swords className="w-4 h-4" />
            <span>
              结束我方回合 {remainingActivePlayers > 0 ? `(${remainingActivePlayers}队未行)` : ''}
            </span>
          </button>
        </div>
      </header>

      {/* Main Split: PixiJS Tactical Grid + Right Inspector Sidebar */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left: PixiJS v8 Overworld Grid Canvas */}
        <div className="flex-1 relative">
          <TacticalMapCanvas
            map={tacticalMap}
            playerSquads={squads}
            allUnitsById={allUnitsById}
            playerRelicIds={relicIds}
            selectedSquadId={selectedSquadId}
            reachableKeys={reachableKeys}
            attackableSquadIds={attackableSquadIds}
            hoveredTile={hoveredTile}
            onTileClick={handleTileClick}
            onTileHover={setHoveredTile}
          />

          {/* Bottom-Left Tactical Hint Pill */}
          <div className="absolute bottom-3 left-4 panel-stone px-3.5 py-2 rounded text-xs text-[#cbbda4] pointer-events-none">
            点击我方军旗棋子显示移动（蓝格）与接战范围（红格）；点击红格敌军即可切入 3×3 横版战斗演出。
          </div>
        </div>

        {/* Right Sidebar: Forecast + Selected 3x3 Squad Preview + Terrain + Log */}
        <aside className="w-[340px] shrink-0 panel-stone border-y-0 border-r-0 p-4 flex flex-col gap-3.5 overflow-y-auto">
          {/* Combat Forecast Card (when hovering attackable enemy) */}
          {forecast && hoveredEnemySquad && selectedSquad && (
            <div className="panel-parchment rounded p-3.5 border-[#dc2626]/70">
              <div className="text-[11px] uppercase tracking-widest text-[#f87171] font-display flex items-center justify-between">
                <span>COMBAT FORECAST · 接战预测</span>
                <span>点击开战</span>
              </div>
              <div className="text-sm font-bold text-[#f6ebd4] mt-1">
                {selectedSquad.name} ⚔ {hoveredEnemySquad.name}
              </div>
              <div className="grid grid-cols-2 gap-2 mt-2.5 text-xs">
                <div className="bg-black/40 rounded p-2 text-center">
                  <div className="text-[#93c5fd]">我方预计输出</div>
                  <div className="text-lg font-bold font-display text-[#fbbf24]">
                    {forecast.attackerExpectedDmg}
                  </div>
                  <div className="text-[10px] text-[#a8997e]">
                    战后余血 {forecast.attackerRemainingHpPct}% · 阵亡 {forecast.attackerExpectedLosses}
                  </div>
                </div>
                <div className="bg-black/40 rounded p-2 text-center">
                  <div className="text-[#fca5a5]">敌方预计反击</div>
                  <div className="text-lg font-bold font-display text-[#f87171]">
                    {forecast.defenderExpectedDmg}
                  </div>
                  <div className="text-[10px] text-[#a8997e]">
                    战后余血 {forecast.defenderRemainingHpPct}% · 歼灭 {forecast.defenderExpectedLosses}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Selected / Hovered Squad Mini 3x3 Formation Preview */}
          {inspectedSquad ? (
            <div className="panel-parchment rounded p-3.5">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded font-semibold mr-1.5 ${
                      inspectedSquad.faction === 'player'
                        ? 'bg-[#173654] text-[#93c5fd]'
                        : 'bg-[#5c1919] text-[#fca5a5]'
                    }`}
                  >
                    {inspectedSquad.faction === 'player' ? '我方战团' : '敌方战团'}
                  </span>
                  <span className="font-bold text-sm text-[#f6ebd4]">
                    {inspectedSquad.name}
                  </span>
                </div>
                <span className="text-xs text-[#fbbf24] font-semibold">
                  {getSquadHpSummary(inspectedSquad, allUnitsById, relicIds).pct}% HP
                </span>
              </div>

              {(() => {
                const tileTerrain = tacticalMap.tiles[inspectedSquad.mapY]?.[inspectedSquad.mapX]?.terrain;
                const mob = getSquadMobilityDetails(inspectedSquad, allUnitsById, relicIds, tileTerrain);
                const leadSt =
                  inspectedSquad.faction === 'player'
                    ? getSquadLeadershipStatus(
                        inspectedSquad,
                        allUnitsById,
                        globalLeadershipBonus,
                        relicIds
                      )
                    : null;
                return (
                  <div className="mb-2 space-y-1">
                    {leadSt && leadSt.overcap > 0 && (
                      <div className="px-2 py-1 rounded bg-[#4a1414] border border-[#ef4444] text-[10px] text-[#fecaca] font-semibold">
                        ⚠ 统御超载 {leadSt.used}/{leadSt.max}（全队战斗属性 -{leadSt.penaltyPct}%）
                      </div>
                    )}
                    <div className="px-2 py-1 rounded bg-black/35 border border-white/10 text-[10px] text-[#cbbda4] flex flex-wrap gap-x-2.5 gap-y-0.5">
                      <span>
                        移动 <strong className="text-[#93c5fd]">{mob.moveRange}格</strong> ({mob.moveBreakdown[0]})
                      </span>
                      <span>
                        射程 <strong className="text-[#fca5a5]">{mob.attackRange.min}-{mob.attackRange.max}格</strong>
                      </span>
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-3 gap-1.5">
                {([0, 1, 2] as GridRow[]).map((row) =>
                  ([0, 1, 2] as GridCol[]).map((col) => {
                    // For enemy squad display mirrored so front col=2 faces left toward player
                    const displayCol =
                      inspectedSquad.faction === 'player' ? col : ((2 - col) as GridCol);
                    const u = inspectedSquad.unitIds
                      .map((id) => allUnitsById[id])
                      .find((x) => x && x.row === row && x.col === displayCol);
                    const cls = u ? classRegistry.get(u.classId) : null;

                    return (
                      <div
                        key={`${row}_${col}`}
                        onClick={() => u && setInspectedUnitId(u.id)}
                        className={`h-[68px] rounded border p-1 flex flex-col items-center justify-between text-center ${
                          u
                            ? u.currentHp > 0
                              ? 'bg-black/45 border-[#b99b63]/40 hover:border-[#fbbf24] cursor-pointer'
                              : 'bg-black/60 border-white/10 opacity-40'
                            : 'bg-black/20 border-white/5'
                        }`}
                      >
                        {u && cls ? (
                          <>
                            <div className="flex items-center gap-1 w-full">
                              <img
                                src={getPortraitDataUrlSync(u.classId, inspectedSquad.faction)}
                                alt={cls.name}
                                className="w-6 h-9 object-contain shrink-0"
                              />
                              <div className="min-w-0 flex-1 text-left">
                                <div className="text-[10px] font-bold text-[#f2e6cf] truncate">
                                  {u.name}
                                </div>
                                <div className="text-[9px] text-[#c7b594] truncate">
                                  {cls.name}
                                </div>
                              </div>
                            </div>
                            <div className="w-full h-1 bg-black/80 rounded overflow-hidden">
                              <div
                                className={`h-full ${
                                  inspectedSquad.faction === 'player'
                                    ? 'bg-[#22c55e]'
                                    : 'bg-[#ef4444]'
                                }`}
                                style={{
                                  width: `${Math.min(
                                    100,
                                    (u.currentHp / Math.max(1, u.maxHp)) * 100
                                  )}%`,
                                }}
                              />
                            </div>
                          </>
                        ) : (
                          <span className="text-[9px] text-[#5c5243] m-auto">空位</span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
              <div className="text-[10px] text-[#9b8d75] mt-1.5 flex items-center gap-1">
                <Info className="w-3 h-3" />
                <span>点击任意成员头像查看属性与原子技能详情</span>
              </div>
            </div>
          ) : (
            <div className="panel-stone rounded p-4 text-xs text-[#9b8d75] text-center">
              在地图上点击任意战团棋子以查看 3×3 战阵详情。
            </div>
          )}

          {/* Terrain Info Card */}
          <div className="panel-stone rounded p-3 text-xs">
            <div className="text-[10px] uppercase tracking-widest text-[#b39864] font-display mb-1 flex items-center gap-1">
              <Shield className="w-3 h-3" />
              <span>地形加成 · TERRAIN</span>
            </div>
            {hoveredTerrain && hoveredTile ? (
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-[#f3e6cd]">{hoveredTerrain.name}</span>
                  <span className="text-[#8e806b] ml-1.5">
                    ({hoveredTile.x}, {hoveredTile.y})
                  </span>
                </div>
                <div className="text-[#d4af37] space-x-2">
                  <span>消耗 {hoveredTerrain.moveCost >= 99 ? '禁行' : hoveredTerrain.moveCost}</span>
                  {hoveredTerrain.defBonus > 0 && <span>防+{hoveredTerrain.defBonus}</span>}
                  {hoveredTerrain.evaBonus > 0 && <span>闪+{hoveredTerrain.evaBonus}%</span>}
                  {hoveredTerrain.healPctPerTurn > 0 && (
                    <span className="text-[#4ade80]">回血+{hoveredTerrain.healPctPerTurn}%</span>
                  )}
                </div>
              </div>
            ) : (
              <div className="text-[#8e806b]">将鼠标悬停在地图格位上查看地形战术加成</div>
            )}
          </div>

          {/* Battle Chronicle Log */}
          <div className="panel-stone rounded p-3 flex-1 min-h-[120px] flex flex-col">
            <div className="text-[10px] uppercase tracking-widest text-[#b39864] font-display mb-1.5">
              战地日志 · TACTICAL LOG
            </div>
            <div className="space-y-1 text-xs text-[#cec1aa] overflow-y-auto flex-1 pr-1">
              {[...tacticalMap.battleLog].reverse().map((line, i) => (
                <div key={i} className="border-b border-white/5 pb-1">
                  {line}
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {/* Side-View 2D Unicorn Overlord Battle Presentation Overlay */}
      {activeBattleResult && (
        <BattleStageCanvas
          key={`${activeBattleResult.seed}_${activeBattleResult.attackerSquadId}_${activeBattleResult.defenderSquadId}`}
          result={activeBattleResult}
          onFinish={finishBattleCutscene}
        />
      )}
    </div>
  );
};
