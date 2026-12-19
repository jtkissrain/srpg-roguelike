import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Clock,
  Crosshair,
  Flag,
  Maximize2,
  RotateCcw,
  ScrollText,
  Settings,
  Shield,
  Swords,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { GridCol, GridRow, TerrainType } from '../engine/types';
import {
  canSquadCaptureTile,
  coordKey,
  getAttackableEnemyIds,
  getBallistaTargetsForSquad,
  getFeatureAt,
  getInteractableFeatureForSquad,
  getReachableTiles,
  reconstructPath,
} from '../engine/tacticalEngine';
import { forecastSquadBattle } from '../engine/combatSimulator';
import { ELITE_AFFIX_METADATA } from '../engine/campaignGenerator';
import {
  getSquadHpSummary,
  getSquadMobilityDetails,
} from '../engine/rosterManager';
import { classRegistry, terrainRegistry } from '../engine/registries';
import {
  TacticalMapCanvas,
  TacticalMapCanvasHandle,
} from '../pixi/TacticalMapCanvas';
import type { CameraViewportInfo } from '../pixi/TacticalMapScene';
import { BattleStageCanvas } from '../pixi/BattleStageCanvas';
import { getPortraitDataUrlSync } from '../pixi/textureLoader';
import { useGameStore } from '../store/gameStore';

const MINIMAP_COLORS: Record<TerrainType, string> = {
  plains: '#35402b',
  road: '#6b5d47',
  forest: '#1f3622',
  hill: '#594d3d',
  ruins: '#474347',
  fort: '#b8944f',
  bridge: '#8a6f4d',
  water: '#1a364d',
  mountain: '#272327',
  village: '#d99b38',
  stronghold: '#dc2626',
  swamp: '#2d3f25',
  snow: '#7b8b9c',
};

export const TacticalView: React.FC = () => {
  const tacticalMap = useGameStore((s) => s.tacticalMap);
  const squads = useGameStore((s) => s.squads);
  const units = useGameStore((s) => s.units);
  const relicIds = useGameStore((s) => s.relicIds);
  const equipmentInventory = useGameStore((s) => s.equipmentInventory);
  const runSeed = useGameStore((s) => s.runSeed);
  const selectedSquadId = useGameStore((s) => s.selectedSquadId);
  const pendingMoveUndo = useGameStore((s) => s.pendingMoveUndo);
  const activeBattleResult = useGameStore((s) => s.activeBattleResult);
  const phaseBanner = useGameStore((s) => s.phaseBanner);
  const cameraFocusTarget = useGameStore((s) => s.cameraFocusTarget);

  const placeDeployingSquad = useGameStore((s) => s.placeDeployingSquad);
  const confirmDeploymentStartBattle = useGameStore((s) => s.confirmDeploymentStartBattle);
  const selectSquad = useGameStore((s) => s.selectSquad);
  const moveSelectedSquad = useGameStore((s) => s.moveSelectedSquad);
  const undoSelectedSquadMove = useGameStore((s) => s.undoSelectedSquadMove);
  const captureWithSelectedSquad = useGameStore((s) => s.captureWithSelectedSquad);
  const interactFeatureWithSelectedSquad = useGameStore((s) => s.interactFeatureWithSelectedSquad);
  const fireBallistaAtEnemy = useGameStore((s) => s.fireBallistaAtEnemy);
  const engageEnemySquad = useGameStore((s) => s.engageEnemySquad);
  const waitSelectedSquad = useGameStore((s) => s.waitSelectedSquad);
  const endPlayerTurn = useGameStore((s) => s.endPlayerTurn);
  const finishBattleCutscene = useGameStore((s) => s.finishBattleCutscene);
  const clearPhaseBanner = useGameStore((s) => s.clearPhaseBanner);
  const setShowBarracks = useGameStore((s) => s.setShowBarracks);
  const setShowCodex = useGameStore((s) => s.setShowCodex);
  const setShowSystemMenu = useGameStore((s) => s.setShowSystemMenu);
  const setInspectedUnitId = useGameStore((s) => s.setInspectedUnitId);

  const mapCanvasRef = useRef<TacticalMapCanvasHandle | null>(null);
  const mapAreaRef = useRef<HTMLDivElement | null>(null);
  const [hoveredTile, setHoveredTile] = useState<{ x: number; y: number } | null>(null);
  const [cameraVp, setCameraVp] = useState<CameraViewportInfo | null>(null);
  const [showLogDrawer, setShowLogDrawer] = useState(false);
  const [ballistaAimMode, setBallistaAimMode] = useState(false);

  useEffect(() => {
    setBallistaAimMode(false);
  }, [selectedSquadId, tacticalMap?.turn]);

  // Quick Spacebar shortcut to confirm Wait for selected moved squad
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' || !tacticalMap || tacticalMap.phase !== 'player' || activeBattleResult) return;
      if (!selectedSquadId) return;
      const sq = squads.find((s) => s.id === selectedSquadId);
      if (sq && sq.faction === 'player' && !sq.hasActed && (sq.hasMoved || pendingMoveUndo?.squadId === sq.id)) {
        e.preventDefault();
        waitSelectedSquad();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tacticalMap, activeBattleResult, selectedSquadId, squads, pendingMoveUndo, waitSelectedSquad]);

  // Auto-fade Japanese SRPG phase banner
  useEffect(() => {
    if (!phaseBanner) return;
    const t = setTimeout(() => clearPhaseBanner(), 1550);
    return () => clearTimeout(t);
  }, [phaseBanner, clearPhaseBanner]);

  const allUnitsById = useMemo(
    () => ({ ...units, ...(tacticalMap?.enemyUnits ?? {}) }),
    [units, tacticalMap]
  );

  const deployedPlayerSquads = useMemo(() => {
    if (!tacticalMap) return [];
    return squads.filter((s) => tacticalMap.playerSquadsDeployed.includes(s.id));
  }, [squads, tacticalMap]);

  const allSquads = useMemo(
    () => [...deployedPlayerSquads, ...(tacticalMap?.enemySquads ?? [])],
    [deployedPlayerSquads, tacticalMap]
  );

  const selectedSquad = useMemo(
    () => allSquads.find((s) => s.id === selectedSquadId) ?? null,
    [allSquads, selectedSquadId]
  );

  const reachableMap = useMemo(() => {
    if (
      !tacticalMap ||
      tacticalMap.phase !== 'player' ||
      !selectedSquad ||
      selectedSquad.faction !== 'player' ||
      selectedSquad.hasMoved ||
      selectedSquad.hasActed
    ) {
      return new Map<string, { x: number; y: number; cost: number; parent: string | null }>();
    }
    return getReachableTiles(tacticalMap, selectedSquad, allSquads, allUnitsById, relicIds);
  }, [tacticalMap, selectedSquad, allSquads, allUnitsById, relicIds]);

  const reachableKeys = useMemo(() => new Set(reachableMap.keys()), [reachableMap]);

  const previewPath = useMemo(() => {
    if (!hoveredTile || !reachableMap.has(coordKey(hoveredTile.x, hoveredTile.y))) {
      return [];
    }
    return reconstructPath(reachableMap, hoveredTile.x, hoveredTile.y);
  }, [hoveredTile, reachableMap]);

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

  const ballistaTargetSquadIds = useMemo(() => {
    if (
      !tacticalMap ||
      tacticalMap.phase !== 'player' ||
      !selectedSquad ||
      selectedSquad.faction !== 'player' ||
      selectedSquad.hasActed
    ) {
      return new Set<string>();
    }
    return new Set(getBallistaTargetsForSquad(tacticalMap, selectedSquad, allUnitsById));
  }, [tacticalMap, selectedSquad, allUnitsById]);

  const interactableFeature = useMemo(() => {
    if (
      !tacticalMap ||
      tacticalMap.phase !== 'player' ||
      !selectedSquad ||
      selectedSquad.faction !== 'player' ||
      selectedSquad.hasActed
    ) {
      return null;
    }
    return getInteractableFeatureForSquad(tacticalMap, selectedSquad);
  }, [tacticalMap, selectedSquad]);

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
      tacticalMap.phase !== 'player' ||
      !selectedSquad ||
      selectedSquad.faction !== 'player' ||
      !hoveredEnemySquad ||
      !attackableSquadIds.has(hoveredEnemySquad.id)
    ) {
      return null;
    }
    return forecastSquadBattle({
      seed:
        runSeed +
        tacticalMap.turn * 977 +
        selectedSquad.mapX * 31 +
        hoveredEnemySquad.mapY * 131 +
        tacticalMap.battleLog.length * 17,
      attackerSquad: selectedSquad,
      defenderSquad: hoveredEnemySquad,
      unitsById: allUnitsById,
      playerRelicIds: relicIds,
      equipmentByUid: equipmentInventory,
      enemyAffixes: tacticalMap.affixes,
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
    equipmentInventory,
  ]);

  if (!tacticalMap) return null;

  const isDeployPhase = tacticalMap.phase === 'deploy';

  const handleTileClick = (x: number, y: number) => {
    // Pre-Battle Deployment interactions
    if (isDeployPhase) {
      const clickedPlayer = deployedPlayerSquads.find((p) => p.mapX === x && p.mapY === y);
      const isZone = tacticalMap.deploymentZones.some((z) => z.x === x && z.y === y);
      if (selectedSquad && selectedSquad.faction === 'player' && isZone) {
        if (clickedPlayer && clickedPlayer.id === selectedSquad.id) {
          selectSquad(null);
        } else {
          placeDeployingSquad(selectedSquad.id, x, y);
        }
        return;
      }
      if (clickedPlayer) {
        selectSquad(clickedPlayer.id);
        return;
      }
      const clickedEnemy = tacticalMap.enemySquads.find(
        (e) => e.mapX === x && e.mapY === y && getSquadHpSummary(e, allUnitsById).aliveCount > 0
      );
      if (clickedEnemy) selectSquad(clickedEnemy.id);
      return;
    }

    if (tacticalMap.phase !== 'player') return;

    // 1. Clicking an enemy: Ballista barrage (if in ballista aim mode or out of normal range) OR normal battle
    const clickedEnemy = tacticalMap.enemySquads.find(
      (e) => e.mapX === x && e.mapY === y && getSquadHpSummary(e, allUnitsById).aliveCount > 0
    );
    if (
      clickedEnemy &&
      selectedSquad &&
      selectedSquad.faction === 'player' &&
      ballistaTargetSquadIds.has(clickedEnemy.id) &&
      (ballistaAimMode || !attackableSquadIds.has(clickedEnemy.id))
    ) {
      fireBallistaAtEnemy(clickedEnemy.id);
      setBallistaAimMode(false);
      return;
    }
    if (
      clickedEnemy &&
      selectedSquad &&
      selectedSquad.faction === 'player' &&
      attackableSquadIds.has(clickedEnemy.id)
    ) {
      engageEnemySquad(selectedSquad.id, clickedEnemy.id);
      return;
    }

    // 2. Clicking a player squad selects it (clicking the already-moved squad a second time confirms Wait!)
    const clickedPlayer = deployedPlayerSquads.find(
      (p) => p.mapX === x && p.mapY === y && getSquadHpSummary(p, allUnitsById, relicIds).aliveCount > 0
    );
    if (clickedPlayer) {
      if (
        selectedSquad &&
        clickedPlayer.id === selectedSquad.id &&
        pendingMoveUndo?.squadId === clickedPlayer.id &&
        !clickedPlayer.hasActed
      ) {
        waitSelectedSquad();
        return;
      }
      selectSquad(clickedPlayer.id);
      return;
    }

    // 3. Clicking a reachable movement tile marches selected squad there
    if (selectedSquad && selectedSquad.faction === 'player' && reachableKeys.has(`${x},${y}`)) {
      moveSelectedSquad(x, y);
      return;
    }

    if (clickedEnemy) {
      selectSquad(clickedEnemy.id);
      return;
    }

    selectSquad(null);
  };

  const inspectedSquad = hoveredEnemySquad ?? selectedSquad ?? deployedPlayerSquads[0] ?? null;
  const inspectedTerrainTile = hoveredTile
    ? tacticalMap.tiles[hoveredTile.y]?.[hoveredTile.x]
    : inspectedSquad
    ? tacticalMap.tiles[inspectedSquad.mapY]?.[inspectedSquad.mapX]
    : null;
  const inspectedTerrainDef = inspectedTerrainTile
    ? terrainRegistry.get(inspectedTerrainTile.terrain)
    : null;

  const canCaptureNow =
    !isDeployPhase &&
    tacticalMap.phase === 'player' &&
    selectedSquad?.faction === 'player' &&
    !selectedSquad.hasActed &&
    canSquadCaptureTile(tacticalMap, selectedSquad);

  const objectiveLabel =
    tacticalMap.objective === 'capture_stronghold'
      ? '攻占敌军本阵（或全歼）'
      : tacticalMap.objective === 'survive_turns'
      ? `坚守至第 ${tacticalMap.surviveTurnsTarget ?? 7} 回合结束（或全歼）`
      : tacticalMap.objective === 'defeat_boss'
      ? '击破敌军主帅（BOSS）'
      : '全歼敌军战团';

  const aliveEnemyCount = tacticalMap.enemySquads.filter(
    (e) => getSquadHpSummary(e, allUnitsById).aliveCount > 0
  ).length;
  const readyPlayerCount = deployedPlayerSquads.filter(
    (s) => !s.hasActed && getSquadHpSummary(s, allUnitsById, relicIds).aliveCount > 0
  ).length;
  const pendingReinfWaves = tacticalMap.reinforcements.filter((w) => !w.triggered);

  const handleMinimapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    const gx = Math.max(0, Math.min(tacticalMap.width - 1, Math.floor(rx * tacticalMap.width)));
    const gy = Math.max(0, Math.min(tacticalMap.height - 1, Math.floor(ry * tacticalMap.height)));
    mapCanvasRef.current?.panToTile(gx, gy);
  };

  return (
    <div className="h-full w-full flex flex-col bg-[#090807] relative overflow-hidden">
      {/* Slim Japanese SRPG Top Command Bar */}
      <header className="px-4 py-2 panel-stone border-x-0 border-t-0 flex items-center justify-between gap-3 z-20 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`px-2.5 py-1 rounded text-[11px] font-bold font-display tracking-wider shrink-0 border ${
              isDeployPhase
                ? 'bg-[#173654] text-[#93c5fd] border-[#60a5fa]'
                : tacticalMap.phase === 'player'
                ? 'bg-[#153c28] text-[#86efac] border-[#4ade80]'
                : 'bg-[#5c1919] text-[#fca5a5] border-[#ef4444]'
            }`}
          >
            {isDeployPhase
              ? '战前部署'
              : tacticalMap.phase === 'player'
              ? `第 ${tacticalMap.turn} 回合 · 我军`
              : `第 ${tacticalMap.turn} 回合 · 敌军`}
          </div>

          <div className="min-w-0">
            <div className="font-bold text-sm text-[#f6ebd4] truncate flex items-center gap-2">
              <span>{tacticalMap.title}</span>
              <span className="text-[11px] font-normal px-2 py-0.5 rounded bg-black/45 border border-[#d4af37]/40 text-[#fde68a]">
                胜利条件：{objectiveLabel}
              </span>
              <span className="hidden xl:inline text-[11px] font-normal text-[#b3a288]">
                敌军剩余 {aliveEnemyCount} 队
                {pendingReinfWaves.length > 0 && ` · 预计增援 ${pendingReinfWaves.length} 波`}
              </span>
            </div>
            {tacticalMap.affixes.length > 0 && (
              <div className="flex items-center gap-1.5 mt-0.5">
                {tacticalMap.affixes.map((a) => (
                  <span
                    key={a}
                    className="text-[10px] px-1.5 py-0.2 rounded bg-[#3b1515] border border-[#ef4444]/50 text-[#fecaca]"
                    title={ELITE_AFFIX_METADATA[a].description}
                  >
                    词缀：{ELITE_AFFIX_METADATA[a].name}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Top-Right Global Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setShowBarracks(true)}
            className="btn-iron px-2.5 py-1.5 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Users className="w-3.5 h-3.5 text-[#d4af37]" />
            <span>军营</span>
          </button>
          <button
            onClick={() => setShowLogDrawer((v) => !v)}
            className={`btn-iron px-2.5 py-1.5 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer ${
              showLogDrawer ? 'border-[#fbbf24] text-[#fde68a]' : ''
            }`}
          >
            <ScrollText className="w-3.5 h-3.5 text-[#d4af37]" />
            <span>战报</span>
          </button>
          <button
            onClick={() => setShowCodex(true)}
            className="btn-iron px-2.5 py-1.5 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#d4af37]" />
            <span>典籍</span>
          </button>
          <button
            onClick={() => setShowSystemMenu(true)}
            className="btn-iron px-2.5 py-1.5 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-[#d4af37]" />
            <span>菜单</span>
          </button>

          {isDeployPhase ? (
            <button
              onClick={confirmDeploymentStartBattle}
              className="btn-gold px-4 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-lg"
            >
              <Swords className="w-4 h-4" />
              <span>全军出击！</span>
            </button>
          ) : (
            <button
              disabled={tacticalMap.phase !== 'player'}
              onClick={endPlayerTurn}
              className="btn-crimson disabled:opacity-40 px-4 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>结束回合 ({readyPlayerCount}队待命)</span>
            </button>
          )}
        </div>
      </header>

      {/* Full-Bleed Big-Map Battlefield Area */}
      <div ref={mapAreaRef} className="flex-1 relative overflow-hidden">
        <TacticalMapCanvas
          ref={mapCanvasRef}
          map={tacticalMap}
          playerSquads={squads}
          allUnitsById={allUnitsById}
          playerRelicIds={relicIds}
          selectedSquadId={selectedSquadId}
          reachableKeys={reachableKeys}
          attackableSquadIds={attackableSquadIds}
          ballistaTargetSquadIds={ballistaTargetSquadIds}
          hoveredTile={hoveredTile}
          previewPath={previewPath}
          cameraFocusTarget={cameraFocusTarget}
          onTileClick={handleTileClick}
          onTileHover={setHoveredTile}
          onRightClick={() => {
            if (pendingMoveUndo) {
              undoSelectedSquadMove();
            } else {
              selectSquad(null);
            }
          }}
          onCameraChange={setCameraVp}
        />

        {/* Top-Right Camera Zoom Pill */}
        <div className="absolute top-3 right-3 z-10 flex items-center gap-1 panel-stone p-1 rounded shadow-lg">
          <button
            onClick={() => mapCanvasRef.current?.zoomBy(0.15)}
            className="btn-iron p-1.5 rounded cursor-pointer"
            title="放大地图"
          >
            <ZoomIn className="w-3.5 h-3.5 text-[#fde68a]" />
          </button>
          <button
            onClick={() => mapCanvasRef.current?.zoomBy(-0.15)}
            className="btn-iron p-1.5 rounded cursor-pointer"
            title="缩小地图"
          >
            <ZoomOut className="w-3.5 h-3.5 text-[#fde68a]" />
          </button>
          <button
            onClick={() => mapCanvasRef.current?.resetCamera()}
            className="btn-iron p-1.5 rounded cursor-pointer"
            title="全景适配"
          >
            <Maximize2 className="w-3.5 h-3.5 text-[#fde68a]" />
          </button>
        </div>

        {/* Pre-Battle Deployment Roster Overlay (Left) */}
        {isDeployPhase && (
          <div className="absolute top-3 left-3 z-20 w-[285px] max-h-[calc(100%-220px)] panel-parchment rounded-lg p-3.5 flex flex-col gap-2.5 shadow-2xl border border-[#60a5fa]/60">
            <div className="flex items-center justify-between border-b border-[#b99b63]/30 pb-2">
              <div>
                <div className="text-[10px] uppercase tracking-widest text-[#93c5fd] font-display">
                  PRE-BATTLE DEPLOYMENT
                </div>
                <div className="text-sm font-bold text-[#f6ebd4]">
                  战前阵位部署（全军 {deployedPlayerSquads.length} 队出战）
                </div>
              </div>
            </div>
            <p className="text-[11px] text-[#cbbda4] leading-snug">
              已自动全军出战！选中任意战团后点击地图<span className="text-[#93c5fd] font-semibold">蓝色部署格</span>可自由调换站位；就绪后点「全军出击！」。
            </p>
            <div className="overflow-y-auto space-y-1.5 pr-0.5">
              {deployedPlayerSquads.map((sq) => {
                const isSel = selectedSquadId === sq.id;
                const leader = allUnitsById[sq.leaderUnitId];
                const mob = getSquadMobilityDetails(sq, allUnitsById, relicIds);
                return (
                  <div
                    key={sq.id}
                    onClick={() => {
                      selectSquad(sq.id);
                      mapCanvasRef.current?.panToTile(sq.mapX, sq.mapY);
                    }}
                    className={`p-2 rounded border flex items-center justify-between gap-2 transition cursor-pointer ${
                      isSel
                        ? 'bg-[#3b2e1e] border-[#fbbf24]'
                        : 'bg-[#15283d] border-[#60a5fa]/60 hover:border-[#fbbf24]/70'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {leader && (
                        <img
                          src={getPortraitDataUrlSync(leader.classId)}
                          alt={leader.name}
                          className="w-7 h-10 object-contain rounded bg-black/50 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#f6ebd4] truncate">
                          {sq.name} ({sq.unitIds.length}人)
                        </div>
                        <div className="text-[10px] text-[#a8997e]">
                          移动 {mob.moveRange}格 · 射程 {mob.attackRange.min}-{mob.attackRange.max}格
                        </div>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold shrink-0 bg-[#1d4ed8]/80 text-white">
                      ({sq.mapX + 1},{sq.mapY + 1})
                    </span>
                  </div>
                );
              })}
            </div>
            <button
              onClick={confirmDeploymentStartBattle}
              className="btn-gold w-full py-2 rounded text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Swords className="w-4 h-4" />
              <span>确认阵位 · 全军出击</span>
            </button>
          </div>
        )}

        {/* Pre-Battle Combat Forecast Drawer (Floating Top-Center) */}
        {forecast && hoveredEnemySquad && selectedSquad && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 w-[440px] max-w-[92vw] panel-parchment rounded-lg p-3 border-[#dc2626]/80 shadow-2xl pointer-events-none">
            <div className="text-[10px] uppercase tracking-[0.22em] text-[#f87171] font-display flex items-center justify-between mb-1.5">
              <span>COMBAT FORECAST · 接战预测</span>
              <span className="text-[#fde047] font-bold">点击红格敌军开战 ⚔</span>
            </div>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5 text-xs">
              <div className="bg-[#132538]/85 border border-[#60a5fa]/40 rounded p-2 text-center">
                <div className="font-bold text-[#93c5fd] truncate">{selectedSquad.name}</div>
                <div className="text-lg font-bold font-display text-[#fbbf24]">
                  {forecast.attackerExpectedDmg} 伤
                </div>
                <div className="text-[10px] text-[#cbbda4]">
                  余血 {forecast.attackerRemainingHpPct}% · 阵亡 {forecast.attackerExpectedLosses}
                </div>
              </div>
              <div className="text-sm font-display font-bold text-[#f87171]">VS</div>
              <div className="bg-[#381414]/85 border border-[#f87171]/40 rounded p-2 text-center">
                <div className="font-bold text-[#fca5a5] truncate">{hoveredEnemySquad.name}</div>
                <div className="text-lg font-bold font-display text-[#f87171]">
                  {forecast.defenderExpectedDmg} 伤
                </div>
                <div className="text-[10px] text-[#cbbda4]">
                  余血 {forecast.defenderRemainingHpPct}% · 歼灭 {forecast.defenderExpectedLosses}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Collapsible Floating Battle Log Drawer */}
        {showLogDrawer && (
          <div className="absolute top-14 right-3 z-20 w-[300px] max-h-[260px] panel-parchment rounded-lg p-3 shadow-2xl flex flex-col">
            <div className="text-[11px] uppercase tracking-wider text-[#d4af37] font-display mb-1.5 flex items-center justify-between">
              <span>战场实时战报</span>
              <button
                onClick={() => setShowLogDrawer(false)}
                className="text-[10px] text-[#a8997e] hover:text-white cursor-pointer"
              >
                收起
              </button>
            </div>
            <div className="overflow-y-auto space-y-1 text-[11px] text-[#d5c8ae]">
              {tacticalMap.battleLog
                .slice()
                .reverse()
                .map((line, i) => (
                  <div key={i} className="leading-snug border-b border-white/5 pb-1">
                    {line}
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* Classic Japanese SRPG Floating Command Menu — Positioned right beside the selected squad! */}
        {!isDeployPhase &&
          tacticalMap.phase === 'player' &&
          selectedSquad &&
          selectedSquad.faction === 'player' &&
          !selectedSquad.hasActed &&
          (() => {
            const areaW = mapAreaRef.current?.clientWidth ?? window.innerWidth;
            const areaH = mapAreaRef.current?.clientHeight ?? window.innerHeight - 60;
            const menuW = 178;
            const menuEstH = 190;
            let left = Math.round(areaW / 2 - menuW / 2);
            let top = Math.round(areaH - menuEstH - 20);
            if (cameraVp && cameraVp.viewW > 0 && cameraVp.viewH > 0) {
              const sqPxX = ((selectedSquad.mapX + 0.5 - cameraVp.viewX) / cameraVp.viewW) * areaW;
              const sqPxY = ((selectedSquad.mapY + 0.5 - cameraVp.viewY) / cameraVp.viewH) * areaH;
              const preferRight = sqPxX + 48 + menuW <= areaW - 14;
              left = preferRight ? sqPxX + 46 : sqPxX - menuW - 46;
              left = Math.max(12, Math.min(areaW - menuW - 12, Math.round(left)));
              top = Math.max(12, Math.min(areaH - menuEstH - 12, Math.round(sqPxY - 46)));
            }
            const isUndoable = Boolean(
              pendingMoveUndo && pendingMoveUndo.squadId === selectedSquad.id
            );
            return (
              <div
                style={{ left, top, width: menuW }}
                className="absolute z-20 panel-parchment rounded-lg p-2 shadow-2xl border border-[#d4af37]/80 flex flex-col gap-1.5"
              >
                <div className="text-[11px] font-bold text-[#fde68a] px-1.5 pb-1 border-b border-white/15 truncate flex items-center justify-between gap-1">
                  <span className="truncate">{selectedSquad.name}</span>
                  <span className="text-[9px] text-[#a8997e] shrink-0">行动</span>
                </div>
                {attackableSquadIds.size > 0 && (
                  <div className="text-[10px] text-[#fecaca] bg-[#4a1515]/80 border border-[#f87171]/45 rounded px-2 py-1 flex items-center gap-1 font-semibold">
                    <Crosshair className="w-3 h-3 text-[#f87171] shrink-0" />
                    <span>点红格敌军进攻 ({attackableSquadIds.size})</span>
                  </div>
                )}
                {canCaptureNow && (
                  <button
                    onClick={captureWithSelectedSquad}
                    className="btn-gold w-full px-2.5 py-1.5 rounded text-xs font-bold flex items-center justify-center gap-1 cursor-pointer animate-pulse"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>占领据点</span>
                  </button>
                )}
                {interactableFeature && (
                  <button
                    onClick={interactFeatureWithSelectedSquad}
                    className="btn-gold w-full px-2.5 py-1.5 rounded text-xs font-bold flex items-center justify-center gap-1 cursor-pointer animate-pulse"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>
                      {interactableFeature.type === 'treasure_chest'
                        ? '开启宝箱'
                        : interactableFeature.type === 'enemy_barracks'
                        ? '摧毁敌军兵营'
                        : '夺取弩炮台'}
                    </span>
                  </button>
                )}
                {ballistaTargetSquadIds.size > 0 && (
                  <button
                    onClick={() => setBallistaAimMode((v) => !v)}
                    className={`w-full px-2.5 py-1.5 rounded text-xs font-bold flex items-center justify-center gap-1 cursor-pointer border ${
                      ballistaAimMode
                        ? 'bg-[#b45309] border-[#fde047] text-[#fef9c3]'
                        : 'btn-iron border-[#fbbf24]/70 text-[#fde68a]'
                    }`}
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>
                      {ballistaAimMode
                        ? `点金环开火 (${ballistaTargetSquadIds.size})`
                        : `弩炮齐射 (${ballistaTargetSquadIds.size})`}
                    </span>
                  </button>
                )}
                <button
                  onClick={waitSelectedSquad}
                  className="btn-gold w-full px-2.5 py-1.5 rounded text-xs font-bold cursor-pointer"
                  title="结束本队行动（快捷键：空格键，或再次点击本队棋子）"
                >
                  待机 (空格)
                </button>
                {isUndoable ? (
                  <button
                    onClick={undoSelectedSquadMove}
                    className="btn-crimson w-full px-2.5 py-1.5 rounded text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                    title="撤回至移动前原位（也可按鼠标右键或 Esc）"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>撤回原位 (右键)</span>
                  </button>
                ) : (
                  <button
                    onClick={() => selectSquad(null)}
                    className="btn-iron w-full px-2.5 py-1 rounded text-[11px] text-[#a8997e] cursor-pointer"
                  >
                    取消选中
                  </button>
                )}
              </div>
            );
          })()}

        {/* Bottom-Left Japanese SRPG Unit Info & 3x3 Formation Window */}
        {inspectedSquad && (
          <div className="absolute bottom-3 left-3 z-20 w-[328px] max-w-[46vw] panel-parchment rounded-lg p-3 shadow-2xl border border-[#b99b63]/55">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded font-bold shrink-0 ${
                    inspectedSquad.faction === 'player'
                      ? 'bg-[#173654] text-[#93c5fd]'
                      : 'bg-[#5c1919] text-[#fca5a5]'
                  }`}
                >
                  {inspectedSquad.faction === 'player' ? '我军' : '敌军'}
                </span>
                <span className="font-bold text-sm text-[#f6ebd4] truncate">
                  {inspectedSquad.name}
                </span>
              </div>
              <span className="text-xs font-bold text-[#fbbf24] shrink-0">
                {getSquadHpSummary(inspectedSquad, allUnitsById, relicIds).pct}% HP
              </span>
            </div>

            {(() => {
              const tileTerrain =
                tacticalMap.tiles[inspectedSquad.mapY]?.[inspectedSquad.mapX]?.terrain;
              const mob = getSquadMobilityDetails(
                inspectedSquad,
                allUnitsById,
                relicIds,
                tileTerrain
              );
              return (
                <div className="mb-2">
                  <div className="text-[10px] text-[#cbbda4] flex items-center justify-between bg-black/35 px-2 py-1 rounded">
                    <span>
                      移动 <strong className="text-[#93c5fd]">{mob.moveRange}格</strong> · 射程{' '}
                      <strong className="text-[#fca5a5]">
                        {mob.attackRange.min}-{mob.attackRange.max}格
                      </strong>
                    </span>
                    <span className="text-[#a8997e]">
                      编制 {inspectedSquad.unitIds.length} 人
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* Compact 3x3 Formation Grid */}
            <div className="grid grid-cols-3 gap-1">
              {([0, 1, 2] as GridRow[]).map((row) =>
                ([0, 1, 2] as GridCol[]).map((col) => {
                  const unit = inspectedSquad.unitIds
                    .map((id) => allUnitsById[id])
                    .find((u) => u && u.row === row && u.col === col);
                  const cls = unit ? classRegistry.get(unit.classId) : null;
                  return (
                    <button
                      key={`${row}_${col}`}
                      disabled={!unit}
                      onClick={() => unit && setInspectedUnitId(unit.id)}
                      className={`h-11 rounded border px-1 py-0.5 flex items-center gap-1 text-left transition ${
                        unit
                          ? unit.currentHp > 0
                            ? 'bg-black/45 border-[#8e7447]/40 hover:border-[#fbbf24] cursor-pointer'
                            : 'bg-black/60 border-white/10 opacity-40'
                          : 'bg-black/20 border-white/5'
                      }`}
                    >
                      {unit && cls ? (
                        <>
                          <img
                            src={getPortraitDataUrlSync(unit.classId, inspectedSquad.faction)}
                            alt={cls.name}
                            className="w-6 h-9 object-contain shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-[9px] font-bold text-[#f3e7cf] truncate">
                              {unit.name}
                            </div>
                            <div className="text-[8px] text-[#d4af37] truncate">
                              Lv.{unit.level}
                            </div>
                            <div className="w-full h-1 bg-black/70 rounded overflow-hidden mt-0.5">
                              <div
                                className="h-full bg-[#22c55e]"
                                style={{
                                  width: `${Math.min(
                                    100,
                                    (unit.currentHp / Math.max(1, unit.maxHp)) * 100
                                  )}%`,
                                }}
                              />
                            </div>
                          </div>
                        </>
                      ) : (
                        <span className="text-[9px] text-[#5c5244] mx-auto">·</span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Bottom-Right Interactive SRPG Minimap + Terrain Info Card */}
        <div className="absolute bottom-3 right-3 z-20 w-[236px] panel-parchment rounded-lg p-2.5 shadow-2xl border border-[#b99b63]/55 space-y-2">
          {/* Interactive Minimap */}
          <div>
            <div className="text-[9px] uppercase tracking-widest text-[#d4af37] font-display flex items-center justify-between mb-1">
              <span>TACTICAL MINIMAP</span>
              <span className="text-[#a8997e]">
                {tacticalMap.width}×{tacticalMap.height} · 点击跳转
              </span>
            </div>
            <svg
              viewBox={`0 0 ${tacticalMap.width} ${tacticalMap.height}`}
              onClick={handleMinimapClick}
              className="w-full h-[126px] rounded border border-[#8e7447]/60 bg-[#0b0908] cursor-pointer block"
              preserveAspectRatio="none"
            >
              {tacticalMap.tiles.map((row, y) =>
                row.map((tile, x) => (
                  <rect
                    key={`${x}_${y}`}
                    x={x}
                    y={y}
                    width={1.04}
                    height={1.04}
                    fill={
                      tile.owner === 'player' && (tile.terrain === 'village' || tile.terrain === 'fort' || tile.terrain === 'stronghold')
                        ? '#2563eb'
                        : MINIMAP_COLORS[tile.terrain]
                    }
                  />
                ))
              )}
              {/* Map Interactive Props on Minimap */}
              {(tacticalMap.features ?? []).map((f) => {
                if (f.opened || f.destroyed) return null;
                const fill =
                  f.type === 'treasure_chest'
                    ? '#facc15'
                    : f.type === 'enemy_barracks'
                    ? '#f97316'
                    : f.owner === 'player'
                    ? '#38bdf8'
                    : '#e2e8f0';
                return (
                  <rect
                    key={f.id}
                    x={f.x + 0.16}
                    y={f.y + 0.16}
                    width={0.68}
                    height={0.68}
                    fill={fill}
                    stroke="#000"
                    strokeWidth={0.12}
                  />
                );
              })}
              {/* Enemy dots */}
              {tacticalMap.enemySquads.map((e) => {
                if (getSquadHpSummary(e, allUnitsById).aliveCount === 0) return null;
                const isBoss = e.id === tacticalMap.bossSquadId;
                return (
                  <circle
                    key={e.id}
                    cx={e.mapX + 0.5}
                    cy={e.mapY + 0.5}
                    r={isBoss ? 0.62 : 0.44}
                    fill={isBoss ? '#fde047' : '#ef4444'}
                    stroke="#000"
                    strokeWidth={0.14}
                  />
                );
              })}
              {/* Player dots */}
              {deployedPlayerSquads.map((p) => {
                if (getSquadHpSummary(p, allUnitsById, relicIds).aliveCount === 0) return null;
                return (
                  <circle
                    key={p.id}
                    cx={p.mapX + 0.5}
                    cy={p.mapY + 0.5}
                    r={p.id === selectedSquadId ? 0.58 : 0.45}
                    fill={p.id === selectedSquadId ? '#fde047' : '#38bdf8'}
                    stroke="#000"
                    strokeWidth={0.14}
                  />
                );
              })}
              {/* Live Camera Viewport Box */}
              {cameraVp && (
                <rect
                  x={Math.max(0, cameraVp.viewX)}
                  y={Math.max(0, cameraVp.viewY)}
                  width={Math.min(tacticalMap.width, cameraVp.viewW)}
                  height={Math.min(tacticalMap.height, cameraVp.viewH)}
                  fill="none"
                  stroke="#fde68a"
                  strokeWidth={0.28}
                  strokeOpacity={0.9}
                />
              )}
            </svg>
          </div>

          {/* Terrain Info Window */}
          {inspectedTerrainDef && inspectedTerrainTile && (
            <div className="bg-black/45 rounded p-2 border border-white/10 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#f6ebd4] flex items-center gap-1">
                  <Shield className="w-3 h-3 text-[#d4af37]" />
                  <span>{inspectedTerrainDef.name}</span>
                </span>
                <span className="text-[10px] text-[#a8997e]">
                  ({inspectedTerrainTile.x + 1}, {inspectedTerrainTile.y + 1})
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[10px] text-[#cbbda4]">
                <span>
                  移动 {inspectedTerrainDef.moveCost >= 99 ? '不可' : inspectedTerrainDef.moveCost} ·
                  防 {inspectedTerrainDef.defBonus >= 0 ? `+${inspectedTerrainDef.defBonus}` : inspectedTerrainDef.defBonus} ·
                  闪 {inspectedTerrainDef.evaBonus >= 0 ? `+${inspectedTerrainDef.evaBonus}%` : `${inspectedTerrainDef.evaBonus}%`}
                </span>
              </div>
              {inspectedTerrainDef.capturable && (
                <div className="mt-1 text-[10px] text-[#fde68a]">
                  归属：
                  {inspectedTerrainTile.owner === 'player'
                    ? '我方已占领（回合回血）'
                    : inspectedTerrainTile.owner === 'enemy'
                    ? '敌军控制（可占领）'
                    : `中立村庄（占领得 ${inspectedTerrainTile.captureGold ?? 55} G + 回血30%）`}
                </div>
              )}
              {(() => {
                const feat = getFeatureAt(tacticalMap, inspectedTerrainTile.x, inspectedTerrainTile.y);
                if (!feat) return null;
                return (
                  <div className="mt-1 pt-1 border-t border-white/10 text-[10px] text-[#93c5fd]">
                    机关：{feat.label}
                    {feat.type === 'treasure_chest'
                      ? feat.opened
                        ? '（已开启）'
                        : '（进驻开启获装备/遗物/金币）'
                      : feat.type === 'enemy_barracks'
                      ? feat.destroyed
                        ? '（已摧毁）'
                        : `（每${feat.spawnInterval ?? 3}回合出兵，进驻可摧毁）`
                      : feat.owner === 'player'
                      ? feat.usedThisTurn
                        ? '（我方控制 · 本回合已开火）'
                        : '（我方控制 · 2~5格无反击齐射）'
                      : '（进驻夺取后可2~5格弩炮轰击）'}
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        {/* Dramatic Japanese SRPG Phase Transition Banner */}
        {phaseBanner && (
          <div className="fixed inset-x-0 top-1/3 z-30 flex items-center justify-center pointer-events-none">
            <div
              className={`w-full max-w-[680px] py-4 px-8 text-center border-y-2 shadow-2xl backdrop-blur-sm ${
                phaseBanner.tone === 'enemy'
                  ? 'bg-gradient-to-r from-transparent via-[#4f1111]/95 to-transparent border-[#ef4444]'
                  : phaseBanner.tone === 'reinforcement'
                  ? 'bg-gradient-to-r from-transparent via-[#52240d]/95 to-transparent border-[#fbbf24]'
                  : phaseBanner.tone === 'deploy'
                  ? 'bg-gradient-to-r from-transparent via-[#132b4a]/95 to-transparent border-[#60a5fa]'
                  : 'bg-gradient-to-r from-transparent via-[#1b3624]/95 to-transparent border-[#d4af37]'
              }`}
            >
              <div className="text-2xl md:text-3xl font-display font-bold tracking-[0.25em] text-[#fff3d1] drop-shadow">
                {phaseBanner.text}
              </div>
              {phaseBanner.subtext && (
                <div className="text-xs md:text-sm text-[#e5d8bc] mt-1 tracking-wider">
                  {phaseBanner.subtext}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Unicorn Overlord Side-View 2D Battle Theater Overlay */}
      {activeBattleResult && (
        <BattleStageCanvas result={activeBattleResult} onFinish={finishBattleCutscene} />
      )}
    </div>
  );
};
