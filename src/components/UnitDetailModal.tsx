import React, { useState } from 'react';
import { ArrowUpRight, Check, Pencil, Sparkles, Swords, X } from 'lucide-react';
import type { EffectPrimitive, Faction, SkillDef, UnitGender, UnitInstance } from '../engine/types';
import { classRegistry, skillRegistry } from '../engine/registries';
import {
  computeUnitStats,
  getClassMaxLevel,
  STATUS_METADATA,
  xpNeededForLevel,
} from '../engine/statCalculator';
import { canPromoteUnit } from '../engine/rosterManager';
import { getPortraitDataUrlSync } from '../pixi/textureLoader';
import { useGameStore } from '../store/gameStore';

const TRIGGER_LABELS: Record<SkillDef['trigger'], string> = {
  on_turn: '主动回合出手',
  on_battle_start: '开战自动触发',
  on_ally_attacked: '友军受击时援护',
  on_after_ally_attack: '友军攻击后追击',
  on_self_hit: '自身受击后反击',
  on_ally_damaged: '友军受伤后急救',
  on_round_end: '回合结束触发',
};

const PATTERN_LABELS: Record<SkillDef['targetRule']['pattern'], string> = {
  front_first_single: '敌方前排单体',
  any_single_lowest_hp: '生命最低单体',
  any_single_highest_atk: '最高输出单体',
  back_row_first: '优先敌方后排单体',
  front_row: '敌方整列前排',
  back_row: '敌方整列后排',
  pierce_row: '贯穿整行（前→后）',
  cross: '十字范围溅射',
  all: '全体单位',
  trigger_subject: '触发对象',
  self: '自身',
};

export function describeEffectPrimitive(eff: EffectPrimitive): string {
  switch (eff.type) {
    case 'damage': {
      const stat = eff.scalingStat.toUpperCase();
      const type =
        eff.damageType === 'physical' ? '物理' : eff.damageType === 'magical' ? '魔法' : '真实';
      const hits = eff.hits && eff.hits > 1 ? ` ×${eff.hits}连击` : '';
      const pen = eff.ignoreDefPct ? ` · 穿甲${Math.round(eff.ignoreDefPct * 100)}%` : '';
      return `伤害: ${Math.round(eff.power * 100)}% ${stat} (${type})${hits}${pen}`;
    }
    case 'heal':
      return `治疗: ${Math.round(eff.power * 100)}% ${eff.scalingStat.toUpperCase()}`;
    case 'shield':
      return `护盾: ${Math.round(eff.power * 100)}% ${eff.scalingStat.toUpperCase()}`;
    case 'apply_status': {
      const meta = STATUS_METADATA[eff.statusId];
      const chance = eff.chance && eff.chance < 100 ? ` (${eff.chance}%)` : '';
      return `状态: [${meta.name}] ${eff.duration}回合${chance}${eff.targetSelf ? ' (自身)' : ''}`;
    }
    case 'cleanse':
      return `净化: 驱散 ${eff.count} 个负面状态`;
    case 'modify_points':
      return `点数: ${eff.delta > 0 ? '+' : ''}${eff.delta} ${eff.pointType}`;
    case 'guard_intercept':
      return `援护承伤: 减伤 ${Math.round(eff.damageReductionPct * 100)}%`;
  }
}

interface UnitDetailModalProps {
  unit: UnitInstance;
  faction?: Faction;
  canPromote?: boolean;
  canEditProfile?: boolean;
  onClose: () => void;
}

const GENDER_LABELS: Record<UnitGender, string> = {
  male: '男',
  female: '女',
  unknown: '未知',
};

export const UnitDetailModal: React.FC<UnitDetailModalProps> = ({
  unit,
  faction = 'player',
  canPromote = true,
  canEditProfile = false,
  onClose,
}) => {
  const relicIds = useGameStore((s) => s.relicIds);
  const gold = useGameStore((s) => s.gold);
  const promoteRosterUnit = useGameStore((s) => s.promoteRosterUnit);
  const updateUnitProfile = useGameStore((s) => s.updateUnitProfile);

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(unit.name);
  const [editGender, setEditGender] = useState<UnitGender>(unit.gender ?? 'male');
  const [editBio, setEditBio] = useState(unit.bio ?? '');

  const cls = classRegistry.get(unit.classId);
  if (!cls) return null;

  const stats = computeUnitStats(unit, faction === 'player' ? relicIds : []);
  const portraitUrl = getPortraitDataUrlSync(unit.classId, faction);
  const skills = unit.skillIds
    .map((id) => skillRegistry.get(id))
    .filter((sk): sk is SkillDef => Boolean(sk));

  const nextXp = xpNeededForLevel(unit.level);
  const maxLvl = getClassMaxLevel(unit.classId);
  const isMaxLevel = unit.level >= maxLvl;
  const promoteCheck = canPromoteUnit(unit);

  const handleSaveProfile = () => {
    updateUnitProfile(unit.id, {
      name: editName,
      gender: editGender,
      bio: editBio,
    });
    setEditing(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="panel-parchment rounded-lg w-[840px] max-w-[96vw] max-h-[90vh] overflow-y-auto p-6 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 btn-iron p-1.5 rounded cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-6">
          {/* Left: 2:3 Portrait Standee + Promotion Tree */}
          <div className="flex flex-col items-center">
            <div className="w-[200px] aspect-[2/3] rounded overflow-hidden border border-[#b99b63]/50 bg-[#120f0d] shadow-2xl flex items-center justify-center">
              <img
                src={portraitUrl}
                alt={cls.name}
                className="w-full h-full object-contain"
              />
            </div>

            <div className="w-full mt-3 panel-stone rounded p-3 text-xs space-y-1.5">
              <div className="flex justify-between text-[#86efac] font-semibold">
                <span>队长统御力</span>
                <span>{stats.leadership}</span>
              </div>
              <div className="flex justify-between text-[#d4af37] font-semibold">
                <span>编队占用（队长半价）</span>
                <span>
                  {cls.leadershipCost}（队长 {Math.floor(cls.leadershipCost * 0.5)}）
                </span>
              </div>
              <div className="flex justify-between text-[#c8baa0]">
                <span>机动力 / 射程</span>
                <span>
                  {cls.moveRange} 格 / {cls.attackRange.min}-{cls.attackRange.max} 格
                </span>
              </div>
              <div className="flex justify-between text-[#c8baa0]">
                <span>
                  等级 (Lv.{unit.level} / {maxLvl})
                </span>
                <span>{isMaxLevel ? '当前阶位满级' : `${unit.xp} / ${nextXp} XP`}</span>
              </div>
              <div className="w-full h-1.5 bg-black/60 rounded overflow-hidden">
                <div
                  className={`h-full ${isMaxLevel ? 'bg-[#fbbf24]' : 'bg-[#38bdf8]'}`}
                  style={{
                    width: `${isMaxLevel ? 100 : Math.min(100, (unit.xp / nextXp) * 100)}%`,
                  }}
                />
              </div>
              {unit.promotionHistory && unit.promotionHistory.length > 0 && (
                <div className="text-[10px] text-[#d4af37] pt-1 border-t border-white/10">
                  进阶履历：
                  {unit.promotionHistory
                    .map((id) => classRegistry.get(id)?.name ?? id)
                    .join(' → ')}{' '}
                  → {cls.name}
                </div>
              )}
            </div>
          </div>

          {/* Right: Bio, Stats, Skills (Effect Primitives), Promotions */}
          <div className="space-y-4">
            <div>
              {editing ? (
                <div className="panel-stone rounded p-3 space-y-2.5 text-xs">
                  <div className="text-[11px] font-bold text-[#fbbf24]">编辑人物姓名、性别与背景资料</div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-[#a8997e]">角色姓名</label>
                      <input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full mt-0.5 bg-black/50 border border-[#8e7447]/45 rounded px-2.5 py-1.5 text-[#f6ebd4]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-[#a8997e]">性别</label>
                      <select
                        value={editGender}
                        onChange={(e) => setEditGender(e.target.value as UnitGender)}
                        className="w-full mt-0.5 bg-[#171310] border border-[#8e7447]/45 rounded px-2.5 py-1.5 text-[#f6ebd4]"
                      >
                        <option value="male">男</option>
                        <option value="female">女</option>
                        <option value="unknown">未知</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] text-[#a8997e]">人物传记 / 资料</label>
                    <textarea
                      rows={2}
                      value={editBio}
                      onChange={(e) => setEditBio(e.target.value)}
                      className="w-full mt-0.5 bg-black/50 border border-[#8e7447]/45 rounded px-2.5 py-1.5 text-[#f6ebd4]"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => setEditing(false)}
                      className="btn-iron px-3 py-1 rounded text-xs cursor-pointer"
                    >
                      取消
                    </button>
                    <button
                      onClick={handleSaveProfile}
                      className="btn-gold px-3.5 py-1 rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      保存资料
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2.5 flex-wrap pr-8">
                    <h2 className="text-2xl font-bold text-[#f6ebd4]">{unit.name}</h2>
                    <span className="px-2 py-0.5 text-xs rounded bg-[#2a231c] border border-[#8e7447]/45 text-[#d8cab0]">
                      {GENDER_LABELS[unit.gender ?? 'unknown']}
                    </span>
                    <span className="px-2 py-0.5 text-xs rounded bg-[#3a2d1d] border border-[#c8a45c]/50 text-[#f3d286]">
                      {cls.name} · {cls.heraldry.romanTier}阶
                    </span>
                    {unit.isProtagonist && (
                      <span className="px-2 py-0.5 text-[10px] rounded bg-[#4a3514] border border-[#fbbf24]/60 text-[#fde047] font-bold">
                        ★ 铁誓主角团
                      </span>
                    )}
                    {cls.enemyOnly && (
                      <span className="px-2 py-0.5 text-[10px] rounded bg-[#5c1919] text-[#fca5a5]">
                        敌方专属 · 不可转职
                      </span>
                    )}
                    {canEditProfile && (
                      <button
                        onClick={() => {
                          setEditName(unit.name);
                          setEditGender(unit.gender ?? 'male');
                          setEditBio(unit.bio ?? '');
                          setEditing(true);
                        }}
                        className="btn-iron px-2 py-0.5 rounded text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3 text-[#d4af37]" />
                        编辑资料
                      </button>
                    )}
                  </div>
                  {unit.bio && (
                    <p className="text-xs text-[#dfcfb3] mt-1.5 italic leading-relaxed">
                      “{unit.bio}”
                    </p>
                  )}
                  <p className="text-xs text-[#a99b82] mt-1 leading-relaxed">
                    职业特性：{cls.description}
                  </p>
                </>
              )}
            </div>

            {/* Core Combat Attributes */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {[
                { label: '生命', val: `${unit.currentHp}/${stats.maxHp}`, color: 'text-[#4ade80]' },
                { label: '物攻 ATK', val: stats.atk, color: 'text-[#fbbf24]' },
                { label: '魔强 MAG', val: stats.mag, color: 'text-[#c084fc]' },
                { label: '物防 DEF', val: stats.def, color: 'text-[#93c5fd]' },
                { label: '魔抗 RES', val: stats.res, color: 'text-[#67e8f9]' },
                { label: '速度 SPD', val: stats.spd, color: 'text-[#fde68a]' },
                { label: '暴击 CRIT', val: `${stats.crit}%`, color: 'text-[#f87171]' },
                { label: '命中 ACC', val: `${stats.acc}%`, color: 'text-[#e5dcc8]' },
                { label: '闪避 EVA', val: `${stats.eva}%`, color: 'text-[#a3e635]' },
                { label: '主动 AP', val: stats.ap, color: 'text-[#f59e0b]' },
                { label: '被动 PP', val: stats.pp, color: 'text-[#38bdf8]' },
                { label: '统御 LEAD', val: stats.leadership, color: 'text-[#86efac]' },
              ].map((s) => (
                <div key={s.label} className="panel-stone rounded px-2.5 py-2 text-center">
                  <div className="text-[10px] text-[#9b8d75]">{s.label}</div>
                  <div className={`text-sm font-bold font-display mt-0.5 ${s.color}`}>
                    {s.val}
                  </div>
                </div>
              ))}
            </div>

            {/* Data-Driven Effect Primitive Skills */}
            <div>
              <div className="text-xs uppercase tracking-widest text-[#c6a460] font-display mb-2 flex items-center gap-1.5">
                <Swords className="w-3.5 h-3.5" />
                <span>战技与被动连携（Effect Primitives）</span>
              </div>
              <div className="space-y-2">
                {skills.map((sk) => (
                  <div
                    key={sk.id}
                    className="panel-stone rounded p-3 border-l-2"
                    style={{
                      borderLeftColor: sk.kind === 'active' ? '#f59e0b' : '#38bdf8',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-[#f5ead4]">{sk.name}</span>
                        <span
                          className={`px-1.5 py-0.5 text-[10px] rounded font-semibold ${
                            sk.kind === 'active'
                              ? 'bg-[#633c11] text-[#fde68a]'
                              : 'bg-[#103652] text-[#7dd3fc]'
                          }`}
                        >
                          {sk.kind === 'active' ? '主动' : '被动'} · {sk.cost} {sk.costType}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#a3947a]">
                        {TRIGGER_LABELS[sk.trigger]} · {PATTERN_LABELS[sk.targetRule.pattern]}
                      </span>
                    </div>
                    <p className="text-xs text-[#cbbda4] mt-1">{sk.description}</p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {sk.effects.map((ef, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] px-2 py-0.5 rounded bg-black/45 border border-[#8e7447]/35 text-[#dcd0ba]"
                        >
                          {describeEffectPrimitive(ef)}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Class Promotion Tree */}
            {cls.promotionTargets.length > 0 && (
              <div>
                <div className="text-xs uppercase tracking-widest text-[#d4af37] font-display mb-1.5 flex items-center justify-between gap-1.5">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>高阶转职体系（满级 Lv.{promoteCheck.requiredLevel} 解锁 · 保留成长属性并重置 Lv.1）</span>
                  </span>
                </div>
                {!promoteCheck.ok && (
                  <div className="text-[11px] text-[#fbbf24] mb-2 px-2.5 py-1 rounded bg-[#3b2c15]/65 border border-[#b99b63]/35">
                    🔒 {promoteCheck.reason}（当前 Lv.{unit.level} / {promoteCheck.requiredLevel}）
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {cls.promotionTargets.map((targetId) => {
                    const target = classRegistry.get(targetId);
                    if (!target) return null;
                    const cost = target.promoteCost ?? (target.tier === 3 ? 140 : 75);
                    const affordable = gold >= cost && promoteCheck.ok;
                    return (
                      <div
                        key={target.id}
                        className="panel-stone rounded p-3 flex flex-col justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-sm text-[#f7e2aa]">
                              [{target.tier}阶] {target.name}
                            </span>
                            <span className="text-[11px] text-[#a8997e]">
                              统御 {target.leadershipCost} · AP {target.baseStats.ap}/PP {target.baseStats.pp}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#b9ab92] mt-1">{target.description}</p>
                        </div>
                        {canPromote && (
                          <button
                            disabled={!affordable}
                            onClick={() => promoteRosterUnit(unit.id, target.id)}
                            className="btn-gold w-full py-1.5 rounded text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <ArrowUpRight className="w-3.5 h-3.5" />
                            <span>
                              {!promoteCheck.ok
                                ? `需达到 Lv.${promoteCheck.requiredLevel} 满级`
                                : `晋升 ${target.tier} 阶（${cost} 金币）`}
                            </span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
