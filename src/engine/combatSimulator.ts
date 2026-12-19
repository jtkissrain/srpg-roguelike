// ============================================================================
// Pure TypeScript 3x3 Squad Auto-Battle Simulator
// Inspired by Unicorn Overlord (AP/PP reactive triggers) & Symphony of War (3x3)
// ============================================================================

import type {
  BattleResult,
  CombatEvent,
  CombatForecast,
  CombatUnitSnapshot,
  EliteAffixId,
  EquipmentInstance,
  Faction,
  GridCol,
  GridRow,
  SkillDef,
  SkillTrigger,
  Squad,
  TerrainDef,
  UnitInstance,
} from './types';
import {
  classRegistry,
  doctrineRegistry,
  equipmentRegistry,
  relicRegistry,
  skillRegistry,
} from './registries';
import {
  applyStatusModifiers,
  computeAggregateRelicBonuses,
  computeUnitStats,
  STATUS_METADATA,
} from './statCalculator';
import {
  evaluateConditions,
  executeEffectPrimitives,
  PlayerRelicMechanics,
  ResolverContext,
  selectTargets,
  TriggerPayload,
  UnitCombatPerks,
} from './skillResolver';
import { SeededRNG } from './rng';

export interface SimulateBattleInput {
  seed: number;
  attackerSquad: Squad;
  defenderSquad: Squad;
  unitsById: Record<string, UnitInstance>;
  playerRelicIds: readonly string[];
  equipmentByUid?: Record<string, EquipmentInstance>;
  enemyAffixes?: readonly EliteAffixId[];
  attackerTerrain?: TerrainDef;
  defenderTerrain?: TerrainDef;
  backgroundId?: string;
}

function buildSnapshot(
  unit: UnitInstance,
  squad: Squad,
  unitsById: Record<string, UnitInstance>,
  relicIds: readonly string[],
  equipmentByUid?: Record<string, EquipmentInstance>,
  terrain?: TerrainDef,
  enemyAffixes: readonly EliteAffixId[] = []
): { snapshot: CombatUnitSnapshot; perks: UnitCombatPerks } {
  const faction = squad.faction;
  const activeRelics = faction === 'player' ? relicIds : [];
  const leader = unitsById[squad.leaderUnitId];
  const stats = {
    ...computeUnitStats(unit, activeRelics, terrain, {
      equipmentByUid: faction === 'player' ? equipmentByUid : undefined,
      captainRankId: faction === 'player' ? leader?.officerRank : undefined,
      doctrineId: faction === 'player' ? squad.doctrineId : undefined,
      doctrineLevel: faction === 'player' ? squad.doctrineLevel : undefined,
    }),
  };

  const statuses: CombatUnitSnapshot['statuses'] = [];
  const perks: UnitCombatPerks = {
    lifestealPct: 0,
    ignoreDefPct: 0,
    damageBonusPct: 0,
    bonusVsTags: [],
    damageReductionPct: 0,
    counterDamageBonusPct: 0,
    lowHpDamageBonusPct: 0,
  };

  if (faction === 'enemy') {
    const cls = classRegistry.get(unit.classId);
    const tier = cls?.tier ?? 1;
    const rank = squad.enemyRank ?? (squad.aiRole === 'boss' ? 'boss' : 'normal');
    // Give enemies proper AP/PP parity by class tier & enemy rank so elites/bosses actually fight back!
    if (rank === 'boss') {
      stats.ap = Math.max(stats.ap, 3);
      stats.pp = Math.max(stats.pp, 3);
      perks.ignoreDefPct += 0.28;
      perks.damageBonusPct += 24;
    } else if (rank === 'elite') {
      stats.ap = Math.max(stats.ap, tier >= 3 ? 3 : 2);
      stats.pp = Math.max(stats.pp, 2);
      perks.ignoreDefPct += 0.14;
      perks.damageBonusPct += 10;
    } else {
      stats.ap = Math.max(stats.ap, tier >= 2 ? 2 : 1);
      stats.pp = Math.max(stats.pp, tier >= 3 ? 2 : 1);
      perks.ignoreDefPct += 0.06;
    }
  }

  if (faction === 'enemy' && enemyAffixes.length > 0) {
    if (enemyAffixes.includes('frenzy')) {
      stats.atk = Math.round(stats.atk * 1.18);
      stats.mag = Math.round(stats.mag * 1.18);
      stats.crit = Math.min(85, stats.crit + 10);
    }
    if (enemyAffixes.includes('iron_wall')) {
      stats.def = Math.round(stats.def * 1.22);
      stats.res = Math.round(stats.res * 1.22);
    }
    if (enemyAffixes.includes('swift')) {
      stats.spd = Math.round(stats.spd * 1.22);
      stats.eva = Math.min(65, stats.eva + 8);
    }
    if (enemyAffixes.includes('regeneration')) {
      stats.maxHp = Math.round(stats.maxHp * 1.12);
      statuses.push({ id: 'regen', duration: 3 });
    }
  }

  // Equipment special combat perks & starting status
  if (faction === 'player' && equipmentByUid) {
    for (const uid of [unit.weaponUid, unit.accessoryUid]) {
      if (!uid) continue;
      const inst = equipmentByUid[uid];
      const def = inst ? equipmentRegistry.get(inst.defId) : undefined;
      if (!def) continue;
      if (def.lifestealPct) perks.lifestealPct += def.lifestealPct;
      if (def.ignoreDefPct) perks.ignoreDefPct += def.ignoreDefPct;
      if (def.damageBonusPct) perks.damageBonusPct += def.damageBonusPct;
      if (def.bonusVsTag) perks.bonusVsTags.push(def.bonusVsTag);
      if (def.startingStatus) {
        statuses.push({ id: def.startingStatus.statusId, duration: def.startingStatus.duration });
      }
    }
  }

  // Doctrine combat perks
  if (faction === 'player' && squad.doctrineId) {
    const doc = doctrineRegistry.get(squad.doctrineId);
    const mod = doc?.levels[Math.max(0, Math.min(2, (squad.doctrineLevel ?? 1) - 1))];
    if (mod) {
      if (mod.damageReductionPct) perks.damageReductionPct += mod.damageReductionPct;
      if (mod.counterDamagePct) perks.counterDamageBonusPct += mod.counterDamagePct;
      if (mod.lowHpDamagePct) perks.lowHpDamageBonusPct += mod.lowHpDamagePct;
      if (mod.lifestealPct) perks.lifestealPct += mod.lifestealPct;
      if (mod.ignoreDefPct) perks.ignoreDefPct += mod.ignoreDefPct;
    }
  }

  const hp = Math.min(stats.maxHp, Math.max(0, unit.currentHp));

  if (faction === 'player') {
    const cls = classRegistry.get(unit.classId);
    for (const rId of relicIds) {
      const relic = relicRegistry.get(rId);
      const st = relic?.modifiers.startingStatus;
      if (st && (!st.roleFilter || cls?.role === st.roleFilter)) {
        statuses.push({ id: st.statusId, duration: st.duration });
      }
    }
  }

  return {
    snapshot: {
      unitId: unit.id,
      name: unit.name,
      classId: unit.classId,
      faction,
      row: (unit.row ?? 1) as GridRow,
      col: (unit.col ?? 2) as GridCol,
      level: unit.level,
      hp,
      maxHp: stats.maxHp,
      shield: 0,
      ap: stats.ap,
      maxAp: stats.ap,
      pp: stats.pp,
      maxPp: stats.pp,
      stats,
      alive: hp > 0,
      statuses,
    },
    perks,
  };
}

function getSkillsForTrigger(
  unit: CombatUnitSnapshot,
  allUnitDefs: Record<string, UnitInstance>,
  trigger: SkillTrigger
): SkillDef[] {
  const inst = allUnitDefs[unit.unitId];
  const ids = inst ? inst.skillIds : classRegistry.get(unit.classId)?.defaultSkills ?? [];
  const list: SkillDef[] = [];
  for (const id of ids) {
    const sk = skillRegistry.get(id);
    if (sk && sk.trigger === trigger) {
      list.push(sk);
    }
  }
  list.sort((a, b) => b.priority - a.priority);
  return list;
}

function isSquadAlive(units: CombatUnitSnapshot[], faction: Faction): boolean {
  return units.some((u) => u.faction === faction && u.alive);
}

function hasAnyApLeft(units: CombatUnitSnapshot[]): boolean {
  return units.some((u) => u.alive && u.ap > 0);
}

export function simulateSquadBattle(input: SimulateBattleInput): BattleResult {
  const rng = new SeededRNG(input.seed);
  const events: CombatEvent[] = [];

  const backgroundId =
    input.backgroundId ?? input.defenderTerrain?.backgroundId ?? 'bg_ashen_plains';

  const units: CombatUnitSnapshot[] = [];
  const unitPerks: Record<string, UnitCombatPerks> = {};
  const enemyAffixes = input.enemyAffixes ?? [];

  for (const uid of input.attackerSquad.unitIds) {
    const u = input.unitsById[uid];
    if (u && u.currentHp > 0) {
      const built = buildSnapshot(
        u,
        input.attackerSquad,
        input.unitsById,
        input.playerRelicIds,
        input.equipmentByUid,
        input.attackerTerrain,
        enemyAffixes
      );
      units.push(built.snapshot);
      unitPerks[u.id] = built.perks;
    }
  }

  for (const uid of input.defenderSquad.unitIds) {
    const u = input.unitsById[uid];
    if (u && u.currentHp > 0) {
      const built = buildSnapshot(
        u,
        input.defenderSquad,
        input.unitsById,
        input.playerRelicIds,
        input.equipmentByUid,
        input.defenderTerrain,
        enemyAffixes
      );
      units.push(built.snapshot);
      unitPerks[u.id] = built.perks;
    }
  }

  const initialUnits: CombatUnitSnapshot[] = units.map((u) => ({
    ...u,
    stats: { ...u.stats },
    statuses: u.statuses.map((s) => ({ ...s })),
  }));

  // Aggregate Player Relics with balanced hard caps (never infinite snowballing)
  const aggRelics = computeAggregateRelicBonuses(input.playerRelicIds).capped;
  const playerDamageBonusPct = aggRelics.damageBonusPct;
  const playerRelicMech: PlayerRelicMechanics = {
    killHealPct: aggRelics.killHealPct,
    killGainAp: aggRelics.killGainAp,
    cheatDeathOnce: aggRelics.cheatDeathOnce,
    dotDamageBonusPct: aggRelics.dotDamageBonusPct,
    counterDamageBonusPct: aggRelics.counterDamageBonusPct,
    firstHitDamageBonusPct: aggRelics.firstHitDamageBonusPct,
    overhealToShieldPct: aggRelics.overhealToShieldPct,
    guardBonusReductionPct: aggRelics.guardBonusReductionPct,
    cleanseOnRoundEnd: aggRelics.cleanseOnRoundEnd,
    lifestealPct: aggRelics.lifestealPct,
    backRowDamageBonusPct: aggRelics.backRowDamageBonusPct,
    lowHpDamageBonusPct: aggRelics.lowHpDamageBonusPct,
  };

  const playerSquad =
    input.attackerSquad.faction === 'player' ? input.attackerSquad : input.defenderSquad;
  const enemySquad =
    input.attackerSquad.faction === 'enemy' ? input.attackerSquad : input.defenderSquad;
  const enemyRank = enemySquad.enemyRank ?? (enemySquad.aiRole === 'boss' ? 'boss' : 'normal');
  const playerDoc = playerSquad.doctrineId ? doctrineRegistry.get(playerSquad.doctrineId) : undefined;
  const playerDocMod =
    playerDoc?.levels[Math.max(0, Math.min(2, (playerSquad.doctrineLevel ?? 1) - 1))];
  if (playerDocMod?.dotBonusPct) {
    playerRelicMech.dotDamageBonusPct = Math.min(
      65,
      playerRelicMech.dotDamageBonusPct + Math.round(playerDocMod.dotBonusPct * 0.5)
    );
  }
  if (playerDocMod?.openingBurnEnemy) {
    const alivePlayers = units.filter((u) => u.faction === 'player' && u.alive);
    const avgPower =
      alivePlayers.length > 0
        ? Math.round(
            alivePlayers.reduce((sum, u) => sum + Math.max(u.stats.atk, u.stats.mag), 0) /
              alivePlayers.length
          )
        : 30;
    for (const u of units) {
      if (u.faction === 'enemy' && u.alive) {
        u.statuses.push({ id: 'burn', duration: 2, sourcePower: avgPower });
      }
    }
  }

  const ctx: ResolverContext = {
    units,
    rng,
    events,
    attackerFaction: input.attackerSquad.faction,
    playerDamageBonusPct,
    playerRelicMech,
    unitPerks,
    actedFirstHit: new Set<string>(),
    cheatDeathUsed: new Set<string>(),
    totals: { attackerDamage: 0, defenderDamage: 0 },
  };

  events.push({
    type: 'battle_start',
    attackerSquadName: input.attackerSquad.name,
    defenderSquadName: input.defenderSquad.name,
    backgroundId,
  });

  // Helper: trigger reactive passives for a specific faction & trigger event
  const runReactiveTrigger = (
    trigger: SkillTrigger,
    reactorFaction: Faction,
    payload: TriggerPayload,
    maxReactors = 1
  ) => {
    const candidates = units
      .filter((u) => u.alive && u.faction === reactorFaction && u.pp > 0)
      .sort(
        (a, b) =>
          applyStatusModifiers(b.stats, b.statuses).spd -
          applyStatusModifiers(a.stats, a.statuses).spd
      );

    let fired = 0;
    for (const actor of candidates) {
      if (fired >= maxReactors) break;
      const skills = getSkillsForTrigger(actor, input.unitsById, trigger);
      for (const sk of skills) {
        if (actor.pp < sk.cost) continue;
        if (!evaluateConditions(actor, sk.conditions, payload)) continue;
        const targets = selectTargets(actor, sk.targetRule, units, payload);
        if (targets.length === 0) continue;

        actor.pp -= sk.cost;
        events.push({
          type: 'skill_activate',
          actorId: actor.unitId,
          skillId: sk.id,
          skillName: sk.name,
          kind: 'passive',
          costType: 'PP',
          cost: sk.cost,
          targetIds: targets.map((t) => t.unitId),
          vfx: sk.vfx,
          actorApAfter: actor.ap,
          actorPpAfter: actor.pp,
        });

        executeEffectPrimitives(ctx, actor, sk, targets);
        fired++;
        break;
      }
    }
  };

  // Helper: Guard Intercept check before damage lands on a target
  const tryGuardIntercept = (
    endangeredTarget: CombatUnitSnapshot,
    incomingDamageType: 'physical' | 'magical' | 'true'
  ): { guardian: CombatUnitSnapshot; reductionPct: number } | null => {
    const allies = units
      .filter(
        (u) =>
          u.alive &&
          u.faction === endangeredTarget.faction &&
          u.unitId !== endangeredTarget.unitId &&
          u.pp > 0
      )
      .sort((a, b) => b.col - a.col || b.stats.def - a.stats.def);

    for (const guardian of allies) {
      const guardSkills = getSkillsForTrigger(guardian, input.unitsById, 'on_ally_attacked');
      for (const sk of guardSkills) {
        if (guardian.pp < sk.cost) continue;
        const guardEff = sk.effects.find((e) => e.type === 'guard_intercept');
        if (!guardEff || guardEff.type !== 'guard_intercept') continue;

        const payload: TriggerPayload = {
          subjectUnit: endangeredTarget,
          incomingDamageType,
        };
        if (!evaluateConditions(guardian, sk.conditions, payload)) continue;

        guardian.pp -= sk.cost;
        events.push({
          type: 'guard_intercept',
          guardianId: guardian.unitId,
          protectedId: endangeredTarget.unitId,
          skillName: sk.name,
          damageReductionPct: guardEff.damageReductionPct,
          guardianPpAfter: guardian.pp,
        });

        if (guardEff.grantStatus) {
          const existing = guardian.statuses.find((s) => s.id === guardEff.grantStatus!.statusId);
          if (existing) {
            existing.duration = Math.max(existing.duration, guardEff.grantStatus.duration);
          } else {
            guardian.statuses.push({
              id: guardEff.grantStatus.statusId,
              duration: guardEff.grantStatus.duration,
            });
          }
          events.push({
            type: 'status_apply',
            sourceId: guardian.unitId,
            targetId: guardian.unitId,
            statusId: guardEff.grantStatus.statusId,
            duration: guardEff.grantStatus.duration,
          });
        }

        // Apply any secondary self-shield/buff effects on the guard skill
        const extraEffects = sk.effects.filter((e) => e.type !== 'guard_intercept');
        if (extraEffects.length > 0) {
          executeEffectPrimitives(
            ctx,
            guardian,
            { ...sk, effects: extraEffects },
            [guardian]
          );
        }

        return { guardian, reductionPct: guardEff.damageReductionPct };
      }
    }
    return null;
  };

  // Phase 0: Battle Start Passives (both factions, sorted by speed)
  const openers = [...units].sort((a, b) => b.stats.spd - a.stats.spd);
  for (const actor of openers) {
    if (!actor.alive || actor.pp <= 0) continue;
    const skills = getSkillsForTrigger(actor, input.unitsById, 'on_battle_start');
    for (const sk of skills) {
      if (actor.pp < sk.cost) continue;
      if (!evaluateConditions(actor, sk.conditions)) continue;
      const targets = selectTargets(actor, sk.targetRule, units);
      if (targets.length === 0) continue;

      actor.pp -= sk.cost;
      events.push({
        type: 'skill_activate',
        actorId: actor.unitId,
        skillId: sk.id,
        skillName: sk.name,
        kind: 'passive',
        costType: 'PP',
        cost: sk.cost,
        targetIds: targets.map((t) => t.unitId),
        vfx: sk.vfx,
        actorApAfter: actor.ap,
        actorPpAfter: actor.pp,
      });
      executeEffectPrimitives(ctx, actor, sk, targets);
      break;
    }
  }

  // Main Tactical Auto-Battle Rounds (max 4 rounds like Unicorn Overlord / Symphony of War exchanges)
  let roundsCompleted = 0;
  const MAX_ROUNDS = 4;

  for (let round = 1; round <= MAX_ROUNDS; round++) {
    if (!isSquadAlive(units, 'player') || !isSquadAlive(units, 'enemy')) break;
    if (!hasAnyApLeft(units)) break;

    roundsCompleted = round;
    events.push({ type: 'round_start', round });

    const turnOrder = units
      .filter((u) => u.alive && u.ap > 0)
      .sort((a, b) => {
        const spdDiff =
          applyStatusModifiers(b.stats, b.statuses).spd -
          applyStatusModifiers(a.stats, a.statuses).spd;
        if (spdDiff !== 0) return spdDiff;
        // Initiating attacker wins speed ties
        if (a.faction !== b.faction) {
          return a.faction === input.attackerSquad.faction ? -1 : 1;
        }
        return b.col - a.col || a.row - b.row;
      });

    for (const actor of turnOrder) {
      if (!actor.alive || actor.ap <= 0) continue;
      if (!isSquadAlive(units, 'player') || !isSquadAlive(units, 'enemy')) break;

      // Check stun
      const stunIdx = actor.statuses.findIndex((s) => s.id === 'stun' && s.duration > 0);
      if (stunIdx >= 0) {
        actor.statuses.splice(stunIdx, 1);
        actor.ap = Math.max(0, actor.ap - 1);
        events.push({
          type: 'points_change',
          targetId: actor.unitId,
          pointType: 'AP',
          delta: -1,
          valueAfter: actor.ap,
        });
        continue;
      }

      const activeSkills = getSkillsForTrigger(actor, input.unitsById, 'on_turn');
      let chosenSkill: SkillDef | null = null;
      let chosenTargets: CombatUnitSnapshot[] = [];

      for (const sk of activeSkills) {
        if (actor.ap < sk.cost) continue;
        if (!evaluateConditions(actor, sk.conditions)) continue;
        const targets = selectTargets(actor, sk.targetRule, units);
        if (targets.length === 0) continue;
        // Skip heal-only skills if all targets are at full HP
        const isPureHeal =
          sk.effects.every((e) => e.type === 'heal' || e.type === 'cleanse') &&
          targets.every((t) => t.hp >= t.maxHp);
        if (isPureHeal) continue;

        chosenSkill = sk;
        chosenTargets = targets;
        break;
      }

      if (!chosenSkill) continue;

      actor.ap -= chosenSkill.cost;
      events.push({
        type: 'skill_activate',
        actorId: actor.unitId,
        skillId: chosenSkill.id,
        skillName: chosenSkill.name,
        kind: 'active',
        costType: 'AP',
        cost: chosenSkill.cost,
        targetIds: chosenTargets.map((t) => t.unitId),
        vfx: chosenSkill.vfx,
        actorApAfter: actor.ap,
        actorPpAfter: actor.pp,
      });

      const summary = executeEffectPrimitives(
        ctx,
        actor,
        chosenSkill,
        chosenTargets,
        tryGuardIntercept
      );

      // Post-attack Reactive Triggers
      if (summary.damagedTargets.length > 0) {
        const enemyFaction: Faction = actor.faction === 'player' ? 'enemy' : 'player';

        // 1. Counterattack (on_self_hit) on damaged targets still alive
        for (const victim of summary.damagedTargets) {
          if (!victim.alive || !actor.alive || victim.pp <= 0) continue;
          const counters = getSkillsForTrigger(victim, input.unitsById, 'on_self_hit');
          for (const csk of counters) {
            if (victim.pp < csk.cost) continue;
            const payload: TriggerPayload = {
              subjectUnit: actor,
              incomingDamageType: summary.primaryDamageType,
            };
            if (!evaluateConditions(victim, csk.conditions, payload)) continue;
            const cTargets = selectTargets(victim, csk.targetRule, units, payload);
            if (cTargets.length === 0) continue;

            victim.pp -= csk.cost;
            events.push({
              type: 'skill_activate',
              actorId: victim.unitId,
              skillId: csk.id,
              skillName: csk.name,
              kind: 'passive',
              costType: 'PP',
              cost: csk.cost,
              targetIds: cTargets.map((t) => t.unitId),
              vfx: csk.vfx,
              actorApAfter: victim.ap,
              actorPpAfter: victim.pp,
            });
            executeEffectPrimitives(ctx, victim, csk, cTargets);
            break;
          }
        }

        // 2. Ally Follow-up / Pursuit (on_after_ally_attack)
        const survivingTarget = summary.damagedTargets.find((t) => t.alive);
        if (survivingTarget) {
          runReactiveTrigger(
            'on_after_ally_attack',
            actor.faction,
            { subjectUnit: survivingTarget },
            1
          );
        }

        // 3. Emergency Medic Heal (on_ally_damaged) on defender's side
        const woundedDefender = summary.damagedTargets
          .filter((t) => t.alive)
          .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (woundedDefender) {
          runReactiveTrigger(
            'on_ally_damaged',
            enemyFaction,
            { subjectUnit: woundedDefender },
            1
          );
        }
      }
    }

    // End of round: DoTs, Regen, status durations
    for (const u of units) {
      if (!u.alive) continue;
      for (const st of [...u.statuses]) {
        if (!u.alive) break;
        if (st.id === 'burn' || st.id === 'bleed' || st.id === 'poison') {
          // Caster-power scaled DoT with strict %maxHp cap so high-HP enemies/bosses cannot be %HP-nuked!
          const powerRatio = st.id === 'poison' ? 0.52 : st.id === 'burn' ? 0.46 : 0.42;
          const dotMult =
            u.faction === 'enemy' ? 1 + Math.min(65, playerRelicMech.dotDamageBonusPct) / 100 : 1;
          const rawDot = Math.round((st.sourcePower ?? 32) * powerRatio * dotMult);
          const hpCapPct =
            u.faction === 'enemy'
              ? enemyRank === 'boss'
                ? 0.025
                : enemyRank === 'elite'
                ? 0.04
                : 0.06
              : 0.07;
          const dmg = Math.max(3, Math.min(Math.round(u.maxHp * hpCapPct), rawDot));
          u.hp = Math.max(0, u.hp - dmg);
          if (
            u.hp <= 0 &&
            u.faction === 'player' &&
            playerRelicMech.cheatDeathOnce &&
            ctx.cheatDeathUsed &&
            !ctx.cheatDeathUsed.has(u.unitId)
          ) {
            ctx.cheatDeathUsed.add(u.unitId);
            u.hp = 1;
          }
          if (u.faction === input.attackerSquad.faction) {
            ctx.totals.defenderDamage += dmg;
          } else {
            ctx.totals.attackerDamage += dmg;
          }
          events.push({
            type: 'status_tick',
            targetId: u.unitId,
            statusId: st.id,
            deltaHp: -dmg,
            targetHpAfter: u.hp,
          });
          if (u.hp <= 0) {
            u.alive = false;
            events.push({ type: 'unit_death', unitId: u.unitId });
          }
        } else if (st.id === 'regen' && u.hp < u.maxHp) {
          const heal = Math.max(3, Math.round(u.maxHp * 0.06));
          u.hp = Math.min(u.maxHp, u.hp + heal);
          events.push({
            type: 'status_tick',
            targetId: u.unitId,
            statusId: st.id,
            deltaHp: heal,
            targetHpAfter: u.hp,
          });
        }
        st.duration -= 1;
      }
      u.statuses = u.statuses.filter((s) => s.duration > 0);

      // Player Doctrine Round-End Heal (Sacred Choir)
      if (u.alive && u.faction === 'player' && playerDocMod?.roundEndHealPct && u.hp < u.maxHp) {
        const dHeal = Math.max(4, Math.round((u.maxHp * playerDocMod.roundEndHealPct) / 100));
        u.hp = Math.min(u.maxHp, u.hp + dHeal);
        events.push({
          type: 'heal',
          sourceId: u.unitId,
          targetId: u.unitId,
          amount: dHeal,
          targetHpAfter: u.hp,
          targetMaxHp: u.maxHp,
        });
      }

      // Player Relic Round-End Cleanse (Purifying Silver Thurible / Saintess Halo)
      if (u.alive && u.faction === 'player' && playerRelicMech.cleanseOnRoundEnd) {
        let removed = false;
        u.statuses = u.statuses.filter((st) => {
          if (!removed && STATUS_METADATA[st.id].isDebuff) {
            removed = true;
            return false;
          }
          return true;
        });
      }
    }

    // Round end passives
    runReactiveTrigger('on_round_end', 'player', {}, 1);
    runReactiveTrigger('on_round_end', 'enemy', {}, 1);
  }

  // Determine winner (wipeout or smaller net HP% lost ratio when both sides survive)
  const playerAlive = isSquadAlive(units, 'player');
  const enemyAlive = isSquadAlive(units, 'enemy');

  let winner: Faction | 'draw';
  if (playerAlive && !enemyAlive) {
    winner = 'player';
  } else if (enemyAlive && !playerAlive) {
    winner = 'enemy';
  } else {
    const calcLossPct = (faction: Faction) => {
      const init = initialUnits.filter((u) => u.faction === faction);
      const fin = units.filter((u) => u.faction === faction);
      const maxTotal = Math.max(1, init.reduce((s, u) => s + u.maxHp, 0));
      const initHp = init.reduce((s, u) => s + u.hp, 0);
      const finHp = fin.reduce((s, u) => s + u.hp, 0);
      return Math.max(0, initHp - finHp) / maxTotal;
    };
    const playerLossPct = calcLossPct('player');
    const enemyLossPct = calcLossPct('enemy');
    if (enemyLossPct > playerLossPct + 0.01) {
      winner = 'player';
    } else if (playerLossPct > enemyLossPct + 0.01) {
      winner = 'enemy';
    } else if (ctx.totals.attackerDamage > ctx.totals.defenderDamage) {
      winner = input.attackerSquad.faction;
    } else if (ctx.totals.defenderDamage > ctx.totals.attackerDamage) {
      winner = input.defenderSquad.faction;
    } else {
      winner = 'draw';
    }
  }

  events.push({
    type: 'battle_end',
    winner,
    attackerTotalDamage: ctx.totals.attackerDamage,
    defenderTotalDamage: ctx.totals.defenderDamage,
    rounds: roundsCompleted,
  });

  const attackerCasualties = units.filter(
    (u) => u.faction === input.attackerSquad.faction && !u.alive
  ).length;
  const defenderCasualties = units.filter(
    (u) => u.faction === input.defenderSquad.faction && !u.alive
  ).length;

  // Balanced slower engagement XP so 6 main chapters bring heroes to mid-T2 (~Lv.20-26)
  // and Endless Ch.7+ unlocks T3 (Lv.40 -> Lv.60)!
  const xpEarned =
    14 + defenderCasualties * 7 + (winner === 'player' ? 10 : 4);

  return {
    seed: input.seed,
    attackerSquadId: input.attackerSquad.id,
    defenderSquadId: input.defenderSquad.id,
    backgroundId,
    initialUnits,
    finalUnits: units,
    events,
    winner,
    attackerTotalDamage: ctx.totals.attackerDamage,
    defenderTotalDamage: ctx.totals.defenderDamage,
    attackerCasualties,
    defenderCasualties,
    xpEarned,
  };
}

/** Runs a deterministic forecast preview before committing an engagement */
export function forecastSquadBattle(input: SimulateBattleInput): CombatForecast {
  const result = simulateSquadBattle(input);

  const atkUnits = result.finalUnits.filter(
    (u) => u.faction === input.attackerSquad.faction
  );
  const defUnits = result.finalUnits.filter(
    (u) => u.faction === input.defenderSquad.faction
  );

  const sumHp = (arr: CombatUnitSnapshot[]) => arr.reduce((a, b) => a + b.hp, 0);
  const sumMax = (arr: CombatUnitSnapshot[]) =>
    Math.max(1, arr.reduce((a, b) => a + b.maxHp, 0));

  return {
    attackerExpectedDmg: result.attackerTotalDamage,
    defenderExpectedDmg: result.defenderTotalDamage,
    attackerExpectedLosses: result.attackerCasualties,
    defenderExpectedLosses: result.defenderCasualties,
    attackerRemainingHpPct: Math.round((sumHp(atkUnits) / sumMax(atkUnits)) * 100),
    defenderRemainingHpPct: Math.round((sumHp(defUnits) / sumMax(defUnits)) * 100),
    predictedWinner: result.winner,
  };
}
