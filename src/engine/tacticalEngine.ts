// ============================================================================
// Pure TypeScript Tactical SRPG Map Engine
// Pathfinding, movement range, attack range, terrain effects, Enemy AI
// ============================================================================

import type { Squad, TacticalMapState, UnitInstance } from './types';
import { terrainRegistry } from './registries';
import { getSquadAttackRange, getSquadHpSummary, getSquadMoveRange } from './rosterManager';

export interface GridCoord {
  x: number;
  y: number;
}

export function manhattan(x1: number, y1: number, x2: number, y2: number): number {
  return Math.abs(x1 - x2) + Math.abs(y1 - y2);
}

export function coordKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function getReachableTiles(
  map: TacticalMapState,
  mover: Squad,
  allSquads: Squad[],
  unitsById: Record<string, UnitInstance>,
  relicIds: readonly string[] = []
): Map<string, { x: number; y: number; cost: number; parent: string | null }> {
  const moveRange = getSquadMoveRange(mover, unitsById, relicIds);
  const visited = new Map<string, { x: number; y: number; cost: number; parent: string | null }>();

  const enemyPos = new Set<string>();
  const allyPos = new Set<string>();

  for (const sq of allSquads) {
    if (sq.id === mover.id) continue;
    const summary = getSquadHpSummary(sq, unitsById);
    if (summary.aliveCount === 0) continue;
    if (sq.faction === mover.faction) {
      allyPos.add(coordKey(sq.mapX, sq.mapY));
    } else {
      enemyPos.add(coordKey(sq.mapX, sq.mapY));
    }
  }

  const startKey = coordKey(mover.mapX, mover.mapY);
  visited.set(startKey, { x: mover.mapX, y: mover.mapY, cost: 0, parent: null });

  const queue: Array<{ x: number; y: number; cost: number }> = [
    { x: mover.mapX, y: mover.mapY, cost: 0 },
  ];

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const curr = queue.shift()!;
    const currKey = coordKey(curr.x, curr.y);

    for (const [dx, dy] of dirs) {
      const nx = curr.x + dx;
      const ny = curr.y + dy;
      if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) continue;

      const nKey = coordKey(nx, ny);
      if (enemyPos.has(nKey)) continue;

      const tile = map.tiles[ny][nx];
      const terrain = terrainRegistry.get(tile.terrain);
      if (terrain.moveCost >= 99) continue;

      const nextCost = curr.cost + terrain.moveCost;
      if (nextCost > moveRange) continue;

      const prev = visited.get(nKey);
      if (!prev || nextCost < prev.cost) {
        visited.set(nKey, { x: nx, y: ny, cost: nextCost, parent: currKey });
        queue.push({ x: nx, y: ny, cost: nextCost });
      }
    }
  }

  // Cannot stop on top of another ally squad
  for (const key of allyPos) {
    visited.delete(key);
  }

  return visited;
}

export function getAttackableEnemyIds(
  attacker: Squad,
  fromX: number,
  fromY: number,
  enemies: Squad[],
  unitsById: Record<string, UnitInstance>,
  relicIds: readonly string[] = [],
  map?: TacticalMapState
): string[] {
  const standingTerrain = map?.tiles[fromY]?.[fromX]?.terrain;
  const range = getSquadAttackRange(attacker, unitsById, relicIds, standingTerrain);
  const result: string[] = [];

  for (const enemy of enemies) {
    if (enemy.faction === attacker.faction) continue;
    const summary = getSquadHpSummary(enemy, unitsById);
    if (summary.aliveCount === 0) continue;
    const dist = manhattan(fromX, fromY, enemy.mapX, enemy.mapY);
    if (dist >= range.min && dist <= range.max) {
      result.push(enemy.id);
    }
  }
  return result;
}

export interface EnemyAiAction {
  enemySquadId: string;
  moveToX: number;
  moveToY: number;
  attackTargetSquadId: string | null;
}

/**
 * Decides the next tactical action for a single enemy squad:
 * 1. If a player squad can be attacked from any reachable tile, pick the best tile (preferring high DEF terrain & lowest HP player target).
 * 2. Otherwise move as close as possible toward the nearest player squad.
 */
export function computeEnemyAiAction(
  map: TacticalMapState,
  enemySquad: Squad,
  playerSquads: Squad[],
  allUnitsById: Record<string, UnitInstance>
): EnemyAiAction {
  const alivePlayers = playerSquads.filter(
    (ps) => getSquadHpSummary(ps, allUnitsById).aliveCount > 0
  );
  if (alivePlayers.length === 0) {
    return {
      enemySquadId: enemySquad.id,
      moveToX: enemySquad.mapX,
      moveToY: enemySquad.mapY,
      attackTargetSquadId: null,
    };
  }

  const allSquads = [...playerSquads, ...map.enemySquads];
  const reachable = getReachableTiles(map, enemySquad, allSquads, allUnitsById);

  let bestAttackScore = -Infinity;
  let bestAction: EnemyAiAction | null = null;

  for (const tile of reachable.values()) {
    const terrain = terrainRegistry.get(map.tiles[tile.y][tile.x].terrain);
    const range = getSquadAttackRange(enemySquad, allUnitsById, [], terrain.type);
    for (const target of alivePlayers) {
      const dist = manhattan(tile.x, tile.y, target.mapX, target.mapY);
      if (dist >= range.min && dist <= range.max) {
        const targetHp = getSquadHpSummary(target, allUnitsById);
        // Prefer weaker targets, better terrain defense, and max attack range for ranged squads
        const score =
          (100 - targetHp.pct) * 1.5 +
          terrain.defBonus * 2.5 +
          (range.max > 1 && dist === range.max ? 15 : 0);

        if (score > bestAttackScore) {
          bestAttackScore = score;
          bestAction = {
            enemySquadId: enemySquad.id,
            moveToX: tile.x,
            moveToY: tile.y,
            attackTargetSquadId: target.id,
          };
        }
      }
    }
  }

  if (bestAction) return bestAction;

  // No attack possible this turn -> advance toward closest player squad
  let closestPlayer = alivePlayers[0];
  let closestDist = Infinity;
  for (const ps of alivePlayers) {
    const d = manhattan(enemySquad.mapX, enemySquad.mapY, ps.mapX, ps.mapY);
    if (d < closestDist) {
      closestDist = d;
      closestPlayer = ps;
    }
  }

  let bestMoveX = enemySquad.mapX;
  let bestMoveY = enemySquad.mapY;
  let bestMoveScore = -Infinity;

  for (const tile of reachable.values()) {
    const d = manhattan(tile.x, tile.y, closestPlayer.mapX, closestPlayer.mapY);
    const terrain = terrainRegistry.get(map.tiles[tile.y][tile.x].terrain);
    const score = -d * 10 + terrain.defBonus * 1.2;
    if (score > bestMoveScore) {
      bestMoveScore = score;
      bestMoveX = tile.x;
      bestMoveY = tile.y;
    }
  }

  return {
    enemySquadId: enemySquad.id,
    moveToX: bestMoveX,
    moveToY: bestMoveY,
    attackTargetSquadId: null,
  };
}

export function checkTacticalVictory(
  map: TacticalMapState,
  playerSquads: Squad[],
  allUnitsById: Record<string, UnitInstance>
): 'victory' | 'defeat' | 'ongoing' {
  const anyPlayerAlive = playerSquads.some(
    (s) => getSquadHpSummary(s, allUnitsById).aliveCount > 0
  );
  if (!anyPlayerAlive) return 'defeat';

  if (map.objective === 'defeat_boss' && map.bossSquadId) {
    const boss = map.enemySquads.find((e) => e.id === map.bossSquadId);
    if (!boss || getSquadHpSummary(boss, allUnitsById).aliveCount === 0) {
      return 'victory';
    }
    return 'ongoing';
  }

  const anyEnemyAlive = map.enemySquads.some(
    (e) => getSquadHpSummary(e, allUnitsById).aliveCount > 0
  );
  return anyEnemyAlive ? 'ongoing' : 'victory';
}
