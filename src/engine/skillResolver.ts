// ============================================================================
// Pure Data-Driven Effect Primitive Resolver
// Evaluates TargetRules, SkillConditions, and composable EffectPrimitives
// without any per-skill hardcoded if-else branching.
// ============================================================================

import type {
  CombatEvent,
  CombatUnitSnapshot,
  EffectPrimitive,
  Faction,
  GridCol,
  SkillCondition,
  SkillDef,
  TargetRule,
} from './types';
import { classRegistry } from './registries';
import { applyStatusModifiers, STATUS_METADATA } from './statCalculator';
import type { SeededRNG } from './rng';

export interface UnitCombatPerks {
  lifestealPct: number;
  ignoreDefPct: number;
  damageBonusPct: number;
  bonusVsTags: Array<{ tag: string; mult: number }>;
  damageReductionPct: number;
  counterDamageBonusPct: number;
  lowHpDamageBonusPct: number;
}

export interface PlayerRelicMechanics {
  killHealPct: number;
  killGainAp: number;
  cheatDeathOnce: boolean;
  dotDamageBonusPct: number;
  counterDamageBonusPct: number;
  firstHitDamageBonusPct: number;
  overhealToShieldPct: number;
  guardBonusReductionPct: number;
  cleanseOnRoundEnd: boolean;
  lifestealPct: number;
  backRowDamageBonusPct: number;
  lowHpDamageBonusPct: number;
}

export interface ResolverContext {
  units: CombatUnitSnapshot[];
  rng: SeededRNG;
  events: CombatEvent[];
  attackerFaction: Faction;
  playerDamageBonusPct: number;
  playerRelicMech?: PlayerRelicMechanics;
  unitPerks?: Record<string, UnitCombatPerks>;
  actedFirstHit?: Set<string>;
  cheatDeathUsed?: Set<string>;
  totals: {
    attackerDamage: number;
    defenderDamage: number;
  };
}

export interface TriggerPayload {
  subjectUnit?: CombatUnitSnapshot;
  incomingDamageType?: 'physical' | 'magical' | 'true';
}

export function evaluateConditions(
  actor: CombatUnitSnapshot,
  conditions: readonly SkillCondition[] | undefined,
  payload?: TriggerPayload
): boolean {
  if (!conditions || conditions.length === 0) return true;

  const subject = payload?.subjectUnit ?? actor;

  for (const cond of conditions) {
    switch (cond.type) {
      case 'hp_below_pct': {
        const who = cond.subject === 'target' ? subject : actor;
        if ((who.hp / Math.max(1, who.maxHp)) * 100 >= cond.pct) return false;
        break;
      }
      case 'hp_above_pct': {
        const who = cond.subject === 'target' ? subject : actor;
        if ((who.hp / Math.max(1, who.maxHp)) * 100 <= cond.pct) return false;
        break;
      }
      case 'in_columns': {
        if (!cond.columns.includes(actor.col)) return false;
        break;
      }
      case 'target_has_status': {
        if (!subject.statuses.some((s) => s.id === cond.statusId && s.duration > 0)) return false;
        break;
      }
      case 'self_has_status': {
        if (!actor.statuses.some((s) => s.id === cond.statusId && s.duration > 0)) return false;
        break;
      }
      case 'target_has_tag': {
        const cls = classRegistry.get(subject.classId);
        if (!cls || !cls.tags.includes(cond.tag)) return false;
        break;
      }
      case 'is_not_self': {
        if (subject.unitId === actor.unitId) return false;
        break;
      }
      case 'attack_is_damage_type': {
        if (payload?.incomingDamageType !== cond.damageType) return false;
        break;
      }
    }
  }
  return true;
}

function getFrontmostOccupiedCol(candidates: CombatUnitSnapshot[]): GridCol | null {
  // col 2 is frontline, col 1 is mid, col 0 is backline
  for (const col of [2, 1, 0] as GridCol[]) {
    if (candidates.some((u) => u.col === col)) return col;
  }
  return null;
}

function getBackmostOccupiedCol(candidates: CombatUnitSnapshot[]): GridCol | null {
  for (const col of [0, 1, 2] as GridCol[]) {
    if (candidates.some((u) => u.col === col)) return col;
  }
  return null;
}

export function selectTargets(
  actor: CombatUnitSnapshot,
  rule: TargetRule,
  allUnits: CombatUnitSnapshot[],
  payload?: TriggerPayload
): CombatUnitSnapshot[] {
  if (rule.pattern === 'self' || rule.faction === 'self') {
    return actor.alive ? [actor] : [];
  }

  if (rule.pattern === 'trigger_subject') {
    if (payload?.subjectUnit && payload.subjectUnit.alive) {
      return [payload.subjectUnit];
    }
    return [];
  }

  const targetFaction: Faction =
    rule.faction === 'ally'
      ? actor.faction
      : actor.faction === 'player'
      ? 'enemy'
      : 'player';

  const pool = allUnits.filter((u) => u.alive && u.faction === targetFaction);
  if (pool.length === 0) return [];

  let chosen: CombatUnitSnapshot[] = [];

  switch (rule.pattern) {
    case 'front_first_single': {
      const frontCol = getFrontmostOccupiedCol(pool);
      const colUnits = frontCol !== null ? pool.filter((u) => u.col === frontCol) : pool;
      // Prefer same row, otherwise closest row
      colUnits.sort((a, b) => Math.abs(a.row - actor.row) - Math.abs(b.row - actor.row));
      chosen = [colUnits[0]];
      break;
    }

    case 'back_row_first': {
      const backCol = getBackmostOccupiedCol(pool);
      const colUnits = backCol !== null ? pool.filter((u) => u.col === backCol) : pool;
      colUnits.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
      chosen = [colUnits[0]];
      break;
    }

    case 'any_single_lowest_hp': {
      const sorted = [...pool].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
      chosen = [sorted[0]];
      break;
    }

    case 'any_single_highest_atk': {
      const sorted = [...pool].sort(
        (a, b) => Math.max(b.stats.atk, b.stats.mag) - Math.max(a.stats.atk, a.stats.mag)
      );
      chosen = [sorted[0]];
      break;
    }

    case 'front_row': {
      const frontCol = getFrontmostOccupiedCol(pool);
      chosen = frontCol !== null ? pool.filter((u) => u.col === frontCol) : pool;
      chosen.sort((a, b) => a.row - b.row);
      break;
    }

    case 'back_row': {
      const backCol = getBackmostOccupiedCol(pool);
      chosen = backCol !== null ? pool.filter((u) => u.col === backCol) : pool;
      chosen.sort((a, b) => a.row - b.row);
      break;
    }

    case 'pierce_row': {
      const frontCol = getFrontmostOccupiedCol(pool);
      const frontUnits = frontCol !== null ? pool.filter((u) => u.col === frontCol) : pool;
      frontUnits.sort((a, b) => Math.abs(a.row - actor.row) - Math.abs(b.row - actor.row));
      const anchor = frontUnits[0];
      // All enemies in anchor's row from front to back
      chosen = pool
        .filter((u) => u.row === anchor.row)
        .sort((a, b) => b.col - a.col);
      break;
    }

    case 'cross': {
      const frontCol = getFrontmostOccupiedCol(pool);
      const frontUnits = frontCol !== null ? pool.filter((u) => u.col === frontCol) : pool;
      frontUnits.sort((a, b) => Math.abs(a.row - actor.row) - Math.abs(b.row - actor.row));
      const center = frontUnits[0];
      chosen = pool.filter(
        (u) => Math.abs(u.row - center.row) + Math.abs(u.col - center.col) <= 1
      );
      break;
    }

    case 'all': {
      chosen = [...pool].sort((a, b) => b.col - a.col || a.row - b.row);
      break;
    }
  }

  if (rule.maxTargets && chosen.length > rule.maxTargets) {
    return chosen.slice(0, rule.maxTargets);
  }
  return chosen;
}

export interface ExecutionSummary {
  damagedTargets: CombatUnitSnapshot[];
  primaryDamageType?: 'physical' | 'magical' | 'true';
}

export function executeEffectPrimitives(
  ctx: ResolverContext,
  actor: CombatUnitSnapshot,
  skill: SkillDef,
  targets: CombatUnitSnapshot[],
  guardInterceptFn?: (
    target: CombatUnitSnapshot,
    damageType: 'physical' | 'magical' | 'true'
  ) => { guardian: CombatUnitSnapshot; reductionPct: number } | null
): ExecutionSummary {
  const damagedTargets = new Set<CombatUnitSnapshot>();
  let primaryDamageType: 'physical' | 'magical' | 'true' | undefined;

  const actorEffStats = applyStatusModifiers(actor.stats, actor.statuses);
  const isPassiveAttack = skill.kind === 'passive';

  for (const eff of skill.effects) {
    applySingleEffect(
      ctx,
      actor,
      actorEffStats,
      eff,
      targets,
      damagedTargets,
      guardInterceptFn,
      isPassiveAttack
    );
    if (eff.type === 'damage' && !primaryDamageType) {
      primaryDamageType = eff.damageType;
    }
  }

  return {
    damagedTargets: Array.from(damagedTargets),
    primaryDamageType,
  };
}

function applySingleEffect(
  ctx: ResolverContext,
  actor: CombatUnitSnapshot,
  actorStats: ReturnType<typeof applyStatusModifiers>,
  eff: EffectPrimitive,
  targets: CombatUnitSnapshot[],
  damagedTargets: Set<CombatUnitSnapshot>,
  guardInterceptFn?: (
    target: CombatUnitSnapshot,
    damageType: 'physical' | 'magical' | 'true'
  ) => { guardian: CombatUnitSnapshot; reductionPct: number } | null,
  isPassiveAttack = false
): void {
  switch (eff.type) {
    case 'damage': {
      const hits = eff.hits ?? 1;
      for (const originalTarget of targets) {
        if (!originalTarget.alive) continue;

        let activeTarget = originalTarget;
        let guardReduction = 0;
        let isGuarded = false;

        // Check passive Guard Intercept if targeting an enemy
        if (guardInterceptFn && originalTarget.faction !== actor.faction) {
          const intercept = guardInterceptFn(originalTarget, eff.damageType);
          if (intercept) {
            activeTarget = intercept.guardian;
            guardReduction = intercept.reductionPct;
            isGuarded = true;
          }
        }

        for (let h = 0; h < hits; h++) {
          if (!activeTarget.alive) break;

          const targetStats = applyStatusModifiers(activeTarget.stats, activeTarget.statuses);
          const hitChance = eff.guaranteedHit
            ? 100
            : Math.max(25, Math.min(98, actorStats.acc - targetStats.eva + 8));

          const isMiss = !ctx.rng.chance(hitChance);
          if (isMiss) {
            ctx.events.push({
              type: 'damage',
              attackerId: actor.unitId,
              targetId: activeTarget.unitId,
              amount: 0,
              shieldAbsorbed: 0,
              damageType: eff.damageType,
              isCrit: false,
              isMiss: true,
              isGuarded,
              targetHpAfter: activeTarget.hp,
              targetMaxHp: activeTarget.maxHp,
              targetShieldAfter: activeTarget.shield,
            });
            continue;
          }

          const offense =
            eff.scalingStat === 'atk'
              ? actorStats.atk
              : eff.scalingStat === 'mag'
              ? actorStats.mag
              : actorStats.def;

          const rawDefense =
            eff.damageType === 'true'
              ? 0
              : eff.damageType === 'physical'
              ? targetStats.def
              : targetStats.res;

          const actorPerks = ctx.unitPerks?.[actor.unitId];
          const targetPerks = ctx.unitPerks?.[activeTarget.unitId];
          const totalIgnoreDef = Math.min(0.75, (eff.ignoreDefPct ?? 0) + (actorPerks?.ignoreDefPct ?? 0));
          const effectiveDef = rawDefense * (1 - totalIgnoreDef);

          // Smooth SRPG armor mitigation formula (DEF strongly matters without creating 95%-immune brick walls)
          const mitigation = 100 / (100 + Math.max(0, effectiveDef) * 1.15);
          let rawDmg = offense * eff.power * mitigation * 1.35;

          // Bonus vs status
          if (
            eff.bonusVsStatus &&
            activeTarget.statuses.some((s) => s.id === eff.bonusVsStatus!.statusId)
          ) {
            rawDmg *= eff.bonusVsStatus.mult;
          }

          // Bonus vs class tag (skill + equipment)
          const targetCls = classRegistry.get(activeTarget.classId);
          if (eff.bonusVsTag && targetCls?.tags.includes(eff.bonusVsTag.tag)) {
            rawDmg *= eff.bonusVsTag.mult;
          }
          if (actorPerks?.bonusVsTags.length && targetCls) {
            for (const bt of actorPerks.bonusVsTags) {
              if (targetCls.tags.includes(bt.tag as never)) {
                rawDmg *= bt.mult;
              }
            }
          }

          // Equipment & Player Relic & Doctrine damage amplifiers
          let extraDmgPct = actorPerks?.damageBonusPct ?? 0;
          if (actor.faction === 'player') {
            extraDmgPct += ctx.playerDamageBonusPct;
            const rm = ctx.playerRelicMech;
            if (rm) {
              if (rm.firstHitDamageBonusPct > 0 && ctx.actedFirstHit && !ctx.actedFirstHit.has(actor.unitId)) {
                extraDmgPct += rm.firstHitDamageBonusPct;
                ctx.actedFirstHit.add(actor.unitId);
              }
              if (rm.backRowDamageBonusPct > 0 && activeTarget.col <= 1) {
                extraDmgPct += rm.backRowDamageBonusPct;
              }
              if (isPassiveAttack && rm.counterDamageBonusPct > 0) {
                extraDmgPct += rm.counterDamageBonusPct;
              }
              if (rm.lowHpDamageBonusPct > 0) {
                const missingRatio = Math.max(0, 1 - actor.hp / Math.max(1, actor.maxHp));
                extraDmgPct += rm.lowHpDamageBonusPct * missingRatio;
              }
            }
          }
          if (isPassiveAttack && actorPerks?.counterDamageBonusPct) {
            extraDmgPct += actorPerks.counterDamageBonusPct;
          }
          if (actorPerks?.lowHpDamageBonusPct) {
            const missingRatio = Math.max(0, 1 - actor.hp / Math.max(1, actor.maxHp));
            extraDmgPct += actorPerks.lowHpDamageBonusPct * missingRatio;
          }
          if (extraDmgPct !== 0) {
            // Hard cap total combined combat damage multiplier (+75%) so relics/gear/doctrines never explode
            const clampedDmgPct = Math.max(-40, Math.min(75, extraDmgPct));
            rawDmg *= 1 + clampedDmgPct / 100;
          }

          // Target Doctrine damage reduction (capped at 18%)
          if (targetPerks?.damageReductionPct) {
            rawDmg *= Math.max(0.82, 1 - Math.min(18, targetPerks.damageReductionPct) / 100);
          }

          // Guard reduction (+ capped relic guard bonus; max total 48% reduction so frontline tanks still feel Elite/Boss pressure)
          if (isGuarded) {
            const relicGuardBonus =
              activeTarget.faction === 'player'
                ? (ctx.playerRelicMech?.guardBonusReductionPct ?? 0) / 100
                : 0;
            rawDmg *= Math.max(0.52, 1 - Math.min(0.48, guardReduction * 0.72 + relicGuardBonus));
          }

          // Crit roll
          const isCrit =
            eff.canCrit !== false && !isGuarded && ctx.rng.chance(Math.min(75, actorStats.crit));
          if (isCrit) {
            rawDmg *= 1.55;
          }

          // Small variance ±6%
          const variance = 0.94 + ctx.rng.next() * 0.12;
          let finalDmg = Math.max(2, Math.round(rawDmg * variance));

          // Shield absorption
          let shieldAbsorbed = 0;
          if (activeTarget.shield > 0) {
            shieldAbsorbed = Math.min(activeTarget.shield, finalDmg);
            activeTarget.shield -= shieldAbsorbed;
            finalDmg -= shieldAbsorbed;
          }

          activeTarget.hp = Math.max(0, activeTarget.hp - finalDmg);
          // Cheat Death Once relic (Immortal Phoenix Plume)
          if (
            activeTarget.hp <= 0 &&
            activeTarget.faction === 'player' &&
            ctx.playerRelicMech?.cheatDeathOnce &&
            ctx.cheatDeathUsed &&
            !ctx.cheatDeathUsed.has(activeTarget.unitId)
          ) {
            ctx.cheatDeathUsed.add(activeTarget.unitId);
            activeTarget.hp = 1;
          }
          damagedTargets.add(activeTarget);

          const dealtTotal = finalDmg + shieldAbsorbed;
          if (actor.faction === ctx.attackerFaction) {
            ctx.totals.attackerDamage += dealtTotal;
          } else {
            ctx.totals.defenderDamage += dealtTotal;
          }

          ctx.events.push({
            type: 'damage',
            attackerId: actor.unitId,
            targetId: activeTarget.unitId,
            amount: finalDmg,
            shieldAbsorbed,
            damageType: eff.damageType,
            isCrit,
            isMiss: false,
            isGuarded,
            targetHpAfter: activeTarget.hp,
            targetMaxHp: activeTarget.maxHp,
            targetShieldAfter: activeTarget.shield,
          });

          // Lifesteal (skill + equipment + player relic, hard-capped at 22%)
          const totalLifesteal = Math.min(
            0.22,
            (eff.lifestealPct ?? 0) +
              (actorPerks?.lifestealPct ?? 0) +
              (actor.faction === 'player' ? ctx.playerRelicMech?.lifestealPct ?? 0 : 0)
          );
          if (totalLifesteal > 0 && finalDmg > 0 && actor.alive) {
            const healAmt = Math.max(1, Math.round(finalDmg * totalLifesteal));
            actor.hp = Math.min(actor.maxHp, actor.hp + healAmt);
            ctx.events.push({
              type: 'heal',
              sourceId: actor.unitId,
              targetId: actor.unitId,
              amount: healAmt,
              targetHpAfter: actor.hp,
              targetMaxHp: actor.maxHp,
            });
          }

          if (activeTarget.hp <= 0) {
            activeTarget.alive = false;
            ctx.events.push({
              type: 'unit_death',
              unitId: activeTarget.unitId,
              killerId: actor.unitId,
            });
            // On-kill player relic triggers (Kill Heal & Kill +AP)
            if (actor.faction === 'player' && actor.alive && ctx.playerRelicMech) {
              if (ctx.playerRelicMech.killHealPct > 0) {
                const kh = Math.max(4, Math.round((actor.maxHp * ctx.playerRelicMech.killHealPct) / 100));
                actor.hp = Math.min(actor.maxHp, actor.hp + kh);
                ctx.events.push({
                  type: 'heal',
                  sourceId: actor.unitId,
                  targetId: actor.unitId,
                  amount: kh,
                  targetHpAfter: actor.hp,
                  targetMaxHp: actor.maxHp,
                });
              }
              if (ctx.playerRelicMech.killGainAp > 0) {
                actor.ap = Math.min(actor.maxAp + 2, actor.ap + ctx.playerRelicMech.killGainAp);
                ctx.events.push({
                  type: 'points_change',
                  targetId: actor.unitId,
                  pointType: 'AP',
                  delta: ctx.playerRelicMech.killGainAp,
                  valueAfter: actor.ap,
                });
              }
            }
          }
        }
      }
      break;
    }

    case 'heal': {
      for (const target of targets) {
        if (!target.alive) continue;
        const base =
          eff.scalingStat === 'mag'
            ? actorStats.mag
            : eff.scalingStat === 'atk'
            ? actorStats.atk
            : target.maxHp;
        let healAmt = Math.max(3, Math.round(base * eff.power * 0.62));
        if (target.statuses.some((s) => s.id === 'cursed')) {
          healAmt = Math.max(1, Math.round(healAmt * 0.7));
        }
        const before = target.hp;
        target.hp = Math.min(target.maxHp, target.hp + healAmt);
        const actual = target.hp - before;
        const overflow = Math.max(0, healAmt - actual);
        if (actual > 0) {
          ctx.events.push({
            type: 'heal',
            sourceId: actor.unitId,
            targetId: target.unitId,
            amount: actual,
            targetHpAfter: target.hp,
            targetMaxHp: target.maxHp,
          });
        }
        // Overheal to Shield relic (capped at 45% of maxHp total shield per unit)
        if (
          overflow > 0 &&
          target.faction === 'player' &&
          ctx.playerRelicMech &&
          ctx.playerRelicMech.overhealToShieldPct > 0
        ) {
          const maxShield = Math.round(target.maxHp * 0.3);
          const room = Math.max(0, maxShield - target.shield);
          const shieldAmt = Math.min(
            room,
            Math.max(2, Math.round((overflow * Math.min(30, ctx.playerRelicMech.overhealToShieldPct)) / 100))
          );
          if (shieldAmt > 0) {
            target.shield += shieldAmt;
            ctx.events.push({
              type: 'shield_gain',
              sourceId: actor.unitId,
              targetId: target.unitId,
              amount: shieldAmt,
              targetShieldAfter: target.shield,
            });
          }
        }
      }
      break;
    }

    case 'shield': {
      for (const target of targets) {
        if (!target.alive) continue;
        const base =
          eff.scalingStat === 'def'
            ? actorStats.def
            : eff.scalingStat === 'mag'
            ? actorStats.mag
            : target.maxHp;
        const maxShield = Math.round(target.maxHp * 0.3);
        const room = Math.max(0, maxShield - target.shield);
        const amt = Math.min(room, Math.max(5, Math.round(base * eff.power * 0.65)));
        if (amt > 0) {
          target.shield += amt;
          ctx.events.push({
            type: 'shield_gain',
            sourceId: actor.unitId,
            targetId: target.unitId,
            amount: amt,
            targetShieldAfter: target.shield,
          });
        }
      }
      break;
    }

    case 'apply_status': {
      const recipients = eff.targetSelf ? [actor] : targets;
      const chance = eff.chance ?? 100;
      const isDot = eff.statusId === 'burn' || eff.statusId === 'bleed' || eff.statusId === 'poison';
      const casterPower = isDot ? Math.max(actorStats.atk, actorStats.mag) : undefined;
      for (const target of recipients) {
        if (!target.alive) continue;
        if (!ctx.rng.chance(chance)) continue;
        const existing = target.statuses.find((s) => s.id === eff.statusId);
        if (existing) {
          existing.duration = Math.max(existing.duration, eff.duration);
          if (casterPower !== undefined) {
            existing.sourcePower = Math.max(existing.sourcePower ?? 0, casterPower);
          }
        } else {
          target.statuses.push({
            id: eff.statusId,
            duration: eff.duration,
            ...(casterPower !== undefined ? { sourcePower: casterPower } : {}),
          });
        }
        ctx.events.push({
          type: 'status_apply',
          sourceId: actor.unitId,
          targetId: target.unitId,
          statusId: eff.statusId,
          duration: eff.duration,
        });
      }
      break;
    }

    case 'cleanse': {
      for (const target of targets) {
        if (!target.alive) continue;
        let removed = 0;
        target.statuses = target.statuses.filter((st) => {
          if (removed < eff.count && STATUS_METADATA[st.id].isDebuff) {
            removed++;
            return false;
          }
          return true;
        });
      }
      break;
    }

    case 'modify_points': {
      const recipients = eff.targetSelf ? [actor] : targets;
      for (const target of recipients) {
        if (!target.alive) continue;
        if (eff.pointType === 'AP') {
          target.ap = Math.max(0, Math.min(target.maxAp + 2, target.ap + eff.delta));
          ctx.events.push({
            type: 'points_change',
            targetId: target.unitId,
            pointType: 'AP',
            delta: eff.delta,
            valueAfter: target.ap,
          });
        } else {
          target.pp = Math.max(0, Math.min(target.maxPp + 2, target.pp + eff.delta));
          ctx.events.push({
            type: 'points_change',
            targetId: target.unitId,
            pointType: 'PP',
            delta: eff.delta,
            valueAfter: target.pp,
          });
        }
      }
      break;
    }

    case 'guard_intercept': {
      // Handled proactively in the guardIntercept callback; if invoked directly, apply status if any
      if (eff.grantStatus && actor.alive) {
        const existing = actor.statuses.find((s) => s.id === eff.grantStatus!.statusId);
        if (existing) {
          existing.duration = Math.max(existing.duration, eff.grantStatus.duration);
        } else {
          actor.statuses.push({
            id: eff.grantStatus.statusId,
            duration: eff.grantStatus.duration,
          });
        }
      }
      break;
    }
  }
}
