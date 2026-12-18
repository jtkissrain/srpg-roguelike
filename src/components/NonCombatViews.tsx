import React from 'react';
import {
  ArrowRight,
  Coins,
  Crown,
  Flame,
  Heart,
  Shield,
  ShoppingBag,
  Skull,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { classRegistry, equipmentRegistry, relicRegistry } from '../engine/registries';
import { TOTAL_CAMPAIGN_ACTS } from '../engine/campaignGenerator';
import { computeUnitStats } from '../engine/statCalculator';
import { getPortraitDataUrlSync } from '../pixi/textureLoader';
import { useGameStore } from '../store/gameStore';
import { RELIC_RARITY_STYLES } from './relicStyles';

export const CampView: React.FC = () => {
  const campRestAll = useGameStore((s) => s.campRestAll);
  const campTrainXp = useGameStore((s) => s.campTrainXp);
  const setShowBarracks = useGameStore((s) => s.setShowBarracks);

  return (
    <div className="h-full w-full flex items-center justify-center p-6 bg-[#0a0908]">
      <div className="panel-parchment rounded-lg p-8 w-[660px] max-w-[94vw] text-center">
        <div className="mx-auto w-14 h-14 rounded-full bg-[#331a0d] border border-[#fb923c] flex items-center justify-center mb-4">
          <Flame className="w-7 h-7 text-[#fb923c]" />
        </div>
        <div className="text-xs uppercase tracking-[0.25em] text-[#b99b63] font-display">
          CAMPFIRE SANCTUARY
        </div>
        <h2 className="text-3xl font-bold text-[#f6ebd4] mt-1">荒野篝火营地</h2>
        <p className="text-sm text-[#c4b49a] mt-2 mb-7">
          夜色降临，篝火驱散了战场寒意。选择一项营地行动（整备与转职随时可打开军营进行）：
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left mb-5">
          <button
            onClick={campRestAll}
            className="panel-stone hover:border-[#4ade80] p-5 rounded-lg transition cursor-pointer group"
          >
            <Heart className="w-6 h-6 text-[#4ade80] mb-2 group-hover:scale-110 transition" />
            <div className="font-bold text-base text-[#f6ebd4]">全军休整疗伤</div>
            <p className="text-xs text-[#b8a990] mt-1">
              所有小队与兵营成员生命值完全恢复至 100%。
            </p>
          </button>

          <button
            onClick={campTrainXp}
            className="panel-stone hover:border-[#fbbf24] p-5 rounded-lg transition cursor-pointer group"
          >
            <Shield className="w-6 h-6 text-[#fbbf24] mb-2 group-hover:scale-110 transition" />
            <div className="font-bold text-base text-[#f6ebd4]">战地特训演练（全军 +130 XP）</div>
            <p className="text-xs text-[#b8a990] mt-1">
              全体在营成员立即获得 +130 实战经验值（受经验遗物加成），加速突破满级与转职高阶！
            </p>
          </button>
        </div>

        <button
          onClick={() => setShowBarracks(true)}
          className="btn-iron px-5 py-2.5 rounded text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <Users className="w-4 h-4 text-[#d4af37]" />
          <span>打开军营编队与高阶转职</span>
        </button>
      </div>
    </div>
  );
};

export const MerchantView: React.FC = () => {
  const gold = useGameStore((s) => s.gold);
  const shopOffers = useGameStore((s) => s.shopOffers);
  const buyShopOffer = useGameStore((s) => s.buyShopOffer);
  const leaveNonCombatNode = useGameStore((s) => s.leaveNonCombatNode);
  const setShowBarracks = useGameStore((s) => s.setShowBarracks);

  return (
    <div className="h-full w-full flex flex-col items-center justify-center p-6 bg-[#0a0908] overflow-y-auto">
      <div className="panel-parchment rounded-lg p-7 w-[920px] max-w-[96vw]">
        <div className="flex items-center justify-between border-b border-[#b99b63]/30 pb-4 mb-5">
          <div className="flex items-center gap-3">
            <ShoppingBag className="w-6 h-6 text-[#fbbf24]" />
            <div>
              <h2 className="text-2xl font-bold text-[#f6ebd4]">黑市行商与佣兵马车</h2>
              <p className="text-xs text-[#a8997e]">
                招募精锐新兵种、购置古老遗物与强力个人军械（每处黑市提供 3 名佣兵 + 3 件遗物 + 3 件军械装备）
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="panel-stone px-4 py-2 rounded font-bold text-[#fbbf24] flex items-center gap-1.5">
              <Coins className="w-4 h-4" />
              <span>{gold} G</span>
            </div>
            <button
              onClick={() => setShowBarracks(true)}
              className="btn-iron px-3.5 py-2 rounded text-xs font-semibold cursor-pointer"
            >
              编队整备
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {shopOffers.map((offer) => {
            const canBuy = !offer.purchased && gold >= offer.price;
            if (offer.kind === 'unit' && offer.unit) {
              const cls = classRegistry.get(offer.unit.classId);
              if (!cls) return null;
              return (
                <div
                  key={offer.id}
                  className="panel-stone rounded-lg p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex gap-3">
                    <img
                      src={getPortraitDataUrlSync(offer.unit.classId)}
                      alt={cls.name}
                      className="w-16 h-24 object-contain rounded border border-[#b99b63]/40 bg-black/50"
                    />
                    <div className="text-xs space-y-1">
                      <div className="font-bold text-sm text-[#f6ebd4]">
                        {offer.unit.name} · Lv.{offer.unit.level}
                      </div>
                      <div className="text-[#fbbf24]">
                        [{cls.tier}阶] {cls.name}
                      </div>
                      <div className="text-[#a8997e]">
                        HP {offer.unit.maxHp} · 移动 {cls.moveRange}格 · AP {cls.baseStats.ap}/PP {cls.baseStats.pp}
                      </div>
                      <p className="text-[#bfb097] line-clamp-2">{cls.description}</p>
                    </div>
                  </div>
                  <button
                    disabled={!canBuy}
                    onClick={() => buyShopOffer(offer.id)}
                    className="btn-gold w-full py-2 rounded text-xs font-bold cursor-pointer"
                  >
                    {offer.purchased ? '已招募' : `雇佣佣兵 · ${offer.price} G`}
                  </button>
                </div>
              );
            }

            if (offer.kind === 'relic' && offer.relicId) {
              const relic = relicRegistry.get(offer.relicId);
              if (!relic) return null;
              const style = RELIC_RARITY_STYLES[relic.rarity];
              return (
                <div
                  key={offer.id}
                  className={`panel-stone rounded-lg p-4 flex flex-col justify-between gap-3 border ${style.borderClass}`}
                >
                  <div>
                    <div className={`text-[10px] uppercase tracking-wider font-display font-bold ${style.textClass}`}>
                      {style.label}
                    </div>
                    <div className={`font-bold text-base mt-1 ${style.textClass}`}>
                      {relic.name}
                    </div>
                    <p className="text-xs text-[#c8baa0] mt-1.5 leading-relaxed">
                      {relic.description}
                    </p>
                  </div>
                  <button
                    disabled={!canBuy}
                    onClick={() => buyShopOffer(offer.id)}
                    className="btn-gold w-full py-2 rounded text-xs font-bold cursor-pointer"
                  >
                    {offer.purchased ? '已购入' : `购买遗物 · ${offer.price} G`}
                  </button>
                </div>
              );
            }

            if (offer.kind === 'equipment' && offer.equipmentDefId) {
              const eq = equipmentRegistry.get(offer.equipmentDefId);
              if (!eq) return null;
              const style = RELIC_RARITY_STYLES[eq.rarity];
              return (
                <div
                  key={offer.id}
                  className={`panel-stone rounded-lg p-4 flex flex-col justify-between gap-3 border ${style.borderClass}`}
                >
                  <div>
                    <div className={`text-[10px] uppercase tracking-wider font-display font-bold ${style.textClass}`}>
                      {eq.slot === 'weapon' ? '⚔ 主武器' : '💍 随身饰品'} · {style.shortLabel}
                    </div>
                    <div className={`font-bold text-base mt-1 ${style.textClass}`}>
                      {eq.name}
                    </div>
                    <p className="text-xs text-[#c8baa0] mt-1.5 leading-relaxed">
                      {eq.description}
                    </p>
                  </div>
                  <button
                    disabled={!canBuy}
                    onClick={() => buyShopOffer(offer.id)}
                    className="btn-gold w-full py-2 rounded text-xs font-bold cursor-pointer"
                  >
                    {offer.purchased ? '已购入' : `购置军械 · ${offer.price} G`}
                  </button>
                </div>
              );
            }

            return null;
          })}
        </div>

        <div className="mt-6 flex justify-end">
          <button
            onClick={leaveNonCombatNode}
            className="btn-crimson px-6 py-2.5 rounded text-sm font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <span>离开黑市，继续行军</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export const ShrineView: React.FC = () => {
  const shrineRelicChoices = useGameStore((s) => s.shrineRelicChoices);
  const chooseShrineRelic = useGameStore((s) => s.chooseShrineRelic);
  const chooseShrineBlessingHeal = useGameStore((s) => s.chooseShrineBlessingHeal);

  return (
    <div className="h-full w-full flex items-center justify-center p-6 bg-[#0a0908]">
      <div className="panel-parchment rounded-lg p-8 w-[780px] max-w-[95vw] text-center">
        <div className="mx-auto w-14 h-14 rounded-full bg-[#241538] border border-[#c084fc] flex items-center justify-center mb-4">
          <Sparkles className="w-7 h-7 text-[#c084fc]" />
        </div>
        <div className="text-xs uppercase tracking-[0.25em] text-[#c084fc] font-display">
          ANCIENT OATH SHRINE
        </div>
        <h2 className="text-3xl font-bold text-[#f6ebd4] mt-1">古老铁誓祭坛</h2>
        <p className="text-sm text-[#c4b49a] mt-2 mb-6">
          古老石碑镌刻着先驱骑士团的铭文，请选择一项神圣赐福：
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-left mb-5">
          {shrineRelicChoices.map((rId) => {
            const r = relicRegistry.get(rId);
            if (!r) return null;
            const style = RELIC_RARITY_STYLES[r.rarity];
            return (
              <button
                key={rId}
                onClick={() => chooseShrineRelic(rId)}
                className={`panel-stone p-4 rounded-lg border transition cursor-pointer flex flex-col justify-between ${style.borderClass}`}
              >
                <div>
                  <div className={`text-[10px] uppercase font-display font-bold ${style.textClass}`}>
                    {style.label}
                  </div>
                  <div className={`font-bold text-base mt-1 ${style.textClass}`}>{r.name}</div>
                  <p className="text-xs text-[#bfb097] mt-1.5 leading-relaxed">
                    {r.description}
                  </p>
                </div>
                <div className="text-xs text-[#d4af37] font-semibold mt-4">选择此遗物 →</div>
              </button>
            );
          })}
        </div>

        <button
          onClick={chooseShrineBlessingHeal}
          className="btn-iron px-6 py-2.5 rounded text-sm font-semibold cursor-pointer"
        >
          或接受英灵祈福：全军回复满血并获得 +115 经验值
        </button>
      </div>
    </div>
  );
};

export const EventView: React.FC = () => {
  const gold = useGameStore((s) => s.gold);
  const activeCampaignEvent = useGameStore((s) => s.activeCampaignEvent);
  const eventOutcomeText = useGameStore((s) => s.eventOutcomeText);
  const resolveCampaignEventChoice = useGameStore((s) => s.resolveCampaignEventChoice);
  const leaveNonCombatNode = useGameStore((s) => s.leaveNonCombatNode);

  if (!activeCampaignEvent) return null;

  return (
    <div className="h-full w-full flex items-center justify-center p-6 bg-[#0a0908] overflow-y-auto">
      <div className="panel-parchment rounded-lg p-8 w-[760px] max-w-[95vw]">
        <div className="flex items-center justify-between border-b border-[#b99b63]/30 pb-4 mb-5">
          <div>
            <div className="text-xs uppercase tracking-[0.25em] text-[#fbbf24] font-display">
              {activeCampaignEvent.subtitle}
            </div>
            <h2 className="text-3xl font-bold text-[#f6ebd4] mt-1">
              {activeCampaignEvent.title}
            </h2>
          </div>
          <div className="panel-stone px-4 py-2 rounded font-bold text-[#fbbf24] flex items-center gap-1.5 shrink-0">
            <Coins className="w-4 h-4" />
            <span>{gold} G</span>
          </div>
        </div>

        <p className="text-sm text-[#e3d5bc] leading-relaxed bg-black/35 p-4 rounded border border-[#b99b63]/25 mb-6">
          {activeCampaignEvent.narrative}
        </p>

        {eventOutcomeText ? (
          <div className="space-y-5 text-center">
            <div className="panel-stone rounded-lg p-5 border border-[#fbbf24]/65 text-base font-bold text-[#fef08a]">
              ✨ {eventOutcomeText}
            </div>
            <button
              onClick={leaveNonCombatNode}
              className="btn-gold px-7 py-2.5 rounded text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <span>继续行军</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {activeCampaignEvent.choices.map((ch) => {
              const cost = ch.costGold ?? 0;
              const affordable = gold >= cost;
              return (
                <button
                  key={ch.id}
                  disabled={!affordable}
                  onClick={() => resolveCampaignEventChoice(ch.id)}
                  className="w-full text-left panel-stone hover:border-[#fbbf24] disabled:opacity-45 rounded-lg p-4 transition cursor-pointer flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="font-bold text-sm text-[#fde68a] flex items-center gap-2">
                      <span>{ch.label}</span>
                      {cost > 0 && (
                        <span className="text-xs px-2 py-0.5 rounded bg-[#4a2f12] text-[#fbbf24]">
                          花费 {cost} G
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#cbbda4] mt-1">{ch.detail}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#d4af37] shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export const VictoryRewardView: React.FC = () => {
  const act = useGameStore((s) => s.act);
  const reward = useGameStore((s) => s.victoryReward);
  const claimRecruitReward = useGameStore((s) => s.claimRecruitReward);
  const claimRelicReward = useGameStore((s) => s.claimRelicReward);
  const claimEquipmentReward = useGameStore((s) => s.claimEquipmentReward);
  const proceedAfterVictoryReward = useGameStore((s) => s.proceedAfterVictoryReward);
  const setShowBarracks = useGameStore((s) => s.setShowBarracks);

  if (!reward) return null;

  return (
    <div className="h-full w-full flex items-center justify-center p-6 bg-[#0a0908] overflow-y-auto">
      <div className="panel-parchment rounded-lg p-7 w-[900px] max-w-[96vw]">
        <div className="text-center border-b border-[#b99b63]/30 pb-5 mb-6">
          <Trophy className="w-10 h-10 text-[#fbbf24] mx-auto mb-2" />
          <div className="text-xs uppercase tracking-[0.28em] text-[#d4af37] font-display">
            {reward.isActBoss ? 'ACT BOSS VANQUISHED' : 'BATTLEFIELD VICTORY'}
          </div>
          <h2 className="text-3xl font-bold text-[#f7ecd5] mt-1">
            {reward.isActBoss ? '关隘告破 · 凯旋大捷' : '战役胜利 · 瓜分战利品'}
          </h2>
          <div className="mt-3 inline-flex items-center gap-4 px-5 py-1.5 rounded-full bg-black/45 border border-[#b99b63]/40 text-sm">
            <span className="text-[#fbbf24] font-bold">+{reward.gold} 金币已入库</span>
            <span className="text-[#7dd3fc]">全军获得 +{reward.xpPerUnit} 战役胜利经验</span>
          </div>
        </div>

        {/* Protagonist Reunion Story (First 4 Victories) OR Standard 1-of-3 Recruit */}
        {reward.protagonistReunion ? (
          <div className="mb-6">
            <div className="text-xs uppercase tracking-widest text-[#fde047] font-display mb-2.5">
              ★ {reward.protagonistReunion.title} · {reward.protagonistReunion.subtitle}{' '}
              {reward.claimedRecruit && '· 已归队'}
            </div>
            <div className="panel-stone border border-[#d4af37]/60 rounded-lg p-4 space-y-3 bg-gradient-to-br from-[#231a12] to-[#130f0c]">
              <div className="space-y-2.5">
                {reward.protagonistReunion.beats.map((b, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-3 p-2.5 rounded bg-black/40 border border-[#8e7447]/25"
                  >
                    {b.classId && (
                      <img
                        src={getPortraitDataUrlSync(b.classId, 'player')}
                        alt={b.speakerName}
                        className="w-11 h-16 object-contain rounded border border-[#b99b63]/40 bg-black/60 shrink-0"
                      />
                    )}
                    <div className="text-xs leading-relaxed">
                      <div className="font-bold text-[#fde68a]">
                        {b.speakerName}{' '}
                        {b.speakerTitle && (
                          <span className="font-normal text-[10px] text-[#a8997e] ml-1">
                            {b.speakerTitle}
                          </span>
                        )}
                      </div>
                      <p className="text-[#eee3cd] mt-1">{b.text}</p>
                    </div>
                  </div>
                ))}
              </div>

              {reward.recruitChoices.map((u) => {
                const cls = classRegistry.get(u.classId);
                if (!cls) return null;
                const uStats = computeUnitStats(u);
                return (
                  <div
                    key={u.id}
                    className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-3 border-t border-[#b99b63]/25"
                  >
                    <div className="flex items-center gap-3.5">
                      <img
                        src={getPortraitDataUrlSync(u.classId)}
                        alt={cls.name}
                        className="w-16 h-24 object-contain rounded border border-[#fbbf24]/60 bg-black/55"
                      />
                      <div className="text-xs space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-base text-[#fde68a]">
                            {u.name} · Lv.{u.level}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#4a3514] border border-[#fbbf24]/60 text-[10px] text-[#fde047] font-bold">
                            铁誓主角团
                          </span>
                        </div>
                        <div className="text-[#fbbf24]">
                          [{cls.tier}阶] {cls.name} · 可独立带队组建新战团
                        </div>
                        <div className="text-[#cbbda4]">
                          HP {uStats.maxHp} · 攻 {uStats.atk} · 魔 {uStats.mag} · 防 {uStats.def} · 速 {uStats.spd}
                        </div>
                        <p className="text-[#bfb097]">{u.bio}</p>
                      </div>
                    </div>
                    <button
                      disabled={reward.claimedRecruit}
                      onClick={() => claimRecruitReward(u.id)}
                      className="btn-gold px-6 py-2.5 rounded text-sm font-bold shrink-0 cursor-pointer"
                    >
                      {reward.claimedRecruit ? '已归队入营' : '迎回同袍入营'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mb-6">
            <div className="text-xs uppercase tracking-widest text-[#d4af37] font-display mb-2.5">
              战后招降 / 招募兵员（三选一） {reward.claimedRecruit && '· 已领取'}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {reward.recruitChoices.map((u) => {
                const cls = classRegistry.get(u.classId);
                if (!cls) return null;
                return (
                  <div
                    key={u.id}
                    className="panel-stone rounded-lg p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div className="flex gap-3">
                      <img
                        src={getPortraitDataUrlSync(u.classId)}
                        alt={cls.name}
                        className="w-14 h-[84px] object-contain rounded border border-[#b99b63]/40 bg-black/50"
                      />
                      <div className="text-xs space-y-0.5">
                        <div className="font-bold text-sm text-[#f6ebd4]">
                          {u.name} · Lv.{u.level}
                        </div>
                        <div className="text-[#fbbf24]">
                          [{cls.tier}阶] {cls.name}
                        </div>
                        <div className="text-[#a8997e]">
                          HP {u.maxHp} · 移动 {cls.moveRange}格
                        </div>
                        <p className="text-[#bfb097] line-clamp-2">{cls.description}</p>
                      </div>
                    </div>
                    <button
                      disabled={reward.claimedRecruit}
                      onClick={() => claimRecruitReward(u.id)}
                      className="btn-gold w-full py-1.5 rounded text-xs font-bold cursor-pointer"
                    >
                      {reward.claimedRecruit ? '已选择兵员' : '招入兵营'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Relic Choice */}
        {reward.relicChoices.length > 0 && (
          <div className="mb-6">
            <div className="text-xs uppercase tracking-widest text-[#d4af37] font-display mb-2.5">
              战利品遗物奖励（三选一） {reward.claimedRelic && '· 已领取'}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {reward.relicChoices.map((rId) => {
                const r = relicRegistry.get(rId);
                if (!r) return null;
                const style = RELIC_RARITY_STYLES[r.rarity];
                return (
                  <button
                    key={rId}
                    disabled={reward.claimedRelic}
                    onClick={() => claimRelicReward(rId)}
                    className={`panel-stone disabled:opacity-50 p-3.5 rounded-lg border text-left transition cursor-pointer ${style.borderClass}`}
                  >
                    <div className={`text-[10px] font-display font-bold ${style.textClass}`}>
                      {style.label}
                    </div>
                    <div className={`font-bold text-sm mt-0.5 ${style.textClass}`}>{r.name}</div>
                    <p className="text-xs text-[#bfb097] mt-1">{r.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Personal Equipment Choice */}
        {reward.equipmentChoices && reward.equipmentChoices.length > 0 && (
          <div className="mb-6">
            <div className="text-xs uppercase tracking-widest text-[#d4af37] font-display mb-2.5">
              战利品个人军械（三选一） {reward.claimedEquipment && '· 已领取'}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {reward.equipmentChoices.map((eqId) => {
                const eq = equipmentRegistry.get(eqId);
                if (!eq) return null;
                const style = RELIC_RARITY_STYLES[eq.rarity];
                return (
                  <button
                    key={eqId}
                    disabled={reward.claimedEquipment}
                    onClick={() => claimEquipmentReward(eqId)}
                    className={`panel-stone disabled:opacity-50 p-3.5 rounded-lg border text-left transition cursor-pointer ${style.borderClass}`}
                  >
                    <div className={`text-[10px] font-display font-bold ${style.textClass}`}>
                      {eq.slot === 'weapon' ? '⚔ 主武器' : '💍 随身饰品'} · {style.shortLabel}
                    </div>
                    <div className={`font-bold text-sm mt-0.5 ${style.textClass}`}>{eq.name}</div>
                    <p className="text-xs text-[#bfb097] mt-1">{eq.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-3 border-t border-[#b99b63]/25">
          <button
            onClick={() => setShowBarracks(true)}
            className="btn-iron px-4 py-2.5 rounded text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Users className="w-4 h-4 text-[#d4af37]" />
            <span>立即打开军营编队</span>
          </button>
          <button
            onClick={proceedAfterVictoryReward}
            className="btn-gold px-7 py-2.5 rounded text-sm font-bold flex items-center gap-2 cursor-pointer"
          >
            <span>
              {reward.isActBoss
                ? reward.isEndlessChapter
                  ? `进军无尽深渊第 ${act + 1} 幕`
                  : act >= TOTAL_CAMPAIGN_ACTS
                  ? '迎向终末凯旋'
                  : '进军下一幕远征'
                : '返回战役路线图'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export const EndScreenView: React.FC<{ victory: boolean }> = ({ victory }) => {
  const startNewRun = useGameStore((s) => s.startNewRun);
  const returnToTitle = useGameStore((s) => s.returnToTitle);
  const enterEndlessExpedition = useGameStore((s) => s.enterEndlessExpedition);

  return (
    <div className="h-full w-full flex items-center justify-center p-6 bg-[#090807]">
      <div className="panel-parchment rounded-lg p-10 w-[580px] max-w-[94vw] text-center">
        {victory ? (
          <Crown className="w-14 h-14 text-[#fbbf24] mx-auto mb-3" />
        ) : (
          <Skull className="w-14 h-14 text-[#ef4444] mx-auto mb-3" />
        )}
        <h2
          className={`text-4xl font-bold ${
            victory ? 'text-[#fde047]' : 'text-[#ef4444]'
          }`}
        >
          {victory ? '铁誓凯旋 · 圣城收复' : '战旗折戟 · 远征终结'}
        </h2>
        <p className="text-sm text-[#c4b49a] mt-3 mb-7 leading-relaxed">
          {victory
            ? '铁誓军团凯旋归来，东境六大要塞尽数光复！若仍意犹未尽，可保留当前全军、官职、装备与遗物，踏入「无尽深渊远征（第 7 幕 → ∞）」，晋升三阶职业、满编 9 人大将军战团，迎战无限升级的深渊军团！'
            : '战团暂时受挫撤回营地。调整 3×3 战阵搭配、官职封授与军械配装，再次吹响铁誓号角吧！'}
        </p>
        {victory && (
          <div className="mb-4">
            <button
              onClick={enterEndlessExpedition}
              className="btn-gold w-full py-3.5 rounded font-bold text-base flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_24px_rgba(251,191,36,0.35)]"
            >
              <Sparkles className="w-5 h-5" />
              <span>踏入无尽深渊远征（第 7 幕 → ∞ · 保留全军与装备）</span>
            </button>
          </div>
        )}
        <div className="flex gap-3 justify-center">
          <button
            onClick={() => startNewRun()}
            className={`${victory ? 'btn-iron' : 'btn-gold'} px-6 py-3 rounded font-bold text-sm cursor-pointer`}
          >
            开启新远征
          </button>
          <button
            onClick={returnToTitle}
            className="btn-iron px-6 py-3 rounded font-semibold text-sm cursor-pointer"
          >
            返回主菜单
          </button>
        </div>
      </div>
    </div>
  );
};
