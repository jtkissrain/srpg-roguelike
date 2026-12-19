import React, { useMemo, useState } from 'react';
import { Gem, Search, Shield, X } from 'lucide-react';
import type { RelicDef } from '../engine/types';
import { relicRegistry } from '../engine/registries';
import { computeAggregateRelicBonuses, RELIC_AGGREGATE_CAPS } from '../engine/statCalculator';
import { RELIC_RARITY_STYLES } from './relicStyles';

interface RelicInventoryModalProps {
  relicIds: readonly string[];
  onClose: () => void;
}

function getRelicCategoryTags(relic: RelicDef): string[] {
  const tags: string[] = [];
  const m = relic.modifiers;
  if (m.statBonus?.ap || m.statBonus?.pp || m.killGainAp) tags.push('行动点');
  if (m.statBonus && (m.statBonus.atk || m.statBonus.mag || m.statBonus.crit || m.statBonus.acc)) {
    tags.push('输出属性');
  }
  if (m.statBonus && (m.statBonus.maxHp || m.statBonus.def || m.statBonus.res || m.statBonus.eva)) {
    tags.push('生存防御');
  }
  if (m.roleStatBonus) tags.push(`职业专精(${m.roleStatBonus.role})`);
  if (
    m.damageBonusPct ||
    m.firstHitDamageBonusPct ||
    m.backRowDamageBonusPct ||
    m.counterDamageBonusPct ||
    m.lowHpDamageBonusPct
  ) {
    tags.push('战斗增伤');
  }
  if (m.dotDamageBonusPct) tags.push('异常持续');
  if (m.guardBonusReductionPct || m.overhealToShieldPct || m.cheatDeathOnce || m.cleanseOnRoundEnd) {
    tags.push('防守机制');
  }
  if (m.lifestealPct || m.killHealPct || m.healAfterBattlePct) tags.push('续航回血');
  if (m.moveRangeBonus || m.attackRangeBonus || m.terrainDefMult) tags.push('大地图战术');
  if (m.xpBonusPct || m.goldBonusPct || m.captureGoldBonusPct) tags.push('经验/经济');
  if (m.startingStatus) tags.push('开战增益');
  return tags.length > 0 ? tags : ['通用圣物'];
}

export const RelicInventoryModal: React.FC<RelicInventoryModalProps> = ({ relicIds, onClose }) => {
  const [rarityFilter, setRarityFilter] = useState<'all' | 'legendary' | 'rare' | 'common'>('all');
  const [query, setQuery] = useState('');

  const ownedRelics = useMemo(() => {
    const rarityOrder: Record<RelicDef['rarity'], number> = {
      legendary: 3,
      rare: 2,
      common: 1,
    };
    return relicIds
      .map((id) => relicRegistry.get(id))
      .filter((r): r is RelicDef => Boolean(r))
      .sort((a, b) => rarityOrder[b.rarity] - rarityOrder[a.rarity] || a.name.localeCompare(b.name, 'zh'));
  }, [relicIds]);

  const filteredRelics = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ownedRelics.filter((r) => {
      if (rarityFilter !== 'all' && r.rarity !== rarityFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.englishName.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q)
      );
    });
  }, [ownedRelics, rarityFilter, query]);

  const counts = useMemo(
    () => ({
      all: ownedRelics.length,
      legendary: ownedRelics.filter((r) => r.rarity === 'legendary').length,
      rare: ownedRelics.filter((r) => r.rarity === 'rare').length,
      common: ownedRelics.filter((r) => r.rarity === 'common').length,
    }),
    [ownedRelics]
  );

  const agg = useMemo(() => computeAggregateRelicBonuses(relicIds), [relicIds]);
  const cap = RELIC_AGGREGATE_CAPS;

  const summaryItems: Array<{ label: string; cur: string; max: string; capped: boolean }> = [
    {
      label: '全军生命',
      cur: `+${agg.capped.statBonus.maxHp}`,
      max: `+${cap.maxHp}`,
      capped: agg.raw.statBonus.maxHp > cap.maxHp,
    },
    {
      label: '物攻 / 魔强',
      cur: `+${agg.capped.statBonus.atk} / +${agg.capped.statBonus.mag}`,
      max: `+${cap.atk}`,
      capped: agg.raw.statBonus.atk > cap.atk || agg.raw.statBonus.mag > cap.mag,
    },
    {
      label: '物防 / 魔抗',
      cur: `+${agg.capped.statBonus.def} / +${agg.capped.statBonus.res}`,
      max: `+${cap.def}`,
      capped: agg.raw.statBonus.def > cap.def || agg.raw.statBonus.res > cap.res,
    },
    {
      label: '速度 / 暴击',
      cur: `+${agg.capped.statBonus.spd} / +${agg.capped.statBonus.crit}%`,
      max: `+${cap.spd} / +${cap.crit}%`,
      capped: agg.raw.statBonus.spd > cap.spd || agg.raw.statBonus.crit > cap.crit,
    },
    {
      label: '主动 AP / 被动 PP',
      cur: `+${agg.capped.statBonus.ap} / +${agg.capped.statBonus.pp}`,
      max: `+${cap.ap} / +${cap.pp}`,
      capped: agg.raw.statBonus.ap > cap.ap || agg.raw.statBonus.pp > cap.pp,
    },
    {
      label: '全军增伤 / 异常增伤',
      cur: `+${agg.capped.damageBonusPct}% / +${agg.capped.dotDamageBonusPct}%`,
      max: `+${cap.damageBonusPct}% / +${cap.dotDamageBonusPct}%`,
      capped:
        agg.raw.damageBonusPct > cap.damageBonusPct ||
        agg.raw.dotDamageBonusPct > cap.dotDamageBonusPct,
    },
    {
      label: '吸血 / 援护减伤',
      cur: `${Math.round(agg.capped.lifestealPct * 100)}% / +${agg.capped.guardBonusReductionPct}%`,
      max: `${Math.round(cap.lifestealPct * 100)}% / +${cap.guardBonusReductionPct}%`,
      capped:
        agg.raw.lifestealPct > cap.lifestealPct ||
        agg.raw.guardBonusReductionPct > cap.guardBonusReductionPct,
    },
    {
      label: '经验 / 金币 / 战后回血',
      cur: `+${agg.capped.xpBonusPct}% / +${agg.capped.goldBonusPct}% / +${agg.capped.healAfterBattlePct}%`,
      max: `+${cap.xpBonusPct}% / +${cap.goldBonusPct}% / +${cap.healAfterBattlePct}%`,
      capped:
        agg.raw.xpBonusPct > cap.xpBonusPct ||
        agg.raw.goldBonusPct > cap.goldBonusPct ||
        agg.raw.healAfterBattlePct > cap.healAfterBattlePct,
    },
    {
      label: '大地图移动 / 射程',
      cur: `+${agg.capped.moveRangeBonus}格 / +${agg.capped.attackRangeBonus}格`,
      max: `+${cap.moveRangeBonus} / +${cap.attackRangeBonus}`,
      capped:
        agg.raw.moveRangeBonus > cap.moveRangeBonus ||
        agg.raw.attackRangeBonus > cap.attackRangeBonus,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/78 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="panel-parchment rounded-lg w-[1080px] max-w-[96vw] max-h-[88vh] flex flex-col overflow-hidden shadow-2xl border border-[#b99b63]/65"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-5 py-3.5 border-b border-[#b99b63]/30 bg-black/40 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Gem className="w-5 h-5 text-[#c084fc]" />
            <div>
              <h2 className="text-lg font-bold text-[#f6ebd4]">
                军团圣物总览表（已持有 {ownedRelics.length} 件）
              </h2>
              <p className="text-xs text-[#a8997e]">
                为防止中后期数值崩坏，全军遗物叠加设有科学上限（标注「已达上限」即按平衡封顶值生效，总战力稳定控制在裸装 3~4 倍）。
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="btn-iron p-2 rounded cursor-pointer"
            title="关闭遗物表"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Aggregate Effective Bonus Summary */}
        <div className="shrink-0 px-5 py-3 border-b border-[#b99b63]/20 bg-[#15110d]/90">
          <div className="text-[10px] uppercase tracking-[0.2em] text-[#d4af37] font-display mb-2">
            ACTIVE RELIC SUMMARY · 当前全军遗物生效汇总（含平衡上限）
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {summaryItems.map((item) => (
              <div
                key={item.label}
                className={`rounded px-2.5 py-1.5 border text-xs ${
                  item.capped
                    ? 'bg-[#362411]/70 border-[#fbbf24]/55'
                    : 'bg-black/45 border-[#8e7447]/30'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[10px] text-[#a8997e]">
                  <span>{item.label}</span>
                  {item.capped && (
                    <span className="text-[9px] px-1 rounded bg-[#5c3610] text-[#fde047] font-bold">
                      上限
                    </span>
                  )}
                </div>
                <div className="font-bold text-[#f6ebd4] mt-0.5 font-mono text-[11px]">
                  {item.cur}{' '}
                  <span className="text-[10px] font-normal text-[#8e7f68]">/ {item.max}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="shrink-0 px-5 py-2.5 border-b border-[#b99b63]/20 bg-black/25 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all', label: `全部 (${counts.all})`, cls: '' },
                { id: 'legendary', label: `传说 (${counts.legendary})`, cls: 'text-[#d8b4fe]' },
                { id: 'rare', label: `稀有 (${counts.rare})`, cls: 'text-[#93c5fd]' },
                { id: 'common', label: `普通 (${counts.common})`, cls: 'text-[#86efac]' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setRarityFilter(f.id)}
                className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                  rarityFilter === f.id ? 'btn-gold' : `btn-iron ${f.cls}`
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#a8997e] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索遗物名或效果..."
              className="bg-black/50 border border-[#8e7447]/45 rounded pl-8 pr-3 py-1 text-xs text-[#f6ebd4] w-56 focus:outline-none focus:border-[#fbbf24]"
            />
          </div>
        </div>

        {/* Dedicated Relic Table */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-3">
          {filteredRelics.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#a8997e]">
              {ownedRelics.length === 0
                ? '尚未获得任何遗物，通关精英战、铁誓祭坛或前往黑市即可收集圣物。'
                : '没有符合筛选条件的遗物。'}
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-[#1a1410] z-10 border-b border-[#b99b63]/40 text-[#d4af37]">
                <tr>
                  <th className="py-2.5 px-2.5 w-10">#</th>
                  <th className="py-2.5 px-2.5 w-20">品质</th>
                  <th className="py-2.5 px-2.5 w-48">遗物名称</th>
                  <th className="py-2.5 px-2.5 w-40">效果分类</th>
                  <th className="py-2.5 px-2.5">详细效果说明</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredRelics.map((relic, idx) => {
                  const style = RELIC_RARITY_STYLES[relic.rarity];
                  const tags = getRelicCategoryTags(relic);
                  return (
                    <tr key={relic.id} className="hover:bg-white/[0.03] transition">
                      <td className="py-2.5 px-2.5 text-[#8e7f68] font-mono">{idx + 1}</td>
                      <td className="py-2.5 px-2.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold ${style.bgClass} ${style.borderClass} ${style.textClass}`}
                        >
                          <Shield className="w-2.5 h-2.5" style={{ color: style.iconColor }} />
                          {style.shortLabel}
                        </span>
                      </td>
                      <td className="py-2.5 px-2.5">
                        <div className={`font-bold ${style.textClass}`}>{relic.name}</div>
                        <div className="text-[10px] text-[#7a6d59]">{relic.englishName}</div>
                      </td>
                      <td className="py-2.5 px-2.5">
                        <div className="flex flex-wrap gap-1">
                          {tags.map((t) => (
                            <span
                              key={t}
                              className="px-1.5 py-0.5 rounded bg-black/50 border border-[#8e7447]/35 text-[10px] text-[#cbbda4]"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 text-[#e6dac3] leading-relaxed">
                        {relic.description}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
