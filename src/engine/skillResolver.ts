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

export interface ResolverContext {
  units: CombatUnitSnapshot[];
  rng: SeededRNG;
  events: CombatEvent[];
  attackerFaction: Faction;
  playerDamageBonusPct: number;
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

  for (const eff of skill.effects) {
    applySingleEffect(
      ctx,
      actor,
      actorEffStats,
      eff,
      targets,
      damagedTargets,
      guardInterceptFn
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
  ) => { guardian: CombatUnitSnapshot; reductionPct: number } | null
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

          const effectiveDef = rawDefense * (1 - (eff.ignoreDefPct ?? 0));

          // Smooth realistic armor mitigation formula (no zero-damage walls, armor matters strongly)
          const mitigation = 100 / (100 + Math.max(0, effectiveDef) * 2.15);
          let rawDmg = offense * eff.power * mitigation * 1.45;

          // Bonus vs status
          if (
            eff.bonusVsStatus &&
            activeTarget.statuses.some((s) => s.id === eff.bonusVsStatus!.statusId)
          ) {
            rawDmg *= eff.bonusVsStatus.mult;
          }

          // Bonus vs class tag (e.g. anti-armored, anti-cavalry, anti-undead)
          if (eff.bonusVsTag) {
            const targetCls = classRegistry.get(activeTarget.classId);
            if (targetCls?.tags.includes(eff.bonusVsTag.tag)) {
              rawDmg *= eff.bonusVsTag.mult;
            }
          }

          // Player relic global damage bonus
          if (actor.faction === 'player' && ctx.playerDamageBonusPct !== 0) {
            rawDmg *= 1 + ctx.playerDamageBonusPct / 100;
          }

          // Guard reduction
          if (isGuarded) {
            rawDmg *= Math.max(0.15, 1 - guardReduction);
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

          // Lifesteal
          if (eff.lifestealPct && finalDmg > 0 && actor.alive) {
            const healAmt = Math.max(1, Math.round(finalDmg * eff.lifestealPct));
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
        let healAmt = Math.max(3, Math.round(base * eff.power));
        if (target.statuses.some((s) => s.id === 'cursed')) {
          healAmt = Math.max(1, Math.round(healAmt * 0.7));
        }
        const before = target.hp;
        target.hp = Math.min(target.maxHp, target.hp + healAmt);
        const actual = target.hp - before;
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
        const amt = Math.max(5, Math.round(base * eff.power));
        target.shield += amt;
        ctx.events.push({
          type: 'shield_gain',
          sourceId: actor.unitId,
          targetId: target.unitId,
          amount: amt,
          targetShieldAfter: target.shield,
        });
      }
      break;
    }

    case 'apply_status': {
      const recipients = eff.targetSelf ? [actor] : targets;
      const chance = eff.chance ?? 100;
      for (const target of recipients) {
        if (!target.alive) continue;
        if (!ctx.rng.chance(chance)) continue;
        const existing = target.statuses.find((s) => s.id === eff.statusId);
        if (existing) {
          existing.duration = Math.max(existing.duration, eff.duration);
        } else {
          target.statuses.push({ id: eff.statusId, duration: eff.duration });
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
