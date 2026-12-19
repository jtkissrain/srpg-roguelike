// ============================================================================
// Three Kingdoms Inspired Officer Rank & Commission System (src/data/ranks.ts)
// Anyone can lead a squad; Officer Rank determines squad cap (3..9) & command aura!
// ============================================================================

import type { OfficerRankDef, OfficerRankId } from '../engine/types';

export const OFFICER_RANKS: OfficerRankDef[] = [
  {
    id: 'unranked',
    order: 0,
    name: '散兵伍长',
    grade: '未受封',
    maxMembers: 3,
    unlockChapter: 1,
    auraDescription: '无官职光环，最多率领 3 名部下成军。',
    aura: {},
  },
  {
    id: 'banner_officer',
    order: 1,
    name: '旗官',
    grade: '从七品',
    maxMembers: 4,
    unlockChapter: 1,
    auraDescription: '本队全员生命上限 +5%，最多率领 4 人。',
    aura: { hpPct: 5 },
  },
  {
    id: 'captain',
    order: 2,
    name: '校尉',
    grade: '正六品',
    maxMembers: 5,
    unlockChapter: 2,
    auraDescription: '本队全员物攻与魔强 +5%，最多率领 5 人。',
    aura: { atkMagPct: 5 },
  },
  {
    id: 'commandant',
    order: 3,
    name: '都尉',
    grade: '正五品',
    maxMembers: 6,
    unlockChapter: 3,
    auraDescription: '本队全员双防 +6%、生命 +6%，最多率领 6 人。',
    aura: { hpPct: 6, defResPct: 6 },
  },
  {
    id: 'deputy_general',
    order: 4,
    name: '偏将军',
    grade: '正四品',
    maxMembers: 7,
    unlockChapter: 4,
    auraDescription: '本队全员物攻/魔强 +8%、速度 +2，最多率领 7 人。',
    aura: { atkMagPct: 8, spdBonus: 2 },
  },
  {
    id: 'garrison_general',
    order: 5,
    name: '镇军将军',
    grade: '正三品',
    maxMembers: 8,
    unlockChapter: 5,
    auraDescription: '本队全员全属性 +10%、大地图移动力 +1，最多率领 8 人。',
    aura: { allStatsPct: 10, moveRangeBonus: 1 },
  },
  {
    id: 'grand_general',
    order: 6,
    name: '铁誓大将军',
    grade: '正一品',
    maxMembers: 9,
    unlockChapter: 6,
    auraDescription: '满编九宫大军（9人）！本队全属性 +14%、移动 +1、远程射程 +1。',
    aura: { allStatsPct: 14, moveRangeBonus: 1, rangedRangeBonus: 1 },
  },
];

export const OFFICER_RANK_MAP: Record<OfficerRankId, OfficerRankDef> = OFFICER_RANKS.reduce(
  (acc, r) => {
    acc[r.id] = r;
    return acc;
  },
  {} as Record<OfficerRankId, OfficerRankDef>
);

export function getOfficerRankDef(rankId?: OfficerRankId): OfficerRankDef {
  return OFFICER_RANK_MAP[rankId ?? 'unranked'] ?? OFFICER_RANK_MAP.unranked;
}

/**
 * Progressive Officer Commission Quotas by Chapter (Ch.1..12 + Endless Ch.13+):
 * Unranked is unlimited; higher ranks unlock step-by-step from Ch.1 through Ch.12 & Endless!
 */
export function getRankQuotaForChapter(rankId: OfficerRankId, chapter: number): number {
  const ch = Math.max(1, chapter);
  switch (rankId) {
    case 'unranked':
      return 99;
    case 'banner_officer':
      return ch >= 3 ? 4 : ch === 2 ? 3 : 2;
    case 'captain':
      return ch >= 4 ? 4 : ch === 3 ? 3 : ch === 2 ? 2 : 0;
    case 'commandant':
      return ch >= 7 ? 4 : ch >= 5 ? 3 : ch === 4 ? 2 : ch === 3 ? 1 : 0;
    case 'deputy_general':
      return ch >= 10 ? 4 : ch >= 7 ? 3 : ch >= 5 ? 2 : ch === 4 ? 1 : 0;
    case 'garrison_general':
      return ch >= 10 ? 4 : ch >= 8 ? 3 : ch >= 6 ? 2 : ch === 5 ? 1 : 0;
    case 'grand_general':
      return ch >= 12 ? 3 : ch >= 9 ? 2 : ch >= 6 ? 1 : 0;
  }
}
