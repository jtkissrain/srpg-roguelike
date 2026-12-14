import React, { useMemo, useState } from 'react';
import { AlertTriangle, Crown, Info, Plus, Shield, Star, Trash2, Users, X } from 'lucide-react';
import type { GridCol, GridRow } from '../engine/types';
import { classRegistry } from '../engine/registries';
import {
  canUnitBeCaptain,
  getSquadLeadershipStatus,
  getSquadMaxMembers,
  getSquadMobilityDetails,
  getUnitLeadershipCost,
  MAX_GLOBAL_LEADERSHIP_BONUS,
  MAX_PLAYER_SQUADS,
} from '../engine/rosterManager';
import { computeUnitStats } from '../engine/statCalculator';
import { getPortraitDataUrlSync } from '../pixi/textureLoader';
import { useGameStore } from '../store/gameStore';

export const BarracksModal: React.FC = () => {
  const squads = useGameStore((s) => s.squads);
  const units = useGameStore((s) => s.units);
  const relicIds = useGameStore((s) => s.relicIds);
  const globalLeadershipBonus = useGameStore((s) => s.globalLeadershipBonus ?? 0);
  const gold = useGameStore((s) => s.gold);
  const tacticalMap = useGameStore((s) => s.tacticalMap);
  const setShowBarracks = useGameStore((s) => s.setShowBarracks);
  const setInspectedUnitId = useGameStore((s) => s.setInspectedUnitId);
  const createNewSquad = useGameStore((s) => s.createNewSquad);
  const disbandSquad = useGameStore((s) => s.disbandSquad);
  const placeUnitInSquad = useGameStore((s) => s.placeUnitInSquad);
  const removeUnitFromSquad = useGameStore((s) => s.removeUnitFromSquad);
  const setSquadLeader = useGameStore((s) => s.setSquadLeader);

  const [selectedSquadId, setSelectedSquadId] = useState<string>(squads[0]?.id ?? '');
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [newCaptainId, setNewCaptainId] = useState<string>('');

  const inBattle = Boolean(tacticalMap);
  const activeSquad = squads.find((s) => s.id === selectedSquadId) ?? squads[0];

  const assignedSet = useMemo(() => {
    const s = new Set<string>();
    for (const sq of squads) {
      for (const id of sq.unitIds) s.add(id);
    }
    return s;
  }, [squads]);

  const reserveUnits = useMemo(
    () =>
      Object.values(units)
        .filter((u) => !assignedSet.has(u.id))
        .sort(
          (a, b) =>
            computeUnitStats(b, relicIds).leadership - computeUnitStats(a, relicIds).leadership
        ),
    [units, assignedSet, relicIds]
  );

  const reserveProtagonists = useMemo(
    () => reserveUnits.filter((u) => canUnitBeCaptain(u)),
    [reserveUnits]
  );

  if (!activeSquad) return null;

  const leadStatus = getSquadLeadershipStatus(
    activeSquad,
    units,
    globalLeadershipBonus,
    relicIds
  );
  const maxMembers = getSquadMaxMembers(activeSquad, units);
  const mobility = getSquadMobilityDetails(activeSquad, units, relicIds);
  const leaderUnit = units[activeSquad.leaderUnitId];
  const leaderLeadStat = leaderUnit ? computeUnitStats(leaderUnit, relicIds).leadership : 0;

  const handleCellClick = (row: GridRow, col: GridCol) => {
    const occupantId = activeSquad.unitIds.find((id) => {
      const u = units[id];
      return u && u.row === row && u.col === col;
    });

    if (inBattle) {
      if (occupantId) setInspectedUnitId(occupantId);
      return;
    }

    if (selectedUnitId) {
      if (selectedUnitId === occupantId) {
        setSelectedUnitId(null);
        return;
      }
      placeUnitInSquad(activeSquad.id, selectedUnitId, row, col);
      setSelectedUnitId(null);
    } else if (occupantId) {
      setSelectedUnitId(occupantId);
    }
  };

  const handleCreateFreeSquad = () => {
    const chosen =
      newCaptainId && reserveProtagonists.some((u) => u.id === newCaptainId)
        ? newCaptainId
        : reserveProtagonists[0]?.id;
    createNewSquad(chosen);
    setNewCaptainId('');
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 backdrop-blur-[2px] p-4"
      onClick={() => setShowBarracks(false)}
    >
      <div
        className="panel-parchment rounded-lg w-[1160px] max-w-[97vw] max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#b99b63]/30 bg-black/30">
          <div className="flex items-center gap-3">
            <Users className="w-5 h-5 text-[#d4af37]" />
            <div>
              <h2 className="text-lg font-bold text-[#f6ebd4]">
                军营与 3×3 战阵编队{' '}
                {inBattle && (
                  <span className="text-xs text-[#f87171] ml-2">（战斗中仅可查看）</span>
                )}
              </h2>
              <p className="text-xs text-[#a8997e]">
                仅★铁誓主角可任队长（1阶带 4 人 / 2阶 5 人 / 3阶 6 人）；队长自身占 50% 统御；新建小队免费。
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="text-xs px-3 py-1.5 rounded panel-stone text-[#38bdf8] font-semibold">
              全局统御：+{globalLeadershipBonus}/{MAX_GLOBAL_LEADERSHIP_BONUS}
            </div>
            <div className="text-xs px-3 py-1.5 rounded panel-stone text-[#f5d073] font-semibold">
              军费：{gold} G
            </div>
            <button
              onClick={() => setShowBarracks(false)}
              className="btn-iron p-2 rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main 3-Column Body */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[248px_1fr_300px] overflow-hidden">
          {/* Left: Squad List */}
          <div className="border-r border-[#b99b63]/25 p-4 overflow-y-auto space-y-2.5 bg-black/20">
            <div className="text-xs uppercase tracking-widest text-[#b39864] font-display mb-1">
              远征小队 ({squads.length}/{MAX_PLAYER_SQUADS})
            </div>
            {squads.map((sq) => {
              const st = getSquadLeadershipStatus(sq, units, globalLeadershipBonus, relicIds);
              const isSel = sq.id === activeSquad.id;
              return (
                <button
                  key={sq.id}
                  onClick={() => {
                    setSelectedSquadId(sq.id);
                    setSelectedUnitId(null);
                  }}
                  className={`w-full text-left p-3 rounded border transition cursor-pointer ${
                    st.overcap > 0
                      ? isSel
                        ? 'bg-[#451717] border-[#ef4444]'
                        : 'bg-[#2a1212] border-[#ef4444]/70 hover:border-[#f87171]'
                      : isSel
                      ? 'bg-[#3b2f21] border-[#d4af37]'
                      : 'panel-stone hover:border-[#b99b63]/60'
                  }`}
                >
                  <div className="font-bold text-sm text-[#f4e8d1] flex items-center justify-between gap-1">
                    <span className="truncate">{sq.name}</span>
                    <span className="text-xs text-[#b9ab92] shrink-0">
                      {sq.unitIds.length}/{getSquadMaxMembers(sq, units)} 人
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#c4b49a]">
                    <span>统御负载</span>
                    <span className={st.overcap > 0 ? 'text-[#f87171] font-bold' : 'text-[#fbbf24]'}>
                      {st.used} / {st.max}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-black/60 rounded overflow-hidden mt-1">
                    <div
                      className={`h-full ${st.overcap > 0 ? 'bg-[#ef4444]' : 'bg-[#d4af37]'}`}
                      style={{ width: `${Math.min(100, (st.used / Math.max(1, st.max)) * 100)}%` }}
                    />
                  </div>
                  {st.overcap > 0 && (
                    <div className="mt-1 text-[10px] text-[#fca5a5] font-semibold">
                      ⚠ 超载 +{st.overcap}（全属性 -{st.penaltyPct}%）
                    </div>
                  )}
                </button>
              );
            })}

            {/* Free Squad Creation by selecting any Reserve Protagonist Captain */}
            {!inBattle && squads.length < MAX_PLAYER_SQUADS && (
              <div className="panel-stone rounded p-2.5 space-y-2 border border-[#b99b63]/35">
                <div className="text-[11px] font-bold text-[#fde68a]">
                  免费组建新战团（仅★主角可带队）
                </div>
                {reserveProtagonists.length > 0 ? (
                  <>
                    <select
                      value={newCaptainId || reserveProtagonists[0].id}
                      onChange={(e) => setNewCaptainId(e.target.value)}
                      className="w-full bg-[#171310] border border-[#8e7447]/45 rounded px-2 py-1 text-[11px] text-[#f5ead4]"
                    >
                      {reserveProtagonists.map((u) => {
                        const lead = computeUnitStats(u, relicIds).leadership;
                        return (
                          <option key={u.id} value={u.id}>
                            ★{u.name}（统御 {lead} · Lv.{u.level}）
                          </option>
                        );
                      })}
                    </select>
                    <button
                      onClick={handleCreateFreeSquad}
                      className="btn-gold w-full py-2 rounded text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>任命主角队长并免费建队</span>
                    </button>
                  </>
                ) : (
                  <div className="text-[10px] text-[#9b8d75] leading-relaxed">
                    仅★铁誓主角团成员可任队长建队（普通 NPC 不可带队）。当前无闲置主角，可将现小队中的副主角移出以开新队，或继续推进迎回其余主角。
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Center: 3x3 Tactical Formation Grid */}
          <div className="p-5 overflow-y-auto flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-[#f6e8cc]">
                      {activeSquad.name}{' '}
                      <span className="text-xs font-normal text-[#93c5fd]">
                        （编制 {activeSquad.unitIds.length}/{maxMembers} 人）
                      </span>
                    </h3>
                    {!inBattle && squads.length > 1 && (
                      <button
                        onClick={() => disbandSquad(activeSquad.id)}
                        className="text-[10px] px-2 py-0.5 rounded bg-[#3a1616] hover:bg-[#5c1919] text-[#fca5a5] border border-[#b94a48]/50 cursor-pointer"
                        title="解散本小队并将成员退回预备营"
                      >
                        解散小队
                      </button>
                    )}
                  </div>
                  <div className="text-xs text-[#a8997e] mt-0.5">
                    统御负载：
                    <span
                      className={
                        leadStatus.overcap > 0
                          ? 'text-[#f87171] font-bold'
                          : 'text-[#fbbf24] font-semibold'
                      }
                    >
                      {leadStatus.used} / {leadStatus.max}
                    </span>
                    <span className="text-[11px] text-[#9b8d75] ml-1.5">
                      （队长统御 {leaderLeadStat} + 全局 {globalLeadershipBonus}
                      {leadStatus.max - leaderLeadStat - globalLeadershipBonus > 0
                        ? ` + 遗物 ${leadStatus.max - leaderLeadStat - globalLeadershipBonus}`
                        : ''}
                      ）
                    </span>
                  </div>
                  <div className="text-xs text-[#a8997e] mt-0.5">
                    移动力 <span className="text-[#93c5fd] font-bold">{mobility.moveRange} 格</span>
                    <span className="mx-2">·</span>
                    接战射程{' '}
                    <span className="text-[#fca5a5] font-bold">
                      {mobility.attackRange.min}-{mobility.attackRange.max} 格
                    </span>
                  </div>
                  <div className="text-[10px] text-[#9b8d75] mt-0.5">
                    机动来源：{mobility.moveBreakdown.join(' · ')} ｜ 射程来源：
                    {mobility.rangeBreakdown.join(' · ')}
                  </div>
                </div>
                {selectedUnitId && (
                  <div className="text-xs px-3 py-1.5 rounded bg-[#4e3819] border border-[#fbbf24] text-[#fef3c7] shrink-0">
                    已选中：{units[selectedUnitId]?.name}（点击 3×3 格位部署或互换）
                  </div>
                )}
              </div>

              {/* Red Overcap Warning Banner */}
              {leadStatus.overcap > 0 && (
                <div className="mb-3 px-3.5 py-2 rounded bg-[#4a1414]/90 border border-[#ef4444] text-xs text-[#fecaca] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#f87171] shrink-0" />
                  <span>
                    <strong className="text-[#f87171]">统御超载警告：</strong>当前超出上限{' '}
                    <strong>+{leadStatus.overcap}</strong> 点，本小队全体成员战斗中攻/魔/防/抗/速/闪暂降{' '}
                    <strong>-{leadStatus.penaltyPct}%</strong>！可更换高统御队长、移出成员或提升全局统御解除惩罚。
                  </span>
                </div>
              )}

              {/* Column Headers */}
              <div className="grid grid-cols-3 gap-3 mb-2 text-center text-xs font-semibold text-[#b8a789]">
                <div className="py-1 rounded bg-black/30 border border-[#8c7344]/25">
                  后排 Back (远程/治疗)
                </div>
                <div className="py-1 rounded bg-black/30 border border-[#8c7344]/25">
                  中排 Mid (支援/策应)
                </div>
                <div className="py-1 rounded bg-[#3b1c1c]/45 border border-[#b94a48]/40 text-[#f3c6b8]">
                  前排 Front (承伤接敌 →)
                </div>
              </div>

              {/* 3x3 Formation Cells */}
              <div className="grid grid-cols-3 gap-3">
                {([0, 1, 2] as GridRow[]).map((row) =>
                  ([0, 1, 2] as GridCol[]).map((col) => {
                    const occupant = activeSquad.unitIds
                      .map((id) => units[id])
                      .find((u) => u && u.row === row && u.col === col);
                    const cls = occupant ? classRegistry.get(occupant.classId) : null;
                    const isPicked = occupant && occupant.id === selectedUnitId;
                    const isLeader = occupant && activeSquad.leaderUnitId === occupant.id;
                    const occCost = occupant ? getUnitLeadershipCost(occupant, Boolean(isLeader)) : 0;
                    const occLead = occupant ? computeUnitStats(occupant, relicIds).leadership : 0;

                    return (
                      <div
                        key={`${row}_${col}`}
                        onClick={() => handleCellClick(row, col)}
                        className={`relative h-[152px] rounded-md border p-2 transition flex flex-col justify-between cursor-pointer ${
                          isPicked
                            ? 'bg-[#42321e] border-[#fbbf24] ring-2 ring-[#fbbf24]/50'
                            : occupant
                            ? 'panel-stone hover:border-[#d4af37]/70'
                            : selectedUnitId
                            ? 'bg-[#2a241b]/70 border-dashed border-[#d4af37]/70 hover:bg-[#3a3022]'
                            : 'bg-black/30 border-[#8c7344]/25 hover:border-[#8c7344]/50'
                        }`}
                      >
                        {occupant && cls ? (
                          <>
                            <div className="flex gap-2 items-start">
                              <img
                                src={getPortraitDataUrlSync(occupant.classId)}
                                alt={cls.name}
                                className="w-12 h-[72px] object-contain rounded border border-[#b99b63]/40 bg-black/50 shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1">
                                  {isLeader && (
                                    <Crown className="w-3.5 h-3.5 text-[#fbbf24] shrink-0" />
                                  )}
                                  {occupant.isProtagonist && (
                                    <Star className="w-3 h-3 text-[#fde047] fill-[#fde047] shrink-0" />
                                  )}
                                  <span className="font-bold text-xs text-[#f6ebd4] truncate">
                                    {occupant.name}
                                  </span>
                                </div>
                                <div className="text-[11px] text-[#d4af37] truncate">
                                  [{cls.tier}阶] {cls.name} Lv.{occupant.level}
                                </div>
                                <div className="text-[10px] text-[#a3947a] mt-0.5">
                                  {isLeader ? (
                                    <span className="text-[#86efac]">
                                      占 {occCost}(半价) · 统御 {occLead}
                                    </span>
                                  ) : (
                                    <span>
                                      占 {occCost} · 统御 {occLead}
                                    </span>
                                  )}
                                </div>
                                {/* HP mini bar */}
                                <div className="w-full h-1.5 bg-black/70 rounded overflow-hidden mt-1.5">
                                  <div
                                    className="h-full bg-[#22c55e]"
                                    style={{
                                      width: `${Math.min(
                                        100,
                                        (occupant.currentHp / Math.max(1, occupant.maxHp)) * 100
                                      )}%`,
                                    }}
                                  />
                                </div>
                              </div>
                            </div>

                            {/* Card Action Row */}
                            <div
                              className="flex items-center justify-between gap-1 pt-1 border-t border-white/10"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={() => setInspectedUnitId(occupant.id)}
                                className="text-[10px] px-1.5 py-0.5 rounded bg-black/50 hover:bg-[#3a2f22] text-[#e8d9b8] flex items-center gap-0.5 cursor-pointer"
                                title="详情与转职"
                              >
                                <Info className="w-3 h-3 text-[#d4af37]" />
                                详情/转职
                              </button>
                              {!inBattle && !isLeader && canUnitBeCaptain(occupant) && (
                                <button
                                  onClick={() => setSquadLeader(activeSquad.id, occupant.id)}
                                  className="text-[10px] px-1.5 py-0.5 rounded bg-black/50 hover:bg-[#3a2f22] text-[#fbbf24] cursor-pointer"
                                  title="设为队长（仅主角可任队长）"
                                >
                                  任队长
                                </button>
                              )}
                              {!inBattle && (
                                <button
                                  onClick={() => removeUnitFromSquad(activeSquad.id, occupant.id)}
                                  className="text-[10px] p-1 rounded bg-black/50 hover:bg-[#5c1919] text-[#f87171] cursor-pointer"
                                  title="移回兵营"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </>
                        ) : (
                          <div className="h-full flex flex-col items-center justify-center text-[#6e6352] text-xs">
                            <Shield className="w-4 h-4 opacity-40 mb-1" />
                            <span>{selectedUnitId ? '点击部署至此' : '空置阵位'}</span>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Right: Barracks Reserve Pool */}
          <div className="border-l border-[#b99b63]/25 p-4 overflow-y-auto bg-black/20">
            <div className="text-xs uppercase tracking-widest text-[#b39864] font-display mb-2">
              预备兵营 ({reserveUnits.length})
            </div>
            {reserveUnits.length === 0 ? (
              <div className="text-xs text-[#7d705c] panel-stone rounded p-4 text-center">
                当前暂无预备兵员。可通过战斗胜利招募或黑市商会雇佣新兵种。
              </div>
            ) : (
              <div className="space-y-2">
                {reserveUnits.map((u) => {
                  const cls = classRegistry.get(u.classId);
                  if (!cls) return null;
                  const isPicked = selectedUnitId === u.id;
                  const uLead = computeUnitStats(u, relicIds).leadership;
                  return (
                    <div
                      key={u.id}
                      onClick={() => !inBattle && setSelectedUnitId(isPicked ? null : u.id)}
                      className={`p-2.5 rounded border flex items-center gap-2.5 cursor-pointer transition ${
                        isPicked
                          ? 'bg-[#42321e] border-[#fbbf24]'
                          : 'panel-stone hover:border-[#b99b63]/60'
                      }`}
                    >
                      <img
                        src={getPortraitDataUrlSync(u.classId)}
                        alt={cls.name}
                        className="w-10 h-[60px] object-contain rounded border border-[#b99b63]/35 bg-black/40"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-xs text-[#f5ead4] truncate flex items-center gap-1">
                          {u.isProtagonist && (
                            <Star className="w-3 h-3 text-[#fde047] fill-[#fde047] shrink-0" />
                          )}
                          <span className="truncate">
                            {u.name} · Lv.{u.level}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#d4af37]">
                          [{cls.tier}阶] {cls.name}
                        </div>
                        <div className="text-[10px] text-[#a3947a]">
                          占用 {cls.leadershipCost} · 统御 {uLead} · HP {u.currentHp}/{u.maxHp}
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setInspectedUnitId(u.id);
                        }}
                        className="btn-iron p-1.5 rounded cursor-pointer"
                        title="查看属性与转职"
                      >
                        <Info className="w-3.5 h-3.5 text-[#d4af37]" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
