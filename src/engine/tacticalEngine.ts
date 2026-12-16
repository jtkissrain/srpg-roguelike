// ============================================================================
// Pure TypeScript Tactical SRPG Big-Map Engine
// Pathfinding, path reconstruction, capturable villages/strongholds, role-based AI
// ============================================================================

import type { MapFeature, Squad, TacticalMapState, UnitInstance } from './types';
import { terrainRegistry } from './registries';
import { getSquadAttackRange, getSquadHpSummary, getSquadMoveRange } from './rosterManager';

export interface GridCoord {
  x: number;
  y: number;
}

export interface ReachableNode {
  x: number;
  y: number;
  cost: number;
  parent: string | null;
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
): Map<string, ReachableNode> {
  const moveRange = getSquadMoveRange(mover, unitsById, relicIds);
  const visited = new Map<string, ReachableNode>();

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

/** Reconstructs step-by-step path from mover's current tile to target tile for SRPG path arrows & marching animation */
export function reconstructPath(
  reachable: Map<string, ReachableNode>,
  targetX: number,
  targetY: number
): GridCoord[] {
  const path: GridCoord[] = [];
  let currKey: string | null = coordKey(targetX, targetY);
  let guard = 0;
  while (currKey && guard < 64) {
    const node = reachable.get(currKey);
    if (!node) break;
    path.push({ x: node.x, y: node.y });
    currKey = node.parent;
    guard++;
  }
  path.reverse();
  return path;
}

export function canSquadCaptureTile(map: TacticalMapState, squad: Squad): boolean {
  if (squad.faction !== 'player') return false;
  const tile = map.tiles[squad.mapY]?.[squad.mapX];
  if (!tile) return false;
  const terrain = terrainRegistry.get(tile.terrain);
  if (!terrain.capturable) return false;
  return tile.owner !== 'player';
}

export function getFeatureAt(map: TacticalMapState, x: number, y: number): MapFeature | undefined {
  return (map.features ?? []).find((f) => f.x === x && f.y === y);
}

/** Returns an interactive map feature (chest / enemy barracks / neutral or enemy ballista) the squad can trigger right now */
export function getInteractableFeatureForSquad(
  map: TacticalMapState,
  squad: Squad
): MapFeature | null {
  if (squad.faction !== 'player') return null;
  const feat = getFeatureAt(map, squad.mapX, squad.mapY);
  if (!feat) return null;
  if (feat.type === 'treasure_chest' && !feat.opened) return feat;
  if (feat.type === 'enemy_barracks' && !feat.destroyed && feat.owner !== 'player') return feat;
  if (feat.type === 'ballista_tower' && feat.owner !== 'player') return feat;
  return null;
}

/** If squad stands on a player-owned Ballista Tower unused this turn, returns alive enemy squad IDs within 2..5 tiles */
export function getBallistaTargetsForSquad(
  map: TacticalMapState,
  squad: Squad,
  allUnitsById: Record<string, UnitInstance>
): string[] {
  if (squad.faction !== 'player' || squad.hasActed) return [];
  const feat = getFeatureAt(map, squad.mapX, squad.mapY);
  if (!feat || feat.type !== 'ballista_tower' || feat.owner !== 'player' || feat.usedThisTurn) {
    return [];
  }
  const targets: string[] = [];
  for (const e of map.enemySquads) {
    if (getSquadHpSummary(e, allUnitsById).aliveCount === 0) continue;
    const d = manhattan(squad.mapX, squad.mapY, e.mapX, e.mapY);
    if (d >= 2 && d <= 5) {
      targets.push(e.id);
    }
  }
  return targets;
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
  path: GridCoord[];
  attackTargetSquadId: string | null;
}

/**
 * Role-Based Tactical Enemy AI:
 * - 'boss' / 'guard': Hold strategic stronghold/fort near homeX/homeY; strike decisively when player enters range!
 * - 'flank': Hunt injured/low-HP player squads while favoring forest/hill cover.
 * - 'aggressive': Advance steadily toward player forces using high-DEF terrain and focus-firing weakened squads.
 */
export function computeEnemyAiAction(
  map: TacticalMapState,
  enemySquad: Squad,
  playerSquads: Squad[],
  allUnitsById: Record<string, UnitInstance>
): EnemyAiAction {
  const alivePlayers = playerSquads.filter(
    (ps) =>
      map.playerSquadsDeployed.includes(ps.id) &&
      getSquadHpSummary(ps, allUnitsById).aliveCount > 0
  );
  if (alivePlayers.length === 0) {
    return {
      enemySquadId: enemySquad.id,
      moveToX: enemySquad.mapX,
      moveToY: enemySquad.mapY,
      path: [{ x: enemySquad.mapX, y: enemySquad.mapY }],
      attackTargetSquadId: null,
    };
  }

  const allSquads = [...alivePlayers, ...map.enemySquads];
  const reachable = getReachableTiles(map, enemySquad, allSquads, allUnitsById);
  const role = enemySquad.aiRole ?? (enemySquad.id === map.bossSquadId ? 'boss' : 'aggressive');
  const homeX = enemySquad.homeX ?? enemySquad.mapX;
  const homeY = enemySquad.homeY ?? enemySquad.mapY;

  // Coordinated Assist: if any nearby friendly squad (within 4 tiles) is damaged or engaged (player <= 4 tiles away),
  // guard squads wake up and reinforce instead of standing idle!
  let allyNeedsAssist = false;
  if (role === 'guard') {
    for (const ally of map.enemySquads) {
      if (ally.id === enemySquad.id) continue;
      const allyHp = getSquadHpSummary(ally, allUnitsById);
      if (allyHp.aliveCount === 0) continue;
      if (manhattan(enemySquad.mapX, enemySquad.mapY, ally.mapX, ally.mapY) > 4) continue;
      if (allyHp.pct < 88) {
        allyNeedsAssist = true;
        break;
      }
      if (alivePlayers.some((ps) => manhattan(ally.mapX, ally.mapY, ps.mapX, ps.mapY) <= 4)) {
        allyNeedsAssist = true;
        break;
      }
    }
  }
  const guardLeash = allyNeedsAssist ? 4 : 2;

  let bestAttackScore = -Infinity;
  let bestAction: EnemyAiAction | null = null;

  for (const tile of reachable.values()) {
    // Boss holds its throne (<=1 tile); Guard defends post (<=2 tiles, or <=4 tiles when assisting nearby allies!)
    if ((role === 'boss' || role === 'guard') && manhattan(tile.x, tile.y, homeX, homeY) > (role === 'boss' ? 1 : guardLeash)) {
      continue;
    }

    const terrain = terrainRegistry.get(map.tiles[tile.y][tile.x].terrain);
    const range = getSquadAttackRange(enemySquad, allUnitsById, [], terrain.type);
    for (const target of alivePlayers) {
      const dist = manhattan(tile.x, tile.y, target.mapX, target.mapY);
      if (dist >= range.min && dist <= range.max) {
        const targetHp = getSquadHpSummary(target, allUnitsById);
        // Focus-fire weakened squads strongly!
        const lowHpWeight = role === 'flank' ? 2.4 : 1.75;
        const score =
          (100 - targetHp.pct) * lowHpWeight +
          terrain.defBonus * 2.5 +
          (terrain.type === 'fort' || terrain.type === 'stronghold' ? 14 : 0) +
          (range.max > 1 && dist === range.max ? 18 : 0);

        if (score > bestAttackScore) {
          bestAttackScore = score;
          bestAction = {
            enemySquadId: enemySquad.id,
            moveToX: tile.x,
            moveToY: tile.y,
            path: reconstructPath(reachable, tile.x, tile.y),
            attackTargetSquadId: target.id,
          };
        }
      }
    }
  }

  if (bestAction) return bestAction;

  // Boss & Guard hold position if nobody is in range (Guard wakes up if enemy comes within 5 tiles!)
  let closestPlayer = alivePlayers[0];
  let closestDist = Infinity;
  for (const ps of alivePlayers) {
    const d = manhattan(enemySquad.mapX, enemySquad.mapY, ps.mapX, ps.mapY);
    if (d < closestDist) {
      closestDist = d;
      closestPlayer = ps;
    }
  }

  if (role === 'boss') {
    return {
      enemySquadId: enemySquad.id,
      moveToX: enemySquad.mapX,
      moveToY: enemySquad.mapY,
      path: [{ x: enemySquad.mapX, y: enemySquad.mapY }],
      attackTargetSquadId: null,
    };
  }
  if (role === 'guard' && !allyNeedsAssist && closestDist > 6) {
    return {
      enemySquadId: enemySquad.id,
      moveToX: enemySquad.mapX,
      moveToY: enemySquad.mapY,
      path: [{ x: enemySquad.mapX, y: enemySquad.mapY }],
      attackTargetSquadId: null,
    };
  }

  // Flank role hunts the most injured player squad within reasonable reach; aggressive hunts closest
  let targetPlayer = closestPlayer;
  if (role === 'flank') {
    let bestPreyScore = -Infinity;
    for (const ps of alivePlayers) {
      const d = manhattan(enemySquad.mapX, enemySquad.mapY, ps.mapX, ps.mapY);
      const hp = getSquadHpSummary(ps, allUnitsById).pct;
      const preyScore = (100 - hp) * 1.4 - d * 3.5;
      if (preyScore > bestPreyScore) {
        bestPreyScore = preyScore;
        targetPlayer = ps;
      }
    }
  }

  let bestMoveX = enemySquad.mapX;
  let bestMoveY = enemySquad.mapY;
  let bestMoveScore = -Infinity;

  for (const tile of reachable.values()) {
    if (role === 'guard' && manhattan(tile.x, tile.y, homeX, homeY) > (allyNeedsAssist ? 5 : 3)) continue;
    const d = manhattan(tile.x, tile.y, targetPlayer.mapX, targetPlayer.mapY);
    const terrain = terrainRegistry.get(map.tiles[tile.y][tile.x].terrain);
    const score =
      -d * 10 +
      terrain.defBonus * 1.5 +
      (terrain.type === 'fort' || terrain.type === 'village' ? 6 : 0);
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
    path: reconstructPath(reachable, bestMoveX, bestMoveY),
    attackTargetSquadId: null,
  };
}

export function checkTacticalVictory(
  map: TacticalMapState,
  playerSquads: Squad[],
  allUnitsById: Record<string, UnitInstance>
): 'victory' | 'defeat' | 'ongoing' {
  const deployedPlayers = playerSquads.filter((s) =>
    map.playerSquadsDeployed.includes(s.id)
  );
  const anyPlayerAlive = deployedPlayers.some(
    (s) => getSquadHpSummary(s, allUnitsById).aliveCount > 0
  );
  if (!anyPlayerAlive) return 'defeat';

  // Victory by surviving target turns (victory-only condition; zero defeat turn limit!)
  if (
    map.objective === 'survive_turns' &&
    map.surviveTurnsTarget &&
    map.turn > map.surviveTurnsTarget
  ) {
    return 'victory';
  }

  // Victory by capturing enemy stronghold
  if (map.objective === 'capture_stronghold') {
    let hasStronghold = false;
    let allCaptured = true;
    for (const row of map.tiles) {
      for (const tile of row) {
        if (tile.terrain === 'stronghold' || tile.isObjective) {
          hasStronghold = true;
          if (tile.owner !== 'player') allCaptured = false;
        }
      }
    }
    if (hasStronghold && allCaptured) return 'victory';
  }

  // Victory by defeating Boss
  if (map.objective === 'defeat_boss' && map.bossSquadId) {
    const boss = map.enemySquads.find((e) => e.id === map.bossSquadId);
    if (!boss || getSquadHpSummary(boss, allUnitsById).aliveCount === 0) {
      return 'victory';
    }
  }

  // Immediately win as soon as ALL alive enemy squads on the battlefield are eliminated!
  // Never force players to wait around for unspawned future reinforcement waves or barracks spawns.
  const anyEnemyAlive = map.enemySquads.some(
    (e) => getSquadHpSummary(e, allUnitsById).aliveCount > 0
  );
  if (!anyEnemyAlive) {
    return 'victory';
  }

  return 'ongoing';
}
