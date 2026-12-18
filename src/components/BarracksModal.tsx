import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  BookOpen,
  Check,
  Coins,
  Crown,
  Info,
  Pencil,
  Plus,
  Shield,
  Sparkles,
  Star,
  Swords,
  Trash2,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import type { GridCol, GridRow, OfficerRankId, SquadDoctrineId } from '../engine/types';
import { classRegistry, doctrineRegistry, equipmentRegistry } from '../engine/registries';
import { getClassMaxLevel } from '../engine/statCalculator';
import {
  canPromoteUnit,
  getSquadMaxMembers,
  getSquadMobilityDetails,
  getUsedRankCounts,
  MAX_PLAYER_SQUADS,
} from '../engine/rosterManager';
import { getOfficerRankDef, getRankQuotaForChapter, OFFICER_RANKS } from '../data/ranks';
import { getPortraitDataUrlSync } from '../pixi/textureLoader';
import { useGameStore } from '../store/gameStore';

type BarracksTab = 'formation' | 'ranks' | 'armory';

const RARITY_BADGE: Record<string, string> = {
  common: 'text-[#4ade80] border-[#22c55e]/45 bg-[#10291a]/60',
  rare: 'text-[#60a5fa] border-[#3b82f6]/50 bg-[#11223a]/60',
  legendary: 'text-[#c084fc] border-[#a855f7]/55 bg-[#28133a]/60',
};

export const BarracksModal: React.FC = () => {
  const squads = useGameStore((s) => s.squads);
  const units = useGameStore((s) => s.units);
  const relicIds = useGameStore((s) => s.relicIds);
  const gold = useGameStore((s) => s.gold);
  const act = useGameStore((s) => s.act);
  const equipmentInventory = useGameStore((s) => s.equipmentInventory);
  const tacticalMap = useGameStore((s) => s.tacticalMap);
  const setShowBarracks = useGameStore((s) => s.setShowBarracks);
  const setInspectedUnitId = useGameStore((s) => s.setInspectedUnitId);
  const createNewSquad = useGameStore((s) => s.createNewSquad);
  const disbandSquad = useGameStore((s) => s.disbandSquad);
  const renameSquad = useGameStore((s) => s.renameSquad);
  const placeUnitInSquad = useGameStore((s) => s.placeUnitInSquad);
  const removeUnitFromSquad = useGameStore((s) => s.removeUnitFromSquad);
  const setSquadLeader = useGameStore((s) => s.setSquadLeader);
  const assignOfficerRank = useGameStore((s) => s.assignOfficerRank);
  const dismissReserveUnit = useGameStore((s) => s.dismissReserveUnit);
  const equipItem = useGameStore((s) => s.equipItem);
  const unequipItem = useGameStore((s) => s.unequipItem);
  const enhanceEquipment = useGameStore((s) => s.enhanceEquipment);
  const autoEquipUnits = useGameStore((s) => s.autoEquipUnits);
  const setSquadDoctrine = useGameStore((s) => s.setSquadDoctrine);
  const upgradeSquadDoctrine = useGameStore((s) => s.upgradeSquadDoctrine);

  const [tab, setTab] = useState<BarracksTab>('formation');
  const [selectedSquadId, setSelectedSquadId] = useState<string>(squads[0]?.id ?? '');
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [newCaptainId, setNewCaptainId] = useState<string>('');
  const [renamingSquadId, setRenamingSquadId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState<string>('');
  const [armoryFilter, setArmoryFilter] = useState<'all' | 'weapon' | 'accessory' | 'unequipped'>('all');

  const inBattle = Boolean(tacticalMap);
  const activeSquad = squads.find((s) => s.id === selectedSquadId) ?? squads[0];

  const assignedSet = useMemo(() => {
    const s = new Set<string>();
    for (const sq of squads) {
      for (const id of sq.unitIds) s.add(id);
    }
    return s;
  }, [squads]);

  const squadNameByUnitId = useMemo(() => {
    const map: Record<string, { squadName: string; isLeader: boolean }> = {};
    for (const sq of squads) {
      for (const uid of sq.unitIds) {
        map[uid] = { squadName: sq.name, isLeader: sq.leaderUnitId === uid };
      }
    }
    return map;
  }, [squads]);

  const reserveUnits = useMemo(
    () =>
      Object.values(units)
        .filter((u) => !assignedSet.has(u.id))
        .sort((a, b) => {
          const rDiff =
            getOfficerRankDef(b.officerRank).order - getOfficerRankDef(a.officerRank).order;
          if (rDiff !== 0) return rDiff;
          const pDiff = Number(Boolean(b.isProtagonist)) - Number(Boolean(a.isProtagonist));
          if (pDiff !== 0) return pDiff;
          return b.level - a.level;
        }),
    [units, assignedSet]
  );

  const allUnitsSorted = useMemo(
    () =>
      Object.values(units).sort((a, b) => {
        const rDiff =
          getOfficerRankDef(b.officerRank).order - getOfficerRankDef(a.officerRank).order;
        if (rDiff !== 0) return rDiff;
        const pDiff = Number(Boolean(b.isProtagonist)) - Number(Boolean(a.isProtagonist));
        if (pDiff !== 0) return pDiff;
        const tDiff = (classRegistry.get(b.classId)?.tier ?? 1) - (classRegistry.get(a.classId)?.tier ?? 1);
        if (tDiff !== 0) return tDiff;
        return b.level - a.level;
      }),
    [units]
  );

  const promotableCount = useMemo(
    () => Object.values(units).filter((u) => canPromoteUnit(u).ok).length,
    [units]
  );

  const usedRankCounts = useMemo(() => getUsedRankCounts(units), [units]);

  const holderByEquipUid = useMemo(() => {
    const map: Record<string, { unitId: string; unitName: string }> = {};
    for (const u of Object.values(units)) {
      if (u.weaponUid) map[u.weaponUid] = { unitId: u.id, unitName: u.name };
      if (u.accessoryUid) map[u.accessoryUid] = { unitId: u.id, unitName: u.name };
    }
    return map;
  }, [units]);

  const armoryItems = useMemo(() => {
    return Object.values(equipmentInventory)
      .map((inst) => ({
        inst,
        def: equipmentRegistry.get(inst.defId),
        holder: holderByEquipUid[inst.uid] ?? null,
      }))
      .filter((entry): entry is NonNullable<typeof entry> & { def: NonNullable<typeof entry.def> } => {
        if (!entry.def) return false;
        if (armoryFilter === 'weapon') return entry.def.slot === 'weapon';
        if (armoryFilter === 'accessory') return entry.def.slot === 'accessory';
        if (armoryFilter === 'unequipped') return !entry.holder;
        return true;
      })
      .sort((a, b) => {
        const rOrder = { legendary: 3, rare: 2, common: 1 };
        return rOrder[b.def.rarity] - rOrder[a.def.rarity];
      });
  }, [equipmentInventory, holderByEquipUid, armoryFilter]);

  if (!activeSquad) return null;

  const maxMembers = getSquadMaxMembers(activeSquad, units);
  const mobility = getSquadMobilityDetails(activeSquad, units, relicIds);
  const leaderUnit = units[activeSquad.leaderUnitId];
  const leaderRankDef = getOfficerRankDef(leaderUnit?.officerRank);
  const allDoctrines = doctrineRegistry.getAll();
  const activeDoctrineId: SquadDoctrineId = activeSquad.doctrineId ?? 'turtle_phalanx';
  const activeDoctrine = doctrineRegistry.get(activeDoctrineId);
  const activeDoctrineLv = activeSquad.doctrineLevel ?? 1;
  const nextDocCost =
    activeDoctrine && activeDoctrineLv < 3
      ? activeDoctrine.upgradeCosts[activeDoctrineLv === 1 ? 0 : 1]
      : null;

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
      newCaptainId && reserveUnits.some((u) => u.id === newCaptainId)
        ? newCaptainId
        : reserveUnits[0]?.id;
    createNewSquad(chosen);
    setNewCaptainId('');
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 backdrop-blur-[2px] p-4"
      onClick={() => setShowBarracks(false)}
    >
      <div
        className="panel-parchment rounded-lg w-[1240px] max-w-[97vw] h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header & Sub-Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#b99b63]/30 bg-black/35">
          <div className="flex items-center gap-3">
            <Users className="w-5 h-5 text-[#d4af37]" />
            <div>
              <h2 className="text-base font-bold text-[#f6ebd4] flex items-center gap-2">
                <span>军营总署 · 战阵 / 官职 / 军械</span>
                {inBattle && (
                  <span className="text-xs text-[#f87171]">（战斗中仅可查看）</span>
                )}
                {promotableCount > 0 && (
                  <span className="text-[11px] px-2 py-0.5 rounded bg-[#4c3410] border border-[#fbbf24] text-[#fef08a] font-bold">
                    ✨ {promotableCount} 人可晋级
                  </span>
                )}
              </h2>
              <p className="text-[11px] text-[#a8997e]">
                全员均可免费封官带队（散兵伍长 3 人 → 铁誓大将军 9 人满编），官职随时免费调换！
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Mode Tabs */}
            <div className="flex rounded overflow-hidden border border-[#b99b63]/40 bg-black/50 text-xs">
              <button
                onClick={() => setTab('formation')}
                className={`px-3 py-1.5 font-semibold flex items-center gap-1.5 cursor-pointer ${
                  tab === 'formation' ? 'bg-[#5c431b] text-[#fef08a]' : 'text-[#c9b99b] hover:bg-white/5'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                战阵与阵法
              </button>
              <button
                onClick={() => setTab('ranks')}
                className={`px-3 py-1.5 font-semibold flex items-center gap-1.5 cursor-pointer ${
                  tab === 'ranks' ? 'bg-[#5c431b] text-[#fef08a]' : 'text-[#c9b99b] hover:bg-white/5'
                }`}
              >
                <Award className="w-3.5 h-3.5" />
                官职封授
              </button>
              <button
                onClick={() => setTab('armory')}
                className={`px-3 py-1.5 font-semibold flex items-center gap-1.5 cursor-pointer ${
                  tab === 'armory' ? 'bg-[#5c431b] text-[#fef08a]' : 'text-[#c9b99b] hover:bg-white/5'
                }`}
              >
                <Swords className="w-3.5 h-3.5" />
                军械库 ({Object.keys(equipmentInventory).length})
              </button>
            </div>

            {!inBattle && Object.keys(equipmentInventory).length > 0 && (
              <button
                onClick={() => autoEquipUnits()}
                className="btn-gold px-3 py-1.5 rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
                title="仅将无主装备精准配给对应第一优先职业的空位（按主角→等级排序，已有装备不动，无法匹配的留待手动选配）"
              >
                <Wand2 className="w-3.5 h-3.5" />
                精准配装（无主装备）
              </button>
            )}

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

        {/* ==================== TAB 1: FORMATION & DOCTRINE ==================== */}
        {tab === 'formation' && (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-[248px_1fr_320px] overflow-hidden">
            {/* Left: Squad List */}
            <div className="border-r border-[#b99b63]/25 p-3.5 overflow-y-auto space-y-2 bg-black/20">
              <div className="text-xs uppercase tracking-widest text-[#b39864] font-display mb-1">
                远征战团 ({squads.length}/{MAX_PLAYER_SQUADS})
              </div>
              {squads.map((sq) => {
                const sqMax = getSquadMaxMembers(sq, units);
                const sqLeader = units[sq.leaderUnitId];
                const sqRank = getOfficerRankDef(sqLeader?.officerRank);
                const sqPromoCount = sq.unitIds.filter((id) => units[id] && canPromoteUnit(units[id]).ok).length;
                const isSel = sq.id === activeSquad.id;
                return (
                  <button
                    key={sq.id}
                    onClick={() => {
                      setSelectedSquadId(sq.id);
                      setSelectedUnitId(null);
                      setRenamingSquadId(null);
                    }}
                    className={`w-full text-left p-2.5 rounded border transition cursor-pointer ${
                      isSel
                        ? 'bg-[#3b2f21] border-[#d4af37]'
                        : 'panel-stone hover:border-[#b99b63]/60'
                    }`}
                  >
                    <div className="font-bold text-xs text-[#f4e8d1] flex items-center justify-between gap-1">
                      <span className="truncate">{sq.name}</span>
                      <span className="text-[11px] text-[#93c5fd] shrink-0">
                        {sq.unitIds.length}/{sqMax} 人
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-[#c4b49a] gap-1">
                      <span className="truncate">
                        {sqLeader
                          ? `${sqLeader.isProtagonist ? '★' : ''}${sqLeader.name} · ${sqRank.name}`
                          : '空缺'}
                      </span>
                      {sqPromoCount > 0 && (
                        <span className="text-[#fde047] font-bold shrink-0">
                          ✨{sqPromoCount}可晋
                        </span>
                      )}
                    </div>
                    <div className="w-full h-1.5 bg-black/60 rounded overflow-hidden mt-1.5">
                      <div
                        className="h-full bg-[#d4af37]"
                        style={{
                          width: `${Math.min(100, (sq.unitIds.length / Math.max(1, sqMax)) * 100)}%`,
                        }}
                      />
                    </div>
                  </button>
                );
              })}

              {/* Free Squad Creation by ANY Reserve Unit! */}
              {!inBattle && squads.length < MAX_PLAYER_SQUADS && (
                <div className="panel-stone rounded p-2.5 space-y-2 border border-[#b99b63]/35">
                  <div className="text-[11px] font-bold text-[#fde68a]">
                    免费组建新战团（全员均可带队）
                  </div>
                  {reserveUnits.length > 0 ? (
                    <>
                      <select
                        value={newCaptainId || reserveUnits[0].id}
                        onChange={(e) => setNewCaptainId(e.target.value)}
                        className="w-full bg-[#171310] border border-[#8e7447]/45 rounded px-2 py-1 text-[11px] text-[#f5ead4]"
                      >
                        {reserveUnits.map((u) => {
                          const cls = classRegistry.get(u.classId);
                          const rDef = getOfficerRankDef(u.officerRank);
                          return (
                            <option key={u.id} value={u.id}>
                              {u.isProtagonist ? '★' : ''}
                              {u.name}（{rDef.name}·限{rDef.maxMembers}人 · {cls?.name ?? ''} Lv.{u.level}）
                            </option>
                          );
                        })}
                      </select>
                      <button
                        onClick={handleCreateFreeSquad}
                        className="btn-gold w-full py-1.5 rounded text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>任命队长并免费建队</span>
                      </button>
                    </>
                  ) : (
                    <div className="text-[10px] text-[#9b8d75] leading-relaxed">
                      预备营暂无闲置人员，可先从现有战团调出成员或招募新兵。
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Center: 3x3 Tactical Formation Grid + Squad Doctrine */}
            <div className="p-4 overflow-y-auto flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {renamingSquadId === activeSquad.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          renameSquad(activeSquad.id, renameDraft);
                          setRenamingSquadId(null);
                        }}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          autoFocus
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          placeholder="留空则恢复自动随队长命名"
                          className="bg-black/60 border border-[#fbbf24] rounded px-2.5 py-1 text-xs text-[#f6ebd4] w-48 focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="btn-gold px-2 py-1 rounded text-[11px] font-bold flex items-center gap-0.5 cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          保存
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingSquadId(null)}
                          className="btn-iron px-2 py-1 rounded text-[11px] cursor-pointer"
                        >
                          取消
                        </button>
                      </form>
                    ) : (
                      <>
                        <h3 className="text-base font-bold text-[#f6e8cc]">
                          {activeSquad.name}{' '}
                          <span className="text-xs font-normal text-[#93c5fd]">
                            （{activeSquad.unitIds.length}/{maxMembers} 人 · {leaderRankDef.name}）
                          </span>
                        </h3>
                        <button
                          onClick={() => {
                            setRenamingSquadId(activeSquad.id);
                            setRenameDraft(activeSquad.name);
                          }}
                          className="text-[10px] px-2 py-0.5 rounded bg-black/45 hover:bg-[#3a2f22] text-[#fde68a] border border-[#b99b63]/40 flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          改名
                        </button>
                      </>
                    )}
                    {!inBattle && (
                      <button
                        onClick={() => autoEquipUnits(activeSquad.unitIds)}
                        className="text-[10px] px-2 py-0.5 rounded bg-[#2d3818] hover:bg-[#3f4f22] text-[#bef264] border border-[#84cc16]/45 flex items-center gap-1 cursor-pointer"
                      >
                        <Wand2 className="w-3 h-3" />
                        本队一键配装
                      </button>
                    )}
                    {!inBattle && squads.length > 1 && (
                      <button
                        onClick={() => disbandSquad(activeSquad.id)}
                        className="text-[10px] px-2 py-0.5 rounded bg-[#3a1616] hover:bg-[#5c1919] text-[#fca5a5] border border-[#b94a48]/50 cursor-pointer"
                      >
                        解散小队
                      </button>
                    )}
                  </div>
                  <div className="text-xs text-[#a8997e] mt-0.5">
                    移动力 <span className="text-[#93c5fd] font-bold">{mobility.moveRange} 格</span>
                    <span className="mx-1.5">·</span>
                    接战射程{' '}
                    <span className="text-[#fca5a5] font-bold">
                      {mobility.attackRange.min}-{mobility.attackRange.max} 格
                    </span>
                    <span className="mx-1.5">·</span>
                    官职光环：<span className="text-[#fde047]">{leaderRankDef.auraDescription}</span>
                  </div>
                </div>
                {selectedUnitId && (
                  <div className="text-xs px-3 py-1.5 rounded bg-[#4e3819] border border-[#fbbf24] text-[#fef3c7] shrink-0">
                    已选中：{units[selectedUnitId]?.name}（点击 3×3 格位部署或互换）
                  </div>
                )}
              </div>

              {/* Squad Doctrine Selector & Upgrade Bar */}
              <div className="panel-stone rounded p-2.5 flex flex-wrap items-center justify-between gap-2 border border-[#b99b63]/35">
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  <span className="text-xs font-bold text-[#fde68a] shrink-0">战团阵法：</span>
                  <select
                    disabled={inBattle}
                    value={activeDoctrineId}
                    onChange={(e) =>
                      setSquadDoctrine(activeSquad.id, e.target.value as SquadDoctrineId)
                    }
                    className="bg-[#171310] border border-[#8e7447]/50 rounded px-2 py-1 text-xs text-[#f6ebd4]"
                  >
                    {allDoctrines.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.name}（{doc.levels[0].summary}）
                      </option>
                    ))}
                  </select>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-[#3a2c17] text-[#fbbf24] font-bold shrink-0">
                    Lv.{activeDoctrineLv}/3
                  </span>
                  {activeDoctrine && (
                    <span className="text-[11px] text-[#cbbda4]">
                      当前效果：{activeDoctrine.levels[activeDoctrineLv - 1].summary}
                    </span>
                  )}
                </div>
                {!inBattle && nextDocCost !== null && (
                  <button
                    disabled={gold < nextDocCost}
                    onClick={() => upgradeSquadDoctrine(activeSquad.id)}
                    className="btn-gold px-2.5 py-1 rounded text-[11px] font-bold shrink-0 cursor-pointer disabled:opacity-45"
                  >
                    升至 Lv.{activeDoctrineLv + 1}（{nextDocCost} G）
                  </button>
                )}
              </div>

              {/* Column Headers */}
              <div className="grid grid-cols-3 gap-2.5 text-center text-xs font-semibold text-[#b8a789]">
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
              <div className="grid grid-cols-3 gap-2.5">
                {([0, 1, 2] as GridRow[]).map((row) =>
                  ([0, 1, 2] as GridCol[]).map((col) => {
                    const occupant = activeSquad.unitIds
                      .map((id) => units[id])
                      .find((u) => u && u.row === row && u.col === col);
                    const cls = occupant ? classRegistry.get(occupant.classId) : null;
                    const isPicked = occupant && occupant.id === selectedUnitId;
                    const isLeader = occupant && activeSquad.leaderUnitId === occupant.id;
                    const promoReady = occupant ? canPromoteUnit(occupant).ok : false;
                    const maxLvl = occupant ? getClassMaxLevel(occupant.classId) : 20;

                    return (
                      <div
                        key={`${row}_${col}`}
                        onClick={() => handleCellClick(row, col)}
                        className={`relative h-[154px] rounded-md border p-2 transition flex flex-col justify-between cursor-pointer ${
                          isPicked
                            ? 'bg-[#42321e] border-[#fbbf24] ring-2 ring-[#fbbf24]/50'
                            : promoReady
                            ? 'panel-stone border-[#fbbf24] shadow-[0_0_12px_rgba(251,191,36,0.25)]'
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
                                className="w-11 h-[66px] object-contain rounded border border-[#b99b63]/40 bg-black/50 shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-1">
                                  <div className="flex items-center gap-1 min-w-0">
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
                                  {/* Crisp non-truncating Level Badge */}
                                  <span
                                    className={`text-[10px] px-1.5 py-0.5 rounded font-bold shrink-0 ${
                                      promoReady
                                        ? 'bg-[#5c3d11] text-[#fef08a] border border-[#fbbf24]/70'
                                        : 'bg-[#172a40] text-[#7dd3fc]'
                                    }`}
                                  >
                                    Lv.{occupant.level}/{maxLvl}
                                  </span>
                                </div>
                                <div className="text-[11px] text-[#d4af37] truncate mt-0.5">
                                  [{cls.tier}阶] {cls.name}
                                </div>
                                <div className="text-[10px] text-[#a3947a] mt-0.5 flex items-center justify-between">
                                  <span>
                                    HP {occupant.currentHp}/{occupant.maxHp}
                                  </span>
                                  <span className="text-[#c8baa0]">
                                    {occupant.weaponUid ? '⚔' : ''}
                                    {occupant.accessoryUid ? '💍' : ''}
                                  </span>
                                </div>
                                <div className="w-full h-1.5 bg-black/70 rounded overflow-hidden mt-1">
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

                            {/* Card Action Row with Direct Golden Promotion Button */}
                            <div
                              className="flex items-center justify-between gap-1 pt-1 border-t border-white/10"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {promoReady ? (
                                <button
                                  onClick={() => setInspectedUnitId(occupant.id)}
                                  className="text-[10px] px-2 py-0.5 rounded bg-gradient-to-r from-[#b45309] to-[#d97706] hover:brightness-110 text-[#fef9c3] font-bold flex items-center gap-0.5 cursor-pointer shadow"
                                >
                                  <Sparkles className="w-3 h-3" />
                                  可晋级！
                                </button>
                              ) : (
                                <button
                                  onClick={() => setInspectedUnitId(occupant.id)}
                                  className="text-[10px] px-1.5 py-0.5 rounded bg-black/50 hover:bg-[#3a2f22] text-[#e8d9b8] flex items-center gap-0.5 cursor-pointer"
                                >
                                  <Info className="w-3 h-3 text-[#d4af37]" />
                                  详情/装备
                                </button>
                              )}
                              {!inBattle && !isLeader && (
                                <button
                                  onClick={() => setSquadLeader(activeSquad.id, occupant.id)}
                                  className="text-[10px] px-1.5 py-0.5 rounded bg-black/50 hover:bg-[#3a2f22] text-[#fbbf24] cursor-pointer"
                                  title={`任命队长（官职上限 ${getOfficerRankDef(occupant.officerRank).maxMembers} 人）`}
                                >
                                  任队长
                                </button>
                              )}
                              {!inBattle && (
                                <button
                                  onClick={() => removeUnitFromSquad(activeSquad.id, occupant.id)}
                                  className="text-[10px] p-1 rounded bg-black/50 hover:bg-[#5c1919] text-[#f87171] cursor-pointer"
                                  title="移回预备营"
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

            {/* Right: Barracks Reserve Pool */}
            <div className="border-l border-[#b99b63]/25 p-3.5 overflow-y-auto bg-black/20">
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
                    const promoReady = canPromoteUnit(u).ok;
                    const maxLvl = getClassMaxLevel(u.classId);
                    const rDef = getOfficerRankDef(u.officerRank);
                    return (
                      <div
                        key={u.id}
                        onClick={() => !inBattle && setSelectedUnitId(isPicked ? null : u.id)}
                        className={`p-2 rounded border transition cursor-pointer ${
                          isPicked
                            ? 'bg-[#42321e] border-[#fbbf24]'
                            : promoReady
                            ? 'panel-stone border-[#fbbf24]'
                            : 'panel-stone hover:border-[#b99b63]/60'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <img
                            src={getPortraitDataUrlSync(u.classId)}
                            alt={cls.name}
                            className="w-10 h-[58px] object-contain rounded border border-[#b99b63]/35 bg-black/40 shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-bold text-xs text-[#f5ead4] truncate flex items-center gap-1">
                                {u.isProtagonist && (
                                  <Star className="w-3 h-3 text-[#fde047] fill-[#fde047] shrink-0" />
                                )}
                                <span className="truncate">{u.name}</span>
                              </span>
                              <span
                                className={`text-[10px] px-1.5 py-0.5 rounded font-bold shrink-0 ${
                                  promoReady
                                    ? 'bg-[#5c3d11] text-[#fef08a] border border-[#fbbf24]/70'
                                    : 'bg-[#172a40] text-[#7dd3fc]'
                                }`}
                              >
                                Lv.{u.level}/{maxLvl}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#d4af37] truncate">
                              [{cls.tier}阶] {cls.name}
                            </div>
                            <div className="text-[10px] text-[#a3947a]">
                              {rDef.name}(限{rDef.maxMembers}人) · HP {u.currentHp}/{u.maxHp}
                            </div>
                          </div>
                        </div>

                        <div
                          className="flex items-center justify-between gap-1 mt-1.5 pt-1.5 border-t border-white/10"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {promoReady ? (
                            <button
                              onClick={() => setInspectedUnitId(u.id)}
                              className="text-[10px] px-2 py-0.5 rounded bg-gradient-to-r from-[#b45309] to-[#d97706] text-[#fef9c3] font-bold flex items-center gap-0.5 cursor-pointer"
                            >
                              <Sparkles className="w-3 h-3" />
                              立即晋级
                            </button>
                          ) : (
                            <button
                              onClick={() => setInspectedUnitId(u.id)}
                              className="text-[10px] px-1.5 py-0.5 rounded bg-black/45 hover:bg-[#3a2f22] text-[#e8d9b8] flex items-center gap-0.5 cursor-pointer"
                            >
                              <Info className="w-3 h-3 text-[#d4af37]" />
                              详情
                            </button>
                          )}

                          {!inBattle && !u.isProtagonist && (
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => dismissReserveUnit(u.id, 'gold')}
                                className="text-[10px] px-1.5 py-0.5 rounded bg-[#2a2214] hover:bg-[#4a3a1d] text-[#fde68a] border border-[#b99b63]/35 flex items-center gap-0.5 cursor-pointer"
                                title="遣散该佣兵并回收军费金币"
                              >
                                <Coins className="w-3 h-3" />
                                换G
                              </button>
                              <button
                                onClick={() => dismissReserveUnit(u.id, 'xp')}
                                className="text-[10px] px-1.5 py-0.5 rounded bg-[#14273a] hover:bg-[#1e3d5c] text-[#7dd3fc] border border-[#38bdf8]/35 flex items-center gap-0.5 cursor-pointer"
                                title="退居二线担任教官：全军现役成员获得实战经验值"
                              >
                                <BookOpen className="w-3 h-3" />
                                换经验
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 2: THREE KINGDOMS OFFICER RANKS ==================== */}
        {tab === 'ranks' && (
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* Rank Quotas Overview Strip */}
            <div>
              <div className="text-xs uppercase tracking-widest text-[#d4af37] font-display mb-2">
                第 {act} 幕 · 铁誓军团官职编制总览（封授与调整完全免费）
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                {OFFICER_RANKS.map((r) => {
                  const quota = getRankQuotaForChapter(r.id, act);
                  const used = usedRankCounts[r.id] ?? 0;
                  const unlocked = quota > 0;
                  return (
                    <div
                      key={r.id}
                      className={`rounded p-2.5 border text-xs ${
                        unlocked
                          ? 'panel-stone border-[#c8a45c]/50'
                          : 'bg-black/40 border-white/10 opacity-55'
                      }`}
                    >
                      <div className="font-bold text-[#fde68a] flex items-center justify-between">
                        <span>{r.name}</span>
                        <span className="text-[11px] text-[#93c5fd]">限 {r.maxMembers} 人</span>
                      </div>
                      <div className="text-[10px] text-[#cbbda4] mt-1">{r.auraDescription}</div>
                      <div className="mt-1.5 text-[10px] font-semibold">
                        {r.id === 'unranked' ? (
                          <span className="text-[#86efac]">名额：不限</span>
                        ) : unlocked ? (
                          <span className={used >= quota ? 'text-[#f87171]' : 'text-[#4ade80]'}>
                            已封：{used} / {quota} 席
                          </span>
                        ) : (
                          <span className="text-[#9b8d75]">第 {r.unlockChapter} 章解锁</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* All Units Officer Assignment Table */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {allUnitsSorted.map((u) => {
                const cls = classRegistry.get(u.classId);
                if (!cls) return null;
                const currentRank = u.officerRank ?? 'unranked';
                const rDef = getOfficerRankDef(currentRank);
                const sqInfo = squadNameByUnitId[u.id];
                const promoReady = canPromoteUnit(u).ok;
                const maxLvl = getClassMaxLevel(u.classId);

                return (
                  <div
                    key={u.id}
                    className={`panel-stone rounded p-3 flex items-center gap-3 border ${
                      promoReady ? 'border-[#fbbf24]' : 'border-[#8e7447]/35'
                    }`}
                  >
                    <img
                      src={getPortraitDataUrlSync(u.classId)}
                      alt={cls.name}
                      className="w-11 h-[66px] object-contain rounded border border-[#b99b63]/35 bg-black/40 shrink-0"
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold text-xs text-[#f6ebd4] truncate flex items-center gap-1">
                          {u.isProtagonist && (
                            <Star className="w-3 h-3 text-[#fde047] fill-[#fde047] shrink-0" />
                          )}
                          <span className="truncate">{u.name}</span>
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#172a40] text-[#7dd3fc] font-bold shrink-0">
                          Lv.{u.level}/{maxLvl}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#d4af37] truncate">
                        [{cls.tier}阶] {cls.name} ·{' '}
                        <span className="text-[#a8997e]">
                          {sqInfo
                            ? `${sqInfo.squadName}${sqInfo.isLeader ? '(队长)' : ''}`
                            : '预备营'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          disabled={inBattle}
                          value={currentRank}
                          onChange={(e) =>
                            assignOfficerRank(u.id, e.target.value as OfficerRankId)
                          }
                          className="flex-1 min-w-0 bg-[#171310] border border-[#b99b63]/50 rounded px-2 py-1 text-[11px] text-[#fde68a] font-semibold"
                        >
                          {OFFICER_RANKS.map((r) => {
                            const q = getRankQuotaForChapter(r.id, act);
                            const used = usedRankCounts[r.id] ?? 0;
                            const isCurr = r.id === currentRank;
                            const disabled =
                              !isCurr && r.id !== 'unranked' && (q <= 0 || used >= q);
                            return (
                              <option key={r.id} value={r.id} disabled={disabled}>
                                {r.name}（限{r.maxMembers}人
                                {r.id === 'unranked'
                                  ? ''
                                  : q <= 0
                                  ? ` · 第${r.unlockChapter}章解锁`
                                  : ` · ${used}/${q}`}
                                ）
                              </option>
                            );
                          })}
                        </select>
                        {promoReady && (
                          <button
                            onClick={() => setInspectedUnitId(u.id)}
                            className="px-2 py-1 rounded bg-[#b45309] text-[#fef9c3] text-[10px] font-bold shrink-0 flex items-center gap-0.5 cursor-pointer"
                          >
                            <ArrowUpRight className="w-3 h-3" />
                            晋级
                          </button>
                        )}
                      </div>
                      <div className="text-[10px] text-[#9b8d75] truncate">{rDef.auraDescription}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== TAB 3: PERSONAL EQUIPMENT ARMORY ==================== */}
        {tab === 'armory' && (
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs">
                {(
                  [
                    ['all', '全部军械'],
                    ['weapon', '主武器'],
                    ['accessory', '随身饰品'],
                    ['unequipped', '未装备'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    onClick={() => setArmoryFilter(k)}
                    className={`px-3 py-1 rounded border cursor-pointer ${
                      armoryFilter === k
                        ? 'bg-[#4e3819] border-[#fbbf24] text-[#fef08a] font-bold'
                        : 'panel-stone text-[#c9b99b]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {!inBattle && (
                <button
                  onClick={() => autoEquipUnits()}
                  className="btn-gold px-3.5 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  全军精准配装（仅配无主装备给第一优先职业空位）
                </button>
              )}
            </div>

            {armoryItems.length === 0 ? (
              <div className="panel-stone rounded p-8 text-center text-sm text-[#9b8d75]">
                当前筛选下暂无军械。可在战后奖励、战场宝箱或黑市商会中获得强力武器与饰品！
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {armoryItems.map(({ inst, def, holder }) => {
                  const enhLv = inst.enhanceLevel ?? 0;
                  const forgeCosts = [60, 100, 155, 220, 310];
                  const nextCost = enhLv < 5 ? forgeCosts[enhLv] : null;
                  return (
                  <div
                    key={inst.uid}
                    className="panel-stone rounded p-3 flex flex-col justify-between gap-2 border border-[#8e7447]/40"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-[#f6ebd4]">
                          {def.name}
                          {enhLv > 0 && (
                            <span className="ml-1.5 text-xs px-1.5 py-0.5 rounded bg-[#5c3d11] text-[#fef08a] border border-[#fbbf24]/60">
                              +{enhLv}
                            </span>
                          )}
                        </span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded border font-semibold shrink-0 ${
                            RARITY_BADGE[def.rarity] ?? RARITY_BADGE.common
                          }`}
                        >
                          {def.slot === 'weapon' ? '武器' : '饰品'} ·{' '}
                          {def.rarity === 'legendary'
                            ? '传说'
                            : def.rarity === 'rare'
                            ? '稀有'
                            : '普通'}
                        </span>
                      </div>
                      <p className="text-xs text-[#cbbda4] mt-1">{def.description}</p>
                      {enhLv > 0 && (
                        <div className="text-[10px] text-[#fde047] mt-1">
                          🔥 铁匠精炼 +{enhLv}：全部数值词条额外 +{enhLv * 22}%！
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-white/10">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-[#a8997e] shrink-0">
                          {holder ? `已佩戴：${holder.unitName}` : '库存闲置'}
                        </span>
                        {!inBattle && (
                          <select
                            value={holder?.unitId ?? ''}
                            onChange={(e) => {
                              const targetUid = e.target.value;
                              if (!targetUid) {
                                if (holder) unequipItem(holder.unitId, def.slot);
                              } else {
                                equipItem(targetUid, inst.uid);
                              }
                            }}
                            className="flex-1 min-w-0 bg-[#171310] border border-[#8e7447]/45 rounded px-2 py-1 text-[11px] text-[#f5ead4]"
                          >
                            <option value="">-- 卸下回库 --</option>
                            {allUnitsSorted.map((u) => {
                              const c = classRegistry.get(u.classId);
                              return (
                                <option key={u.id} value={u.id}>
                                  {u.name}（{c?.name ?? ''} · Lv.{u.level}）
                                </option>
                              );
                            })}
                          </select>
                        )}
                      </div>
                      {!inBattle && nextCost !== null && (
                        <button
                          disabled={gold < nextCost}
                          onClick={() => enhanceEquipment(inst.uid)}
                          className="btn-iron hover:border-[#fbbf24] w-full py-1 rounded text-[11px] font-semibold text-[#fde68a] cursor-pointer disabled:opacity-40"
                        >
                          🔨 铁匠精炼强化至 +{enhLv + 1}（{nextCost} G）
                        </button>
                      )}
                      {enhLv >= 5 && (
                        <div className="text-center text-[10px] text-[#fde047] font-bold py-0.5">
                          ★ 已达神兵满级精炼 +5
                        </div>
                      )}
                    </div>
                  </div>
                );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
