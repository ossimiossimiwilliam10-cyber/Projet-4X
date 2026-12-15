import type { GameState, PathPlan, TileIndex, Unit } from './contract';
import { Visibility } from './contract';
import { distance, neighbors } from './hex';
import { tileMoveCost } from './rules/terrain';
import { unitTypeInfo } from './rules/units';

interface SearchNode {
  index: TileIndex;
  cost: number;
  estimate: number;
  order: number;
}

interface TravelContext {
  readonly knownTiles: readonly number[];
  readonly foreignUnits: readonly boolean[];
}

function travelContext(state: GameState, unit: Unit): TravelContext {
  const player = state.players[unit.owner];
  const foreignUnits = new Array<boolean>(state.map.tiles.length).fill(false);
  if (player !== undefined) {
    for (const other of state.units) {
      const visibility = player.visibility[other.tile];
      if (other.owner !== unit.owner && visibility === Visibility.Visible) {
        foreignUnits[other.tile] = true;
      }
    }
    return { knownTiles: player.visibility, foreignUnits };
  }
  return { knownTiles: [], foreignUnits };
}

function push(heap: SearchNode[], node: SearchNode): void {
  heap.push(node);
  let child = heap.length - 1;
  while (child > 0) {
    const parent = Math.floor((child - 1) / 2);
    const parentNode = heap[parent] as SearchNode;
    if (parentNode.estimate < node.estimate || (parentNode.estimate === node.estimate && parentNode.order <= node.order)) break;
    heap[child] = parentNode;
    child = parent;
  }
  heap[child] = node;
}

function pop(heap: SearchNode[]): SearchNode | undefined {
  const first = heap[0];
  const last = heap.pop();
  if (heap.length > 0 && last !== undefined) {
    let parent = 0;
    while (true) {
      const left = parent * 2 + 1;
      const right = left + 1;
      if (left >= heap.length) break;
      let child = left;
      const leftNode = heap[left] as SearchNode;
      const rightNode = heap[right];
      if (rightNode !== undefined && (rightNode.estimate < leftNode.estimate || (rightNode.estimate === leftNode.estimate && rightNode.order < leftNode.order))) {
        child = right;
      }
      const childNode = heap[child] as SearchNode;
      if (last.estimate < childNode.estimate || (last.estimate === childNode.estimate && last.order <= childNode.order)) break;
      heap[parent] = childNode;
      parent = child;
    }
    heap[parent] = last;
  }
  return first;
}

function canTraverse(state: GameState, context: TravelContext, tile: TileIndex): boolean {
  const ground = state.map.tiles[tile];
  if (context.knownTiles[tile] === undefined || context.knownTiles[tile] === 0 || ground === undefined) return false;
  if (tileMoveCost(ground.terrain, ground.relief, ground.vegetation) === Number.POSITIVE_INFINITY) return false;
  return context.foreignUnits[tile] !== true;
}

function buildPath(state: GameState, unit: Unit, destination: TileIndex): TileIndex[] | null {
  const size = state.map.width * state.map.height;
  const context = travelContext(state, unit);
  if (!Number.isInteger(destination) || destination < 0 || destination >= size || !canTraverse(state, context, destination)) return null;
  if (destination === unit.tile) return [];

  const grid = { width: state.map.width, height: state.map.height };
  const costs = new Array<number>(size).fill(Number.POSITIVE_INFINITY);
  const previous = new Array<number | null>(size).fill(null);
  const heap: SearchNode[] = [];
  let order = 0;
  costs[unit.tile] = 0;
  push(heap, { index: unit.tile, cost: 0, estimate: distance(grid, unit.tile, destination), order: order++ });

  while (heap.length > 0) {
    const current = pop(heap);
    if (current === undefined || current.cost !== costs[current.index]) continue;
    if (current.index === destination) break;
    for (const next of neighbors(grid, current.index)) {
      if (!canTraverse(state, context, next)) continue;
      const tile = state.map.tiles[next];
      if (tile === undefined) continue;
      const step = tileMoveCost(tile.terrain, tile.relief, tile.vegetation);
      const candidate = current.cost + step;
      if (candidate < (costs[next] as number)) {
        costs[next] = candidate;
        previous[next] = current.index;
        push(heap, { index: next, cost: candidate, estimate: candidate + distance(grid, next, destination), order: order++ });
      }
    }
  }

  if (!Number.isFinite(costs[destination])) return null;
  const path: TileIndex[] = [];
  let cursor: number | null = destination;
  while (cursor !== null && cursor !== unit.tile) {
    path.push(cursor);
    cursor = previous[cursor] as number | null;
  }
  if (cursor === null) return null;
  path.reverse();
  return path;
}

function planTurns(state: GameState, unit: Unit, path: readonly TileIndex[]): PathPlan {
  const rules = unitTypeInfo(unit.type);
  let remaining = unit.movesLeft;
  let turn = 1;
  const turnAt: number[] = [];
  for (const tileIndex of path) {
    if (remaining <= 0) {
      turn++;
      remaining = rules.moves;
    }
    const tile = state.map.tiles[tileIndex];
    if (tile === undefined) continue;
    const cost = tileMoveCost(tile.terrain, tile.relief, tile.vegetation);
    remaining = cost > remaining ? 0 : remaining - cost;
    turnAt.push(turn);
  }
  return { tiles: [...path], turnAt, turns: turnAt.at(-1) ?? 0 };
}

export function findPath(state: GameState, unit: Unit, destination: TileIndex): PathPlan | null {
  const path = buildPath(state, unit, destination);
  return path === null ? null : planTurns(state, unit, path);
}

export function reachableTiles(state: GameState, unit: Unit): TileIndex[] {
  if (unit.movesLeft <= 0) return [];
  const grid = { width: state.map.width, height: state.map.height };
  const context = travelContext(state, unit);
  const size = state.map.width * state.map.height;
  const costs = new Array<number>(size).fill(Number.POSITIVE_INFINITY);
  const queue: TileIndex[] = [unit.tile];
  costs[unit.tile] = 0;
  const reachable = new Set<TileIndex>();
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    if (current === undefined) continue;
    const spent = costs[current] as number;
    // No movement points left on this tile: the unit goes no further this turn.
    if (spent >= unit.movesLeft) continue;
    for (const next of neighbors(grid, current)) {
      if (!canTraverse(state, context, next)) continue;
      const tile = state.map.tiles[next];
      if (tile === undefined) continue;
      const step = tileMoveCost(tile.terrain, tile.relief, tile.vegetation);
      // With points left, a unit may always enter a passable neighbour; its points then drop to 0.
      const total = Math.min(unit.movesLeft, spent + step);
      if (total < (costs[next] as number)) {
        costs[next] = total;
        reachable.add(next);
        queue.push(next);
      }
    }
  }
  return [...reachable].sort((a, b) => a - b);
}

export function findUnitPath(state: GameState, unitId: number, destination: TileIndex): PathPlan | null {
  const unit = state.units.find((candidate) => candidate.id === unitId);
  return unit === undefined ? null : findPath(state, unit, destination);
}
